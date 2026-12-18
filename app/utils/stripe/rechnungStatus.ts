// Zahlungs- und Versandstatus von Stripe-Einnahmen in public.rechnung übernehmen.
// Nur serverseitig (Webhook, Abgleich). Schreibt mit dem Service-Role-Key.
import 'server-only';
import type Stripe from 'stripe';
import { supabaseAdmin } from '@/app/utils/supabase/admin';
import { berlinTag, heuteBerlin } from '@/app/utils/formats';
import { zahlungAusstehend } from '@/app/utils/stripe/mahnwesen';

// Status-Werte wie in app/constants/status/invoices.ts
const ENTWURF_ODER_OFFEN = ['draft', 'entwurf', 'open', 'offen'];
const ABGESCHLOSSEN = ['paid', 'bezahlt', 'void'];

type Ergebnis = 'unbekannt' | 'unveraendert' | 'aktualisiert';

/**
 * Überträgt den Stand einer Stripe-Rechnung.
 * - bezahlt → 'paid'
 * - storniert/uneinbringlich → 'void'
 * - versendet (Ereignis invoice.sent) → 'sent' + Versanddatum
 * - offen und Zahlungsziel überschritten → 'overdue'
 * Ein abgeschlossener Status (bezahlt/storniert) wird nie zurückgesetzt.
 */
export async function rechnungAusStripe(
  inv: Stripe.Invoice,
  ereignis?: { gesendet?: boolean; ueberfaellig?: boolean; zahlungFehlgeschlagen?: boolean; zeitpunkt?: number }
): Promise<Ergebnis> {
  if (!inv.id) return 'unbekannt';
  const { data: lokal } = await supabaseAdmin
    .from('rechnung')
    .select('id, status, sendedatum')
    .eq('stripe_invoice_id', inv.id)
    .maybeSingle();
  if (!lokal) return 'unbekannt';

  const alt = String(lokal.status ?? '');
  const update: Record<string, unknown> = {};

  if (inv.status === 'paid') {
    update.status = 'paid';
  } else if (inv.status === 'void' || inv.status === 'uncollectible') {
    update.status = 'void';
  } else if (!ABGESCHLOSSEN.includes(alt)) {
    if (ereignis?.gesendet) {
      if (ENTWURF_ODER_OFFEN.includes(alt)) update.status = 'sent';
      if (!lokal.sendedatum) {
        update.sendedatum = new Date((ereignis.zeitpunkt ?? Date.now() / 1000) * 1000).toISOString();
      }
    }
    // „Ausstehend“ (Zahlung läuft oder vom Admin so gesetzt, z. B. Überweisung angekündigt)
    // wird nie automatisch „Überfällig“ – nur wenn Stripe meldet, dass die Zahlung gescheitert ist.
    const faellig = inv.status === 'open' && !!inv.due_date && (berlinTag(new Date(inv.due_date * 1000)) ?? '') < heuteBerlin();
    if (alt === 'pending') {
      if (ereignis?.zahlungFehlgeschlagen) update.status = faellig ? 'overdue' : 'open';
    } else if (inv.status === 'open' && (faellig || ereignis?.ueberfaellig)) {
      update.status = (await zahlungAusstehend(inv)) ? 'pending' : 'overdue';
    }
  }

  if (update.status === alt) delete update.status;
  if (!Object.keys(update).length) return 'unveraendert';

  const { error } = await supabaseAdmin.from('rechnung').update(update).eq('id', lokal.id);
  if (error) {
    console.error(`Rechnung ${lokal.id}: Stripe-Status nicht übernommen`, update, error);
    return 'unveraendert';
  }
  return 'aktualisiert';
}

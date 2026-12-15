'use server';

import { createClient } from '@/app/utils/supabase/server';
import { supabaseAdmin } from '@/app/utils/supabase/admin';
import { adminPruefen, stripe } from '@/app/utils/stripe/helpers';
import { rechnungAusStripe } from '@/app/utils/stripe/rechnungStatus';
import { rechnungAusStripeImportieren } from '@/app/utils/stripe/rechnungImport';

/**
 * Einmaliger/manueller Abgleich mit Stripe (nur Admin).
 * - Import: Stripe-Rechnungen (keine Entwürfe), die in der App fehlen, werden angelegt
 * - Zahlungsstatus: jede noch nicht abgeschlossene Rechnung bei Stripe abfragen
 * - Versandstatus: invoice.sent-Ereignisse der letzten 30 Tage (länger hält Stripe Ereignisse nicht vor)
 */
export async function rechnungenMitStripeAbgleichen(): Promise<{
  error?: string;
  geprueft?: number;
  aktualisiert?: number;
  versendet?: number;
  importiert?: number;
  ohneMandant?: { nummer: string; email: string | null; kunde: string | null }[];
}> {
  const supabase = await createClient();
  if (!(await adminPruefen(supabase))) return { error: 'Keine Berechtigung.' };

  let geprueft = 0;
  let aktualisiert = 0;
  let versendet = 0;
  let importiert = 0;
  const ohneMandant: { nummer: string; email: string | null; kunde: string | null }[] = [];

  try {
    // 0. Import: alle Stripe-Rechnungen durchgehen, fehlende anlegen
    for await (const inv of stripe().invoices.list({ limit: 100 })) {
      if (inv.status === 'draft') continue;
      const res = await rechnungAusStripeImportieren(inv);
      if (res.art === 'importiert') importiert++;
      if (res.art === 'ohne_mandant') ohneMandant.push({ nummer: res.nummer, email: res.email, kunde: res.kunde });
    }

    // 1. Versand: invoice.sent-Ereignisse
    for await (const ev of stripe().events.list({ type: 'invoice.sent', limit: 100 })) {
      const inv = ev.data.object as { id?: string };
      if (!inv.id) continue;
      const voll = await stripe().invoices.retrieve(inv.id);
      if ((await rechnungAusStripe(voll, { gesendet: true, zeitpunkt: ev.created })) === 'aktualisiert') versendet++;
    }

    // 2. Zahlung: alle lokalen Stripe-Rechnungen, die noch nicht abgeschlossen sind
    const { data: offen, error } = await supabaseAdmin
      .from('rechnung')
      .select('stripe_invoice_id')
      .not('stripe_invoice_id', 'is', null)
      .not('status', 'in', '(paid,bezahlt,void)')
      .limit(500);
    if (error) return { error: error.message };

    for (const r of offen ?? []) {
      geprueft++;
      const inv = await stripe().invoices.retrieve(r.stripe_invoice_id as string);
      if ((await rechnungAusStripe(inv)) === 'aktualisiert') aktualisiert++;
    }
  } catch (err) {
    console.error('Stripe-Abgleich fehlgeschlagen:', err);
    return { error: err instanceof Error ? err.message : 'Abgleich fehlgeschlagen.' };
  }

  return { geprueft, aktualisiert, versendet, importiert, ohneMandant };
}

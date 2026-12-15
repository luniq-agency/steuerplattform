// Stripe-Rechnungen, die es in der App noch nicht gibt, als lokale Rechnung anlegen.
// Nur serverseitig (Webhook, Abgleich). Schreibt mit dem Service-Role-Key.
import 'server-only';
import type Stripe from 'stripe';
import { supabaseAdmin } from '@/app/utils/supabase/admin';
import { stripe } from '@/app/utils/stripe/helpers';
import { berlinTag, heuteBerlin } from '@/app/utils/formats';

const ADVACT_TEAM = 7; // Team der Admin-Rechnungen (wie in der App)

export type ImportErgebnis =
  | { art: 'importiert'; rechnungId: string }
  | { art: 'vorhanden' }
  | { art: 'uebersprungen'; grund: string }
  | { art: 'ohne_mandant'; nummer: string; email: string | null; kunde: string | null };

const euro = (c: number | null | undefined) => Math.round(c ?? 0) / 100;

let adminCache: number | null = null;
async function irgendeinAdmin() {
  if (adminCache) return adminCache;
  const { data } = await supabaseAdmin.from('user').select('id').eq('rolle', 'admin').order('id').limit(1).maybeSingle();
  adminCache = (data?.id as number) ?? null;
  return adminCache;
}

/** Mandanten zur Stripe-Rechnung finden: Kunden-ID → Metadaten → E-Mail (nur Mandanten) */
async function mandantFinden(inv: Stripe.Invoice): Promise<number | null> {
  const kundenId = typeof inv.customer === 'string' ? inv.customer : inv.customer?.id;
  if (kundenId) {
    const { data } = await supabaseAdmin.from('user').select('id').eq('stripe_customer_id', kundenId).limit(1).maybeSingle();
    if (data) return data.id as number;
  }
  const ausMeta = Number(inv.metadata?.advact_user_id);
  if (Number.isInteger(ausMeta) && ausMeta > 0) {
    const { data } = await supabaseAdmin.from('user').select('id').eq('id', ausMeta).maybeSingle();
    if (data) return data.id as number;
  }
  const email = inv.customer_email?.trim().toLowerCase();
  if (email) {
    const { data } = await supabaseAdmin.from('user').select('id').eq('rolle', 'client').ilike('email', email).limit(2);
    if (data?.length === 1) {
      // Gefunden über die E-Mail: Stripe-Kunden-ID gleich merken, damit es künftig eindeutig ist
      if (kundenId) await supabaseAdmin.from('user').update({ stripe_customer_id: kundenId }).eq('id', data[0].id).is('stripe_customer_id', null);
      return data[0].id as number;
    }
  }
  return null;
}

function statusAus(inv: Stripe.Invoice): string {
  if (inv.status === 'paid') return 'paid';
  if (inv.status === 'void' || inv.status === 'uncollectible') return 'void';
  if (inv.status === 'open' && inv.due_date && (berlinTag(new Date(inv.due_date * 1000)) ?? '') < heuteBerlin()) return 'overdue';
  return 'open';
}

/**
 * Legt eine Stripe-Rechnung in der App an, falls sie dort noch fehlt.
 * Entwürfe werden nicht übernommen. `vonAppErstellteUeberspringen`: im Webhook true, weil
 * adminCreateInvoice diese Rechnungen selbst speichert (sonst entstünden Doppelte).
 */
export async function rechnungAusStripeImportieren(
  inv: Stripe.Invoice,
  { vonAppErstellteUeberspringen = false } = {}
): Promise<ImportErgebnis> {
  if (!inv.id) return { art: 'uebersprungen', grund: 'ohne ID' };
  if (inv.status === 'draft') return { art: 'uebersprungen', grund: 'Entwurf' };
  if (vonAppErstellteUeberspringen && inv.metadata?.erstellt_von) return { art: 'uebersprungen', grund: 'von der App erstellt' };

  const { data: vorhanden } = await supabaseAdmin.from('rechnung').select('id').eq('stripe_invoice_id', inv.id).maybeSingle();
  if (vorhanden) return { art: 'vorhanden' };

  const mandant = await mandantFinden(inv);
  if (!mandant) {
    return { art: 'ohne_mandant', nummer: inv.number ?? inv.id, email: inv.customer_email, kunde: inv.customer_name };
  }

  // Beträge: netto = Summe ohne Steuer, Steuersatz daraus ableiten (z. B. 0.19)
  const brutto = euro(inv.total);
  const netto = euro(inv.total_excluding_tax ?? inv.subtotal);
  const steuern = Math.round((brutto - netto) * 100) / 100;
  const steuersatz = netto > 0 ? Math.round((steuern / netto) * 100) / 100 : 0;

  // Alle Posten (auch bei mehr als 10 Zeilen)
  const zeilen: Stripe.InvoiceLineItem[] = [];
  for await (const z of stripe().invoices.listLineItems(inv.id, { limit: 100 })) zeilen.push(z);

  const adresse = inv.customer_address;
  const zeile1 = adresse?.line1?.trim() ?? '';
  const nummerMatch = zeile1.match(/^(.*?)\s+(\d+\s*[a-zA-Z]?)$/); // „Musterstr. 12a“ → Straße / Hausnummer

  const { data: neu, error } = await supabaseAdmin
    .from('rechnung')
    .insert({
      betrag_gesamt: brutto,
      betrag_netto: netto,
      betrag_steuern: steuern,
      bezahlziel: inv.due_date ? berlinTag(new Date(inv.due_date * 1000)) : null,
      created_by: await irgendeinAdmin(),
      empfaenger: inv.customer_name ?? '',
      hausnummer: nummerMatch ? nummerMatch[2] : '',
      kategorie: 'rechnung',
      kunde: null,
      land: adresse?.country ?? 'DE',
      mandant,
      ort: adresse?.city ?? '',
      plz: adresse?.postal_code ?? '',
      rechnungsdatum: berlinTag(new Date((inv.status_transitions?.finalized_at ?? inv.created) * 1000)),
      rechnungsnummer: inv.number ?? '',
      status: statusAus(inv),
      steuersatz,
      strasse: nummerMatch ? nummerMatch[1] : zeile1,
      stripe_invoice_id: inv.id,
      stripe_pdf: inv.invoice_pdf ?? null,
      stripe_url: inv.hosted_invoice_url ?? null,
      team: ADVACT_TEAM,
    })
    .select('id')
    .single();

  if (error || !neu) {
    // 23505 = eindeutiger Index: parallel schon angelegt (z. B. Webhook + Abgleich gleichzeitig)
    if (error?.code === '23505') return { art: 'vorhanden' };
    console.error(`Stripe-Rechnung ${inv.id} konnte nicht importiert werden:`, error);
    return { art: 'uebersprungen', grund: error?.message ?? 'Fehler beim Speichern' };
  }

  if (zeilen.length) {
    const { error: postenFehler } = await supabaseAdmin.from('rechnungsposten').insert(
      zeilen.map((z, i) => {
        const menge = z.quantity && z.quantity > 0 ? z.quantity : 1;
        const gesamt = euro(z.amount);
        return {
          id: crypto.randomUUID(),
          rechnung: neu.id,
          index: i + 1,
          beschreibung: z.description ?? 'Position',
          menge,
          einzelpreis: Math.round((gesamt / menge) * 100) / 100,
          gesamtpreis: gesamt,
        };
      })
    );
    if (postenFehler) console.error(`Posten zu Stripe-Rechnung ${inv.id} nicht importiert:`, postenFehler);
  }

  return { art: 'importiert', rechnungId: String(neu.id) };
}

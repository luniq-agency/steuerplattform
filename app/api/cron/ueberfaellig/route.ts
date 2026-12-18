import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/app/utils/supabase/admin';
import { stripe } from '@/app/utils/stripe/helpers';
import { heuteBerlin } from '@/app/utils/formats';
import { rechnungAusStripe } from '@/app/utils/stripe/rechnungStatus';
import { erinnerungSenden, MAX_ERINNERUNGEN } from '@/app/utils/stripe/mahnwesen';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Täglicher Mahnlauf (vercel.json → crons).
 * Ergänzt den Webhook: `invoice.overdue` schickt Stripe nur, wenn dort eine Automation eingerichtet ist.
 * Für jede offene Rechnung mit überschrittenem Zahlungsziel:
 *  1. aktuellen Stand bei Stripe übernehmen (bezahlt / storniert / Zahlung ausstehend / überfällig)
 *  2. nur wenn weiterhin offen und keine Zahlung läuft: Erinnerung (max. 3, frühestens alle 7 Tage)
 */
export async function GET(req: Request) {
  // Vercel schickt automatisch "Authorization: Bearer <CRON_SECRET>"
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const { data: rechnungen, error } = await supabaseAdmin
    .from('rechnung')
    .select('id, stripe_invoice_id')
    .in('status', ['open', 'sent', 'overdue', 'ueberfaellig', 'pending'])
    .lt('bezahlziel', heuteBerlin())
    .not('stripe_invoice_id', 'is', null)
    .lt('erinnerung_anzahl', MAX_ERINNERUNGEN)
    .limit(100);

  if (error) {
    console.error('Überfällige Rechnungen konnten nicht geladen werden:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const ergebnis = { gefunden: rechnungen?.length ?? 0, gesendet: 0, uebersprungen: 0, fehler: 0, details: [] as string[] };

  for (const r of rechnungen ?? []) {
    try {
      const inv = await stripe().invoices.retrieve(r.stripe_invoice_id as string);
      await rechnungAusStripe(inv); // bezahlt/storniert/ausstehend/überfällig übernehmen
      if (inv.status !== 'open') {
        ergebnis.uebersprungen++;
        continue;
      }
      const res = await erinnerungSenden(inv, 'täglicher Lauf');
      if (res.ergebnis === 'gesendet') ergebnis.gesendet++;
      else if (res.ergebnis === 'fehler') ergebnis.fehler++;
      else ergebnis.uebersprungen++;
      ergebnis.details.push(`${r.id}: ${res.ergebnis} (${res.hinweis})`);
    } catch (err) {
      console.error(`Mahnlauf für Rechnung ${r.id} fehlgeschlagen:`, err);
      ergebnis.fehler++;
    }
  }

  return NextResponse.json(ergebnis);
}

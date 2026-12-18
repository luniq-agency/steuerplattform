// Stripe-Webhook: Zahlungs- und Versandstatus der Einnahmen automatisch übernehmen.
// In Stripe unter Entwickler → Webhooks diese Ereignisse für die URL /api/webhooks/stripe aktivieren:
//   invoice.sent, invoice.paid, invoice.payment_succeeded, invoice.voided,
//   invoice.marked_uncollectible, invoice.overdue, invoice.finalized, invoice.payment_failed, checkout.session.completed
import Stripe from 'stripe';
import { headers } from 'next/headers';
import { invoiceUpdate } from '@/app/actions/invoice';
import { stripe } from '@/app/utils/stripe/helpers';
import { rechnungAusStripe } from '@/app/utils/stripe/rechnungStatus';
import { erinnerungSenden } from '@/app/utils/stripe/mahnwesen';
import { rechnungAusStripeImportieren } from '@/app/utils/stripe/rechnungImport';


const RECHNUNGS_EREIGNISSE = new Set([
  'invoice.sent',
  'invoice.paid',
  'invoice.payment_succeeded',
  'invoice.voided',
  'invoice.marked_uncollectible',
  'invoice.overdue',
  'invoice.finalized',
  'invoice.payment_failed',
]);

export async function POST(req: Request) {
  const body = await req.text();
  const headersList = await headers();
  const signature = headersList.get('stripe-signature');
  if (!signature) return new Response('Signatur fehlt', { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err) {
    console.error('Stripe-Webhook: Signatur ungültig', err);
    return new Response('Webhook signature verification failed', { status: 400 });
  }

  try {
    if (RECHNUNGS_EREIGNISSE.has(event.type)) {
      const inv = event.data.object as Stripe.Invoice;
      const ergebnis = await rechnungAusStripe(inv, {
        gesendet: event.type === 'invoice.sent',
        ueberfaellig: event.type === 'invoice.overdue',
        zahlungFehlgeschlagen: event.type === 'invoice.payment_failed',
        zeitpunkt: event.created,
      });

      // Mahnwesen: Stripe meldet „überfällig“ → Erinnerung an den Mandanten
      // (nicht bei laufender Zahlung; höchstens alle 7 Tage, max. 3 – siehe mahnwesen.ts)
      if (event.type === 'invoice.overdue') {
        const mahnung = await erinnerungSenden(inv, 'Stripe invoice.overdue');
        console.log(`Mahnung ${inv.id}: ${mahnung.ergebnis} (${mahnung.hinweis})`);
      }
      console.log(`Stripe ${event.type} ${inv.id}: ${ergebnis}`);

      // In Stripe erstellt (Dashboard, Abo …) und in der App noch unbekannt → anlegen.
      // Von der App selbst erstellte Einnahmen speichert adminCreateInvoice – nicht doppelt anlegen.
      if (ergebnis === 'unbekannt') {
        const imp = await rechnungAusStripeImportieren(inv, { vonAppErstellteUeberspringen: true });
        console.log(`Stripe-Import ${inv.id}: ${imp.art}`);
        if (imp.art === 'importiert' && event.type === 'invoice.sent') {
          await rechnungAusStripe(inv, { gesendet: true, zeitpunkt: event.created });
        }
      }
    }

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      const invoiceId = session.metadata?.invoice_id;
      if (invoiceId) await invoiceUpdate({ invoice_status: 'paid' }, invoiceId);
    }
  } catch (err) {
    // 500 → Stripe wiederholt das Ereignis später automatisch
    console.error(`Stripe-Webhook ${event.type} fehlgeschlagen:`, err);
    return new Response('Fehler bei der Verarbeitung', { status: 500 });
  }

  return new Response('OK', { status: 200 });
}

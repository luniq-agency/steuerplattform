// Mahnwesen für Stripe-Rechnungen: Zahlungserinnerungen an den Mandanten.
// Nur serverseitig (Webhook, täglicher Lauf). Schreibt mit dem Service-Role-Key.
import 'server-only';
import type Stripe from 'stripe';
import { supabaseAdmin } from '@/app/utils/supabase/admin';
import { stripe } from '@/app/utils/stripe/helpers';
import { emailMitVorlage } from '@/app/utils/emails/versand';
import { emailErlaubt } from '@/app/utils/einstellungen/email';
import { formatCurrency, formatDate } from '@/app/utils/formats';

export const ABSTAND_TAGE = 7; // frühestens alle 7 Tage erneut erinnern
export const MAX_ERINNERUNGEN = 3; // danach keine automatischen Mails mehr (Admin entscheidet)

/**
 * Läuft gerade eine Zahlung (z. B. SEPA-Lastschrift oder Banküberweisung in Bearbeitung)?
 * Dann ist die Rechnung „Zahlung ausstehend“ und darf weder überfällig werden noch gemahnt.
 */
export async function zahlungAusstehend(inv: Stripe.Invoice): Promise<boolean> {
  if (!inv.id || inv.status !== 'open') return false;
  try {
    for await (const zahlung of stripe().invoicePayments.list({
      invoice: inv.id,
      limit: 20,
      expand: ['data.payment.payment_intent'],
    })) {
      if (zahlung.status !== 'open') continue;
      const pi = zahlung.payment?.payment_intent;
      const status = typeof pi === 'object' && pi ? pi.status : null;
      if (status === 'processing' || status === 'requires_capture') return true;
    }
  } catch (err) {
    // Im Zweifel nicht mahnen: lieber eine Erinnerung später als eine falsche
    console.error(`Zahlungsstand zu ${inv.id} nicht prüfbar:`, err);
    return true;
  }
  return false;
}

type Ergebnis = 'gesendet' | 'uebersprungen' | 'fehler';

/**
 * Erinnerung zu einer lokalen Rechnung verschicken – höchstens alle ABSTAND_TAGE, höchstens MAX_ERINNERUNGEN.
 * Doppelversand (Webhook + täglicher Lauf, Wiederholung durch Stripe) wird verhindert, indem die
 * Rechnung vor dem Versand atomar „reserviert“ wird.
 */
export async function erinnerungSenden(inv: Stripe.Invoice, grund: string): Promise<{ ergebnis: Ergebnis; hinweis: string }> {
  if (!inv.id) return { ergebnis: 'uebersprungen', hinweis: 'ohne ID' };
  if (inv.status !== 'open') return { ergebnis: 'uebersprungen', hinweis: `Stripe-Status ${inv.status}` };
  if (!inv.hosted_invoice_url) return { ergebnis: 'uebersprungen', hinweis: 'kein Zahlungslink' };

  const { data: r } = await supabaseAdmin
    .from('rechnung')
    .select('id, status, rechnungsnummer, betrag_gesamt, bezahlziel, mandant, erinnerung_anzahl, erinnerung_zuletzt')
    .eq('stripe_invoice_id', inv.id)
    .maybeSingle();
  if (!r) return { ergebnis: 'uebersprungen', hinweis: 'nicht in der App' };
  if (['paid', 'bezahlt', 'void', 'pending'].includes(String(r.status))) {
    return { ergebnis: 'uebersprungen', hinweis: `Status ${r.status}` };
  }

  const anzahl = Number(r.erinnerung_anzahl ?? 0);
  if (anzahl >= MAX_ERINNERUNGEN) return { ergebnis: 'uebersprungen', hinweis: 'Höchstzahl erreicht' };

  // Zahlung läuft → nicht mahnen, Status „Ausstehend“
  if (await zahlungAusstehend(inv)) {
    await supabaseAdmin.from('rechnung').update({ status: 'pending' }).eq('id', r.id);
    return { ergebnis: 'uebersprungen', hinweis: 'Zahlung ausstehend' };
  }

  const { data: mandant } = await supabaseAdmin
    .from('user')
    .select('vorname, email, permission_notifications_email, email_einstellungen')
    .eq('id', r.mandant)
    .maybeSingle();
  if (!mandant?.email) return { ergebnis: 'uebersprungen', hinweis: 'keine E-Mail-Adresse' };
  if (!emailErlaubt(mandant, 'zahlungserinnerung')) return { ergebnis: 'uebersprungen', hinweis: 'Erinnerungen abbestellt' };

  // Atomar reservieren: nur wenn seit ABSTAND_TAGE keine Erinnerung ging und die Zahl noch stimmt
  const grenze = new Date(Date.now() - ABSTAND_TAGE * 86_400_000).toISOString();
  const neu = anzahl + 1;
  const { data: reserviert } = await supabaseAdmin
    .from('rechnung')
    .update({ status: 'overdue', erinnerung_anzahl: neu, erinnerung_zuletzt: new Date().toISOString() })
    .eq('id', r.id)
    .eq('erinnerung_anzahl', anzahl)
    .or(`erinnerung_zuletzt.is.null,erinnerung_zuletzt.lt.${grenze}`)
    .select('id');
  if (!reserviert?.length) return { ergebnis: 'uebersprungen', hinweis: 'kürzlich erinnert' };

  try {
    await emailMitVorlage(mandant.email, 'zahlungserinnerung', {
      vorname: mandant.vorname ?? '',
      rechnungsnummer: r.rechnungsnummer ?? '',
      betrag: formatCurrency(Number(r.betrag_gesamt) || 0),
      faellig_am: formatDate(r.bezahlziel),
      link: inv.hosted_invoice_url,
      stufe: neu,
      folgeerinnerung: neu > 1 ? 'ja' : '',
    });
  } catch (err) {
    // Reservierung zurücknehmen, damit es beim nächsten Lauf erneut versucht wird
    await supabaseAdmin
      .from('rechnung')
      .update({ erinnerung_anzahl: anzahl, erinnerung_zuletzt: r.erinnerung_zuletzt })
      .eq('id', r.id);
    console.error(`Erinnerung zu Rechnung ${r.id} fehlgeschlagen:`, err);
    return { ergebnis: 'fehler', hinweis: 'Mailversand fehlgeschlagen' };
  }

  // Im Verlauf der Rechnung sichtbar machen (Benachrichtigung für Admins nicht nötig)
  console.log(`Erinnerung ${neu} zu Rechnung ${r.rechnungsnummer} an ${mandant.email} (${grund})`);
  return { ergebnis: 'gesendet', hinweis: `Erinnerung ${neu}` };
}

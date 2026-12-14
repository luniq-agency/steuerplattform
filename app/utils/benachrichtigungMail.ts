// Benachrichtigung zusätzlich per E-Mail senden – nur wenn der Empfänger das erlaubt hat.
import 'server-only';
import { supabaseAdmin } from '@/app/utils/supabase/admin';
import { sendHtmlEmail, templateBenachrichtigung } from '@/app/utils/mail';
import { zielFuerRolle } from '@/app/utils/roles';
import { emailErlaubt, kategorieFuerTyp } from '@/app/utils/einstellungen/email';

export async function benachrichtigungMailen(empfaengerId: number | string | null | undefined, typ: string | null | undefined, titel: string, text: string) {
  const kategorie = kategorieFuerTyp(typ);
  if (!empfaengerId || !kategorie) return;

  try {
    const { data: empfaenger } = await supabaseAdmin
      .from('user')
      .select('email, vorname, rolle, permission_notifications_email, email_einstellungen')
      .eq('id', empfaengerId)
      .maybeSingle();

    if (!empfaenger?.email || !emailErlaubt(empfaenger, kategorie)) return;

    const url = `${process.env.NEXT_PUBLIC_BASE_URL ?? 'https://app.advact.de'}${zielFuerRolle(empfaenger.rolle)}`;
    await sendHtmlEmail(empfaenger.email, titel, templateBenachrichtigung(empfaenger.vorname ?? '', titel, text, url));
  } catch (err) {
    // E-Mail ist ein Zusatz – Fehler dürfen die eigentliche Aktion nicht abbrechen
    console.error('Benachrichtigungs-E-Mail fehlgeschlagen:', err);
  }
}

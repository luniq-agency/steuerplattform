// E-Mails aus den Vorlagen verschicken. Nur serverseitig.
import 'server-only';
import { Resend } from 'resend';
import { supabaseAdmin } from '@/app/utils/supabase/admin';
import { emailBauen, vorlageDefinition, type VorlagenSchluessel } from './vorlagen';

const FROM = 'ADVACT <info@advact.de>';

let client: Resend | null = null;
const resend = () => (client ??= new Resend(process.env.RESEND_API_KEY));

/**
 * Aktuelle Fassung einer Vorlage: gespeicherte Version aus email_vorlage, sonst Standard aus vorlagen.ts.
 * Fehlt die Tabelle (SQL noch nicht ausgeführt) oder ist sie nicht erreichbar, gilt ebenfalls der Standard –
 * der Versand darf daran nie scheitern.
 */
export async function vorlageHolen(schluessel: VorlagenSchluessel): Promise<{ betreff: string; inhalt: string }> {
  const standard = vorlageDefinition(schluessel)!;
  try {
    const { data, error } = await supabaseAdmin
      .from('email_vorlage')
      .select('betreff, inhalt')
      .eq('schluessel', schluessel)
      .maybeSingle();
    if (error) throw error;
    if (data?.inhalt?.trim()) return { betreff: data.betreff ?? standard.betreff, inhalt: data.inhalt };
  } catch (err) {
    console.error(`E-Mail-Vorlage „${schluessel}“ nicht lesbar – Standard wird verwendet:`, err);
  }
  return { betreff: standard.betreff, inhalt: standard.inhalt };
}

type Optionen = {
  replyTo?: string | null;
  anhaenge?: { filename: string; content: Buffer }[];
  /** Für Vorschau/Test: diese Fassung statt der gespeicherten verwenden */
  fassung?: { betreff: string; inhalt: string };
  /** Für Test des Rahmens: diesen Rahmen statt des gespeicherten verwenden */
  rahmen?: string;
};

/** E-Mail aus einer Vorlage bauen und verschicken. Wirft bei Fehlern (Aufrufer entscheidet über Meldung). */
export async function emailMitVorlage(
  an: string,
  schluessel: Exclude<VorlagenSchluessel, 'rahmen'>,
  werte: Record<string, string | number | null | undefined>,
  optionen: Optionen = {}
) {
  const [vorlage, rahmen] = await Promise.all([
    optionen.fassung ? Promise.resolve(optionen.fassung) : vorlageHolen(schluessel),
    optionen.rahmen !== undefined ? Promise.resolve({ betreff: '', inhalt: optionen.rahmen }) : vorlageHolen('rahmen'),
  ]);
  const { betreff, html } = emailBauen(vorlage, rahmen.inhalt, werte);

  const { data, error } = await resend().emails.send({
    from: FROM,
    to: an.trim(),
    subject: betreff || 'Nachricht von ADVACT',
    html,
    ...(optionen.replyTo ? { replyTo: optionen.replyTo } : {}),
    ...(optionen.anhaenge?.length ? { attachments: optionen.anhaenge } : {}),
  });
  if (error) throw new Error(JSON.stringify(error));
  return data;
}

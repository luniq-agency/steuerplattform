// Einladungs-Mail für ein vorbereitetes Profil (Agentur oder Admin). Nur serverseitig.
import 'server-only';
import { randomBytes } from 'crypto';
import { supabaseAdmin } from '@/app/utils/supabase/admin';
import { emailMitVorlage } from '@/app/utils/emails/versand';

type Art = 'agentur_einladung' | 'admin_einladung';

/**
 * Verschickt den Einladungslink /konto-erstellen/<id>?code=<token>.
 * Fehlt ein Code, wird ein neuer erzeugt. Bereits aktivierte Konten werden nicht erneut eingeladen.
 * Die Annahme läuft über einladungAnnehmen (Konto anlegen + verknüpfen) – für alle Rollen gleich.
 */
export async function einladungMailen(
  profilId: number,
  art: Art,
  zusatz: Record<string, string | null | undefined> = {}
): Promise<{ error?: string; gesendetAn?: string }> {
  const { data: profil } = await supabaseAdmin
    .from('user')
    .select('id, vorname, firma, email, rolle, user_id, einladung_token')
    .eq('id', profilId)
    .maybeSingle();

  const rolleErwartet = art === 'admin_einladung' ? ['admin', 'partner'] : ['agency'];
  if (!profil || !rolleErwartet.includes(String(profil.rolle))) return { error: 'Profil nicht gefunden.' };
  if (profil.user_id) return { error: 'Dieses Konto ist bereits aktiviert.' };
  if (!profil.email) return { error: 'Für dieses Profil ist keine E-Mail-Adresse hinterlegt.' };

  let token = profil.einladung_token as string | null;
  if (!token) {
    token = randomBytes(32).toString('base64url');
    await supabaseAdmin.from('user').update({ einladung_token: token }).eq('id', profil.id);
  }

  const basis = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://app.advact.de';
  try {
    await emailMitVorlage(profil.email, art, {
      vorname: profil.vorname ?? '',
      firma: profil.firma ?? '',
      link: `${basis}/konto-erstellen/${profil.id}?code=${token}`,
      ...zusatz,
    });
  } catch (err) {
    console.error(`Einladung (${art}) fehlgeschlagen:`, err);
    return { error: 'Die Einladungs-E-Mail konnte nicht gesendet werden.' };
  }
  return { gesendetAn: profil.email };
}

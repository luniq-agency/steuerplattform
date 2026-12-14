'use server';

import { createClient } from '@/app/utils/supabase/server';
import { EMAIL_KATEGORIEN, EmailEinstellungen } from '@/app/utils/einstellungen/email';

const ERLAUBT = EMAIL_KATEGORIEN.map((k) => k.key);

/** Eigene E-Mail-Einstellungen speichern (immer nur das eigene Profil) */
export async function emailEinstellungenSpeichern(
  alle: boolean,
  einzeln: EmailEinstellungen
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Nicht angemeldet.' };

  // nur bekannte Kategorien mit echten true/false-Werten übernehmen
  const bereinigt: EmailEinstellungen = {};
  for (const key of ERLAUBT) {
    if (typeof einzeln[key] === 'boolean') bereinigt[key] = einzeln[key];
  }

  const { error } = await supabase
    .from('user')
    .update({ permission_notifications_email: !!alle, email_einstellungen: bereinigt })
    .eq('user_id', user.id);

  if (error) {
    console.error('E-Mail-Einstellungen konnten nicht gespeichert werden:', error);
    return { error: 'Die Einstellungen konnten nicht gespeichert werden.' };
  }
  return {};
}

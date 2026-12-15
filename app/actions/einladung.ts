'use server';

import { createClient } from '@/app/utils/supabase/server';
import { supabaseAdmin } from '@/app/utils/supabase/admin';
import { einladungPruefen, profilVerknuepfen } from '@/app/utils/auth/profil';
import { zielFuerRolle } from '@/app/utils/roles';

export async function einladungAnnehmen(
  id: number,
  token: string,
  password: string
): Promise<{ error?: string; ziel?: string }> {
  if (password.length < 8) return { error: 'Das Passwort muss mindestens 8 Zeichen lang sein.' };

  // Einladung erneut prüfen, nie dem Client vertrauen
  const einladung = await einladungPruefen(Number(id), token);
  if (!einladung) return { error: 'Diese Einladung ist ungültig oder wurde bereits verwendet.' };

  // Auth-Konto anlegen. Die E-Mail gilt als bestätigt, weil der Link per Mail verschickt wurde.
  const { data: erstellt, error: createError } = await supabaseAdmin.auth.admin.createUser({
    email: einladung.email,
    password,
    email_confirm: true,
  });

  if (createError || !erstellt.user) {
    console.error('Konto konnte nicht angelegt werden:', createError);
    const vorhanden = /already|registered|exists/i.test(createError?.message ?? '');
    return {
      error: vorhanden
        ? 'Für diese E-Mail-Adresse gibt es bereits ein Konto. Bitte melde dich mit deinem Passwort an – dein Profil wird dabei automatisch verknüpft.'
        : 'Dein Konto konnte nicht angelegt werden. Bitte versuche es erneut.',
    };
  }

  // Login mit dem eingeladenen Profil verknüpfen (entfernt ggf. ein leeres Trigger-Profil)
  const profil = await profilVerknuepfen(erstellt.user);
  if (!profil || profil.id !== einladung.id) {
    console.error('Einladung nicht verknüpft', { einladung: einladung.id, profil });
  }

  // Direkt einloggen (setzt die Session-Cookies)
  const supabase = await createClient();
  const { error: loginError } = await supabase.auth.signInWithPassword({
    email: einladung.email,
    password,
  });
  if (loginError)
    return { error: 'Konto angelegt, aber die Anmeldung ist fehlgeschlagen. Bitte melde dich an.' };

  return { ziel: zielFuerRolle(profil?.rolle ?? einladung.rolle) };
}

const ERLAUBTE_FELDER = [
  'vorname',
  'nachname',
  'telefon',
  'strasse',
  'hausnummer',
  'plz',
  'ort',
] as const;
type ProfilFelder = Partial<Record<(typeof ERLAUBTE_FELDER)[number], string>>;

export async function profilVervollstaendigen(werte: ProfilFelder): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Nicht angemeldet.' };

  // Nur erlaubte Felder übernehmen, damit niemand z. B. rolle oder bearbeiter mitschickt
  const sauber = Object.fromEntries(
    ERLAUBTE_FELDER.filter((k) => typeof werte[k] === 'string').map((k) => [k, werte[k]!.trim()])
  );

  const { error } = await supabase.from('user').update(sauber).eq('user_id', user.id);
  if (error) {
    console.error('Profil konnte nicht gespeichert werden:', error);
    return { error: 'Deine Angaben konnten nicht gespeichert werden.' };
  }
  return {};
}

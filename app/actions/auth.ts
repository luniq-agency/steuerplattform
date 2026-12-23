'use server';

import { createClient } from '@/app/utils/supabase/server';
import { redirect } from 'next/navigation';
import { zielFuerRolle } from '../utils/roles';
import { authFehler } from '../utils/authFehler';
import { profilVerknuepfen } from '../utils/auth/profil';
import { supabaseAdmin } from '../utils/supabase/admin';

export async function getEmails() {
  const supabase = await createClient();
  const { data, error } = await supabase.from('user').select('email').is('user_id', null);
  if (error) throw new Error(error.message);
  return data.map((u) => u.email);
}

export type LoginGrund =
  | 'format'
  | 'kein_konto'
  | 'einladung_offen'
  | 'nur_google'
  | 'passwort'
  | 'nicht_bestaetigt'
  | 'zu_viele'
  | 'gesperrt'
  | 'unbekannt';

export type LoginErgebnis = { ziel?: string; error?: string; grund?: LoginGrund };

/**
 * Bei „Invalid login credentials“ sagt Supabase nicht, OB die Adresse existiert.
 * Hier wird nachgesehen, damit der Nutzer konkretes Feedback bekommt.
 * Läuft nur NACH einem fehlgeschlagenen Login – Supabase begrenzt die Versuche (Rate-Limit),
 * daher lassen sich Adressen darüber nicht massenhaft abfragen.
 */
async function loginGrund(email: string): Promise<{ grund: LoginGrund; text: string }> {
  const { data: profil } = await supabaseAdmin
    .from('user')
    .select('user_id, einladung_token')
    .ilike('email', email)
    .limit(1)
    .maybeSingle();

  if (!profil) {
    return { grund: 'kein_konto', text: 'Zu dieser E-Mail-Adresse gibt es kein Konto. Prüfe die Schreibweise oder registriere dich.' };
  }
  if (!profil.user_id) {
    return profil.einladung_token
      ? { grund: 'einladung_offen', text: 'Du wurdest eingeladen, hast dein Konto aber noch nicht aktiviert. Nutze den Link aus der Einladungs-E-Mail, um dein Passwort festzulegen.' }
      : { grund: 'kein_konto', text: 'Zu dieser E-Mail-Adresse gibt es noch kein aktives Konto. Bitte registriere dich.' };
  }

  // Konto vorhanden: mit Passwort oder nur über Google angelegt?
  const { data } = await supabaseAdmin.auth.admin.getUserById(profil.user_id);
  const anbieter = (data.user?.app_metadata?.providers as string[] | undefined) ?? [data.user?.app_metadata?.provider].filter(Boolean);
  if (anbieter.length && !anbieter.includes('email')) {
    return { grund: 'nur_google', text: 'Dieses Konto wurde mit Google angelegt. Bitte melde dich mit „Mit Google anmelden“ an – oder lege über „Passwort vergessen?“ ein Passwort fest.' };
  }
  return { grund: 'passwort', text: 'Das Passwort ist falsch. Achte auf Groß- und Kleinschreibung oder nutze „Passwort vergessen?“.' };
}

export async function login(email: string, password: string): Promise<LoginErgebnis> {
  const adresse = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(adresse)) {
    return { grund: 'format', error: 'Bitte gib eine gültige E-Mail-Adresse ein (z. B. name@firma.de).' };
  }
  if (!password) return { grund: 'passwort', error: 'Bitte gib dein Passwort ein.' };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: adresse, password });

  if (error) {
    const code = error.code ?? '';
    if (code === 'email_not_confirmed' || /not confirmed/i.test(error.message)) {
      return { grund: 'nicht_bestaetigt', error: 'Deine E-Mail-Adresse ist noch nicht bestätigt. Klicke auf den Link in unserer Bestätigungs-E-Mail – oder lass sie dir erneut schicken.' };
    }
    if (code === 'over_request_rate_limit' || error.status === 429 || /rate limit|too many/i.test(error.message)) {
      return { grund: 'zu_viele', error: 'Zu viele Anmeldeversuche. Bitte warte ein paar Minuten und versuche es dann erneut.' };
    }
    if (code === 'user_banned') {
      return { grund: 'gesperrt', error: 'Dieses Konto ist gesperrt. Bitte wende dich an info@advact.de.' };
    }
    if (code === 'invalid_credentials' || /invalid login credentials/i.test(error.message)) {
      try {
        const { grund, text } = await loginGrund(adresse);
        return { grund, error: text };
      } catch (err) {
        console.error('Login-Diagnose fehlgeschlagen:', err);
        return { grund: 'passwort', error: 'E-Mail-Adresse oder Passwort ist falsch.' };
      }
    }
    console.error('Login error:', error);
    return { grund: 'unbekannt', error: authFehler(error) };
  }

  // Profil sicherstellen (verknüpft auch eine offene Einladung mit gleicher E-Mail)
  const profil = await profilVerknuepfen(data.user);
  return { ziel: zielFuerRolle(profil?.rolle) };
}

/** Bestätigungs-E-Mail erneut senden (nach Registrierung) – Antwort bewusst neutral */
export async function bestaetigungErneutSenden(email: string): Promise<{ hinweis: string }> {
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: email.trim().toLowerCase(),
    options: { emailRedirectTo: `${process.env.NEXT_PUBLIC_BASE_URL}/auth/callback` },
  });
  if (error) console.error('Bestätigung erneut senden fehlgeschlagen:', error);
  return {
    hinweis: /rate limit|too many/i.test(error?.message ?? '')
      ? 'Bitte warte einen Moment, bevor du die E-Mail erneut anforderst.'
      : 'Wir haben dir die Bestätigungs-E-Mail erneut geschickt. Schau auch im Spam-Ordner nach.',
  };
}

export async function resetPassword(email: string) {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: `${process.env.NEXT_PUBLIC_BASE_URL}/passwort-zuruecksetzen`,
  });

  if (error) throw new Error(error.message);
  return data;
}

export async function signUp(email: string, password: string) {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: `${process.env.NEXT_PUBLIC_BASE_URL}/auth/callback` },
  });

  if (error) {
    console.error('SignUp error:', error);
    return { error: authFehler(error) };
  }

  if (!data.session || !data.user) return { needsConfirmation: true };

  const profil = await profilVerknuepfen(data.user);
  return { ziel: profil?.rolle === 'client' ? '/onboarding' : zielFuerRolle(profil?.rolle) };
}

export async function signInWithGoogle() {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${process.env.NEXT_PUBLIC_BASE_URL}/auth/callback`,
    },
  });

  if (error) {
    console.error('SignUp error:', error);
    return { error: authFehler(error) };
  }

  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/');
}

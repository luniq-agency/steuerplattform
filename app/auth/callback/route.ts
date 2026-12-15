import { NextResponse } from 'next/server';
import { createClient } from '@/app/utils/supabase/server';
import { zielFuerRolle } from '@/app/utils/roles';
import { profilVerknuepfen } from '@/app/utils/auth/profil';

// Rückkehr von Google (OAuth) bzw. aus Bestätigungs-Mails
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');

  // Fehler vom Anbieter (z. B. Abbruch im Google-Fenster, falsche Redirect-URL)
  const anbieterFehler = searchParams.get('error_description') ?? searchParams.get('error');
  if (anbieterFehler) {
    console.error('OAuth-Fehler vom Anbieter:', anbieterFehler, request.url);
    return NextResponse.redirect(`${origin}/?fehler=${encodeURIComponent(anbieterFehler)}`);
  }

  if (!code) {
    console.error('Callback ohne Code aufgerufen:', request.url);
    return NextResponse.redirect(`${origin}/?fehler=${encodeURIComponent('Die Anmeldung wurde nicht abgeschlossen. Bitte versuche es erneut.')}`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    console.error('Callback error:', error);
    return NextResponse.redirect(
      `${origin}/?fehler=${encodeURIComponent(error?.message ?? 'Die Anmeldung ist fehlgeschlagen.')}`
    );
  }

  // Profil sicherstellen: Einladung verknüpfen oder neues Mandanten-Profil anlegen
  const profil = await profilVerknuepfen(data.user);
  if (!profil) console.error('Kein Profil für Login', data.user.id);

  return NextResponse.redirect(`${origin}${zielFuerRolle(profil?.rolle)}`);
}

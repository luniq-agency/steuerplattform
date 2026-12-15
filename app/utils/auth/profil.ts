import 'server-only';

import type { User as AuthUser } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/app/utils/supabase/admin';

type Profil = { id: number; rolle: string | null };

const emailNormal = (e?: string | null) => (e ?? '').trim().toLowerCase();

/** Ein vom Auth-Trigger angelegtes, noch leeres Profil? Dann darf es einer Einladung weichen. */
function istLeer(p: { vorname?: string | null; nachname?: string | null; team_aktiv?: number | null; bearbeiter?: number | null }) {
  return !p.vorname && !p.nachname && !p.team_aktiv && !p.bearbeiter;
}

/**
 * Stellt sicher, dass zum Login ein Profil in public.user existiert.
 * 1. Profil mit user_id vorhanden → fertig
 * 2. Einladung (gleiche E-Mail, noch ohne Login) vorhanden → verknüpfen.
 *    Nur bei bestätigter E-Mail, damit niemand ein fremdes Profil übernimmt.
 * 3. Sonst neues Mandanten-Profil anlegen (Selbstregistrierung).
 * Läuft mit dem Service-Role-Key, weil RLS ein noch nicht verknüpftes Profil nicht zeigt.
 */
export async function profilVerknuepfen(user: AuthUser): Promise<Profil | null> {
  const email = emailNormal(user.email);
  const bestaetigt = !!user.email_confirmed_at;

  const { data: eigenes } = await supabaseAdmin
    .from('user')
    .select('id, rolle, vorname, nachname, team_aktiv, bearbeiter')
    .eq('user_id', user.id)
    .maybeSingle();

  // Offene Einladung zur selben E-Mail suchen
  const { data: einladung } =
    email && bestaetigt
      ? await supabaseAdmin
          .from('user')
          .select('id, rolle')
          .is('user_id', null)
          .ilike('email', email)
          .order('created_at', { ascending: true })
          .limit(1)
          .maybeSingle()
      : { data: null };

  if (eigenes && !(einladung && istLeer(eigenes))) return { id: eigenes.id, rolle: eigenes.rolle };

  if (einladung) {
    // Leeres Trigger-Profil entfernen, damit die Einladung den Login übernimmt
    if (eigenes) {
      const { error } = await supabaseAdmin.from('user').delete().eq('id', eigenes.id);
      if (error) {
        console.error('Leeres Profil konnte nicht entfernt werden:', error);
        return { id: eigenes.id, rolle: eigenes.rolle };
      }
    }
    const { error } = await supabaseAdmin
      .from('user')
      .update({ user_id: user.id, einladung_token: null })
      .eq('id', einladung.id);
    if (error) {
      console.error('Einladung konnte nicht verknüpft werden:', error);
      return null;
    }
    return { id: einladung.id, rolle: einladung.rolle };
  }

  // Selbstregistrierung ohne Einladung → neues Mandanten-Profil
  const name = (user.user_metadata?.full_name as string | undefined)?.trim() ?? '';
  const [vorname, ...rest] = name.split(/\s+/);
  const { data: neu, error } = await supabaseAdmin
    .from('user')
    .insert({
      email: user.email,
      rolle: 'client',
      user_id: user.id,
      vorname: (user.user_metadata?.given_name as string | undefined) ?? (vorname || null),
      nachname: (user.user_metadata?.family_name as string | undefined) ?? (rest.join(' ') || null),
    })
    .select('id, rolle')
    .single();
  if (error || !neu) {
    console.error('Profil konnte nicht angelegt werden:', error);
    return null;
  }
  return { id: neu.id, rolle: neu.rolle };
}

/** Einladung zu ID + Code prüfen (für die Seite „Konto erstellen“). Gibt nur unkritische Felder zurück. */
export async function einladungPruefen(id: number, code?: string | null) {
  if (!Number.isFinite(id) || !code || code.length < 20) return null;
  const { data } = await supabaseAdmin
    .from('user')
    .select('id, email, vorname, rolle, user_id, einladung_token')
    .eq('id', id)
    .maybeSingle();
  if (!data || data.user_id || !data.einladung_token || data.einladung_token !== code || !data.email) return null;
  return { id: data.id as number, email: data.email as string, vorname: (data.vorname as string | null) ?? '', rolle: data.rolle as string };
}

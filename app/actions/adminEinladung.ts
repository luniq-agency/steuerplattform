'use server';

import { randomBytes } from 'crypto';
import { createClient } from '@/app/utils/supabase/server';
import { supabaseAdmin } from '@/app/utils/supabase/admin';
import { adminPruefen } from '@/app/utils/stripe/helpers';
import { einladungMailen } from '@/app/utils/einladung/einladungMail';
import { emailFehler } from '@/app/utils/validierung';

export type AdminEintrag = {
  id: number;
  vorname: string | null;
  nachname: string | null;
  email: string | null;
  aktiv: boolean;
  eingeladenAm: string | null;
  ich: boolean;
};

/** Alle Administratoren mit Status (aktiv = Konto angelegt, sonst eingeladen) – nur Admins */
export async function adminsUebersicht(): Promise<{ error?: string; admins?: AdminEintrag[] }> {
  const supabase = await createClient();
  const adminId = await adminPruefen(supabase);
  if (!adminId) return { error: 'Keine Berechtigung.' };

  const { data, error } = await supabaseAdmin
    .from('user')
    .select('id, vorname, nachname, email, user_id, created_at')
    .eq('rolle', 'admin')
    .order('nachname');
  if (error) return { error: 'Die Administratoren konnten nicht geladen werden.' };

  return {
    admins: (data ?? []).map((a) => ({
      id: Number(a.id),
      vorname: a.vorname,
      nachname: a.nachname,
      email: a.email,
      aktiv: !!a.user_id,
      eingeladenAm: a.created_at,
      ich: Number(a.id) === adminId,
    })),
  };
}

/**
 * Neuen Administrator einladen – gleicher Weg wie bei Agenturen:
 * Profil mit Rolle „admin“ + Einladungscode anlegen, Mail mit Link /konto-erstellen/<id>?code=…
 * Nur Admins (nicht Partner) dürfen das.
 */
export async function adminEinladen(werte: {
  vorname: string;
  nachname: string;
  email: string;
}): Promise<{ error?: string; gesendetAn?: string }> {
  const supabase = await createClient();
  const adminId = await adminPruefen(supabase);
  if (!adminId) return { error: 'Keine Berechtigung.' };

  const vorname = werte.vorname.trim();
  const nachname = werte.nachname.trim();
  const email = werte.email.trim().toLowerCase();
  if (!vorname || !nachname) return { error: 'Bitte Vor- und Nachnamen angeben.' };
  if (!email) return { error: 'Bitte eine E-Mail-Adresse angeben.' };
  const mailFehler = emailFehler(email);
  if (mailFehler) return { error: mailFehler };

  // Keine Doppelten: gleiche Adresse darf es nicht schon geben (egal welche Rolle)
  const { data: vorhanden } = await supabaseAdmin.from('user').select('id, rolle').ilike('email', email).limit(1);
  if (vorhanden?.length) {
    return {
      error:
        vorhanden[0].rolle === 'admin'
          ? 'Diese Person ist bereits als Administrator eingetragen. Nutze „Einladung erneut senden“.'
          : 'Zu dieser E-Mail-Adresse gibt es bereits ein Konto mit einer anderen Rolle. Bitte die Rolle dort ändern statt neu einzuladen.',
    };
  }

  const { data: einladender } = await supabaseAdmin.from('user').select('vorname, nachname').eq('id', adminId).maybeSingle();

  const { data: neu, error } = await supabaseAdmin
    .from('user')
    .insert({
      vorname,
      nachname,
      email,
      rolle: 'admin',
      status: 'pending',
      referrer: adminId,
      einladung_token: randomBytes(32).toString('base64url'),
    })
    .select('id')
    .single();
  if (error || !neu) {
    console.error('Admin konnte nicht angelegt werden:', error);
    return { error: 'Der Administrator konnte nicht angelegt werden.' };
  }

  const res = await einladungMailen(Number(neu.id), 'admin_einladung', {
    eingeladen_von: [einladender?.vorname, einladender?.nachname].filter(Boolean).join(' '),
  });
  if (res.error) return { error: `Angelegt, aber: ${res.error} Du kannst die Einladung erneut senden.` };
  return res;
}

/** Einladung erneut senden (z. B. wenn die Mail nicht ankam) */
export async function adminEinladungSenden(id: number): Promise<{ error?: string; gesendetAn?: string }> {
  const supabase = await createClient();
  const adminId = await adminPruefen(supabase);
  if (!adminId) return { error: 'Keine Berechtigung.' };
  const { data: einladender } = await supabaseAdmin.from('user').select('vorname, nachname').eq('id', adminId).maybeSingle();
  return einladungMailen(Number(id), 'admin_einladung', {
    eingeladen_von: [einladender?.vorname, einladender?.nachname].filter(Boolean).join(' '),
  });
}

/** Noch nicht angenommene Einladung zurückziehen (Profil löschen) – aktive Admins bleiben unberührt */
export async function adminEinladungZurueckziehen(id: number): Promise<{ error?: string }> {
  const supabase = await createClient();
  const adminId = await adminPruefen(supabase);
  if (!adminId) return { error: 'Keine Berechtigung.' };

  const { data, error } = await supabaseAdmin
    .from('user')
    .delete()
    .eq('id', id)
    .eq('rolle', 'admin')
    .is('user_id', null) // nur offene Einladungen
    .select('id');
  if (error) return { error: 'Die Einladung konnte nicht zurückgezogen werden.' };
  if (!data?.length) return { error: 'Nur offene Einladungen können zurückgezogen werden.' };
  return {};
}

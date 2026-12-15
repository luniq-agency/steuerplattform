'use server';

import { createClient } from '@/app/utils/supabase/server';
import { ibanFehler, ibanNormalisieren } from '@/app/utils/iban';

// Wer darf die Unternehmensdaten des Teams bearbeiten?
const BEARBEITER_ROLLEN = ['Admin', 'Manager'];

const FELDER = [
  'team_name',
  'team_email',
  'team_telefon',
  'team_webseite',
  'anschrift_strasse',
  'anschrift_hausnummer',
  'anschrift_plz',
  'anschrift_ort',
  'land',
  'ust',
  'iban',
  'team_kontoinhaber',
] as const;

export type UnternehmenWerte = Partial<Record<(typeof FELDER)[number], string | null>>;

/** Rolle im aktiven Team und ob man die Unternehmensdaten bearbeiten darf */
export async function meineTeamRolle(): Promise<{ teamId: number | null; rolle: string | null; darfBearbeiten: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { teamId: null, rolle: null, darfBearbeiten: false };

  const { data: profil } = await supabase
    .from('user')
    .select('id, team_aktiv')
    .eq('user_id', user.id)
    .maybeSingle();
  if (!profil?.team_aktiv) return { teamId: null, rolle: null, darfBearbeiten: false };

  const [{ data: mitglied }, { data: team }] = await Promise.all([
    supabase.from('teammitglied').select('rolle').eq('team', profil.team_aktiv).eq('user', profil.id).maybeSingle(),
    supabase.from('team').select('created_by').eq('id', profil.team_aktiv).maybeSingle(),
  ]);

  // Wer das Team angelegt hat, gilt immer als Admin
  const rolle = team?.created_by === profil.id ? 'Admin' : (mitglied?.rolle ?? null);
  return { teamId: profil.team_aktiv, rolle, darfBearbeiten: !!rolle && BEARBEITER_ROLLEN.includes(rolle) };
}

/** Unternehmensdaten des aktiven Teams speichern – nur für Team-Admins und -Manager */
export async function unternehmenSpeichern(werte: UnternehmenWerte): Promise<{ error?: string }> {
  const { teamId, darfBearbeiten } = await meineTeamRolle();
  if (!teamId) return { error: 'Kein aktives Team.' };
  if (!darfBearbeiten) return { error: 'Nur Team-Admins und Manager dürfen die Unternehmensdaten ändern.' };

  const daten: Record<string, string | null> = {};
  for (const key of FELDER) {
    if (!(key in werte)) continue;
    const wert = werte[key];
    daten[key] = typeof wert === 'string' ? wert.trim() || null : null;
  }
  if (!daten.team_name) return { error: 'Bitte einen Firmennamen angeben.' };
  if (daten.iban) {
    const problem = ibanFehler(daten.iban);
    if (problem) return { error: `IBAN: ${problem}` };
    daten.iban = ibanNormalisieren(daten.iban);
  }
  if (daten.ust) daten.ust = daten.ust.replace(/\s/g, '').toUpperCase();

  const supabase = await createClient();
  const { error } = await supabase.from('team').update(daten).eq('id', teamId);
  if (error) {
    console.error('Unternehmensdaten konnten nicht gespeichert werden:', error);
    return { error: 'Die Unternehmensdaten konnten nicht gespeichert werden.' };
  }
  return {};
}

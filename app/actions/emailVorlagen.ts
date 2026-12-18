'use server';

import { createClient } from '@/app/utils/supabase/server';
import { adminPruefen } from '@/app/utils/stripe/helpers';
import { emailMitVorlage, vorlageHolen } from '@/app/utils/emails/versand';
import { beispielWerte, VORLAGEN, vorlageDefinition, type VorlagenSchluessel } from '@/app/utils/emails/vorlagen';

// Verwaltung der E-Mail-Vorlagen (nur Admins). Speichern in Tabelle email_vorlage (RLS: nur Admin).

export type VorlagenUebersicht = {
  schluessel: VorlagenSchluessel;
  name: string;
  beschreibung: string;
  empfaenger: string;
  angepasst: boolean;
  geaendertAm: string | null;
};

async function adminOderFehler() {
  const supabase = await createClient();
  const adminId = await adminPruefen(supabase);
  return { supabase, adminId };
}

const TABELLE_FEHLT = 'Die Tabelle „email_vorlage“ fehlt noch in Supabase. Bitte das SQL aus der Anleitung ausführen.';
const tabelleFehlt = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === '42P01' || e.code === 'PGRST205' || /email_vorlage/.test(e.message ?? ''));

export async function vorlagenListe(): Promise<{ error?: string; vorlagen?: VorlagenUebersicht[] }> {
  const { supabase, adminId } = await adminOderFehler();
  if (!adminId) return { error: 'Keine Berechtigung.' };

  const { data, error } = await supabase.from('email_vorlage').select('schluessel, aktualisiert_at');
  const gespeichert = new Map((data ?? []).map((d) => [d.schluessel as string, d.aktualisiert_at as string | null]));

  return {
    error: tabelleFehlt(error) ? TABELLE_FEHLT : undefined,
    vorlagen: VORLAGEN.map((v) => ({
      schluessel: v.schluessel,
      name: v.name,
      beschreibung: v.beschreibung,
      empfaenger: v.empfaenger,
      angepasst: gespeichert.has(v.schluessel),
      geaendertAm: gespeichert.get(v.schluessel) ?? null,
    })),
  };
}

export async function vorlageLaden(schluessel: string): Promise<{
  error?: string;
  betreff?: string;
  inhalt?: string;
  rahmen?: string;
  angepasst?: boolean;
}> {
  const { supabase, adminId } = await adminOderFehler();
  if (!adminId) return { error: 'Keine Berechtigung.' };
  const def = vorlageDefinition(schluessel);
  if (!def) return { error: 'Unbekannte Vorlage.' };

  const [aktuell, rahmen, { data }] = await Promise.all([
    vorlageHolen(def.schluessel),
    vorlageHolen('rahmen'),
    supabase.from('email_vorlage').select('schluessel').eq('schluessel', def.schluessel).maybeSingle(),
  ]);
  return { betreff: aktuell.betreff, inhalt: aktuell.inhalt, rahmen: rahmen.inhalt, angepasst: !!data };
}

function pruefen(schluessel: VorlagenSchluessel, betreff: string, inhalt: string): string | null {
  if (!inhalt.trim()) return 'Der Inhalt darf nicht leer sein.';
  if (schluessel === 'rahmen' && !/\{\{\s*inhalt\s*\}\}/.test(inhalt))
    return 'Der Rahmen muss den Platzhalter {{inhalt}} enthalten – sonst fehlt in jeder E-Mail der eigentliche Text.';
  if (schluessel !== 'rahmen' && !betreff.trim()) return 'Bitte einen Betreff angeben.';
  // Pflicht-Platzhalter, ohne die die Mail nutzlos wäre (z. B. Link, Code)
  const pflicht: Partial<Record<VorlagenSchluessel, string[]>> = {
    upload_link: ['link'],
    upload_code: ['code'],
    zahlungserinnerung: ['link'],
    agentur_einladung: ['link'],
    admin_einladung: ['link'],
  };
  for (const p of pflicht[schluessel] ?? []) {
    const re = p === 'link' ? /\{\{\s*(link|button\s*:[^}]+)\s*\}\}/ : new RegExp(`\\{\\{\\s*${p}\\s*\\}\\}`);
    if (!re.test(`${betreff} ${inhalt}`)) return `Die Vorlage braucht den Platzhalter {{${p}}}${p === 'link' ? ' oder einen {{button:…}}' : ''}.`;
  }
  return null;
}

export async function vorlageSpeichern(schluessel: string, betreff: string, inhalt: string): Promise<{ error?: string }> {
  const { supabase, adminId } = await adminOderFehler();
  if (!adminId) return { error: 'Keine Berechtigung.' };
  const def = vorlageDefinition(schluessel);
  if (!def) return { error: 'Unbekannte Vorlage.' };
  const problem = pruefen(def.schluessel, betreff, inhalt);
  if (problem) return { error: problem };

  const { error } = await supabase.from('email_vorlage').upsert(
    { schluessel: def.schluessel, betreff: betreff.trim(), inhalt, aktualisiert_at: new Date().toISOString(), aktualisiert_von: adminId },
    { onConflict: 'schluessel' }
  );
  if (error) {
    console.error('Vorlage nicht gespeichert:', error);
    return { error: tabelleFehlt(error) ? TABELLE_FEHLT : 'Die Vorlage konnte nicht gespeichert werden.' };
  }
  return {};
}

/** Gespeicherte Fassung löschen → es gilt wieder der Standardtext */
export async function vorlageZuruecksetzen(schluessel: string): Promise<{ error?: string }> {
  const { supabase, adminId } = await adminOderFehler();
  if (!adminId) return { error: 'Keine Berechtigung.' };
  if (!vorlageDefinition(schluessel)) return { error: 'Unbekannte Vorlage.' };
  const { error } = await supabase.from('email_vorlage').delete().eq('schluessel', schluessel);
  if (error && !tabelleFehlt(error)) return { error: 'Die Vorlage konnte nicht zurückgesetzt werden.' };
  return {};
}

/** Testmail mit Beispielwerten an die eigene Adresse – mit der (noch ungespeicherten) Fassung aus dem Editor */
export async function vorlageTesten(schluessel: string, betreff: string, inhalt: string): Promise<{ error?: string; gesendetAn?: string }> {
  const { supabase, adminId } = await adminOderFehler();
  if (!adminId) return { error: 'Keine Berechtigung.' };
  const def = vorlageDefinition(schluessel);
  if (!def) return { error: 'Unbekannte Vorlage.' };
  const problem = pruefen(def.schluessel, betreff, inhalt);
  if (problem) return { error: problem };

  const { data: ich } = await supabase.from('user').select('email').eq('id', adminId).maybeSingle();
  if (!ich?.email) return { error: 'Für dein Konto ist keine E-Mail-Adresse hinterlegt.' };

  try {
    if (def.schluessel === 'rahmen') {
      // Rahmen mit einer Beispiel-Benachrichtigung testen
      const beispiel = vorlageDefinition('benachrichtigung')!;
      await emailMitVorlage(ich.email, 'benachrichtigung', beispielWerte(beispiel), { rahmen: inhalt });
    } else {
      await emailMitVorlage(ich.email, def.schluessel, beispielWerte(def), {
        fassung: { betreff: `[TEST] ${betreff}`, inhalt },
      });
    }
  } catch (err) {
    console.error('Testmail fehlgeschlagen:', err);
    return { error: 'Die Testmail konnte nicht gesendet werden.' };
  }
  return { gesendetAn: ich.email };
}

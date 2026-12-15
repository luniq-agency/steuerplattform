'use server';

import { createClient } from '@/app/utils/supabase/server';
import { ibanFehler, ibanNormalisieren } from '@/app/utils/iban';
import { mandantFehler } from '@/app/utils/validierung';

const AVATAR_BUCKET = 'avatare';

// Felder, die jeder an seinem eigenen Profil ändern darf (je nach Rolle)
const FELDER_ALLE = ['vorname', 'nachname', 'telefon', 'strasse', 'hausnummer', 'plz', 'ort'] as const;
const FELDER_MITARBEITER = ['firma'] as const;
const FELDER_MANDANT = ['geburtsdatum', 'beruf', 'berufsstatus', 'familienstand', 'kinder', 'steuer_id', 'iban'] as const;

export type ProfilWerte = Partial<Record<
  (typeof FELDER_ALLE)[number] | (typeof FELDER_MITARBEITER)[number] | (typeof FELDER_MANDANT)[number],
  string | number | null
>>;

async function eigenesProfil() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profil } = await supabase
    .from('user')
    .select('id, rolle, avatar')
    .eq('user_id', user.id)
    .maybeSingle();
  if (!profil) return null;
  return { supabase, profil };
}

/** Persönliche Daten des eingeloggten Nutzers speichern */
export async function profilSpeichern(werte: ProfilWerte): Promise<{ error?: string }> {
  const ctx = await eigenesProfil();
  if (!ctx) return { error: 'Nicht angemeldet.' };
  const { supabase, profil } = ctx;

  const erlaubt: readonly string[] = [
    ...FELDER_ALLE,
    ...(profil.rolle === 'client' ? FELDER_MANDANT : FELDER_MITARBEITER),
  ];

  const daten: Record<string, string | number | null> = {};
  for (const [key, wert] of Object.entries(werte)) {
    if (!erlaubt.includes(key)) continue;
    daten[key] = typeof wert === 'string' ? wert.trim() || null : wert ?? null;
  }
  if (typeof daten.iban === 'string') {
    const problem = ibanFehler(daten.iban);
    if (problem) return { error: `IBAN: ${problem}` };
    daten.iban = ibanNormalisieren(daten.iban) || null;
  }
  if (typeof daten.steuer_id === 'string') daten.steuer_id = daten.steuer_id.replace(/\s/g, '');
  if (!daten.vorname || !daten.nachname) return { error: 'Vor- und Nachname sind Pflichtfelder.' };
  const fehler = mandantFehler(daten);
  if (fehler.length) return { error: fehler.join(' ') };

  const { error } = await supabase.from('user').update(daten).eq('id', profil.id);
  if (error) {
    console.error('Profil konnte nicht gespeichert werden:', error);
    return { error: 'Das Profil konnte nicht gespeichert werden.' };
  }
  return {};
}

/**
 * Profilbild setzen oder entfernen.
 * Die Datei lädt der Browser vorher selbst hoch (Bucket "avatare", Ordner = eigene Profil-ID).
 */
export async function profilbildSetzen(pfad: string | null): Promise<{ url?: string | null; error?: string }> {
  const ctx = await eigenesProfil();
  if (!ctx) return { error: 'Nicht angemeldet.' };
  const { supabase, profil } = ctx;

  if (pfad && !pfad.startsWith(`${profil.id}/`)) return { error: 'Ungültiger Dateipfad.' };

  const url = pfad ? supabase.storage.from(AVATAR_BUCKET).getPublicUrl(pfad).data.publicUrl : null;

  const { error } = await supabase.from('user').update({ avatar: url }).eq('id', profil.id);
  if (error) return { error: 'Das Profilbild konnte nicht gespeichert werden.' };

  // altes eigenes Bild aufräumen (Google-Bilder usw. bleiben unberührt)
  const alt = String(profil.avatar ?? '');
  const marker = `/object/public/${AVATAR_BUCKET}/`;
  if (alt.includes(marker)) {
    const altPfad = decodeURIComponent(alt.split(marker)[1].split('?')[0]);
    if (altPfad !== pfad && altPfad.startsWith(`${profil.id}/`)) {
      await supabase.storage.from(AVATAR_BUCKET).remove([altPfad]);
    }
  }

  return { url };
}

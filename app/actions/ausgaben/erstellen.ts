'use server';

import { createClient } from '@/app/utils/supabase/server';
import { Intervall, wiederholungsDatum } from '@/app/utils/ausgaben/wiederholung';
import { WAEHRUNG_CODES } from '@/app/utils/ausgaben/waehrungen';
import { Kurs, kursZuEUR } from '@/app/utils/ausgaben/wechselkurs';

const INTERVALLE: Intervall[] = ['woechentlich', 'monatlich', 'quartalsweise', 'jaehrlich'];

export type NeueAusgabe = {
  belegPfad: string | null; // Pfad im Bucket "uploads", vom Browser hochgeladen
  betragBrutto: number; // in der Belegwährung
  bezeichnung: string;
  datum: string; // 'YYYY-MM-DD'
  intervall: Intervall | '';
  konto: string | null; // Kontonummer SKR03, z. B. '0027'
  rechnungsnummer: string;
  status: string;
  steuersatz: number; // z. B. 0.19
  waehrung: string; // 'EUR', 'USD', …
  wechselkurs: number | null; // 1 Fremdwährung = x EUR; null → EZB-Kurs zum Belegdatum
};

/** EZB-Kurs für die Anzeige im Formular */
export async function wechselkursAbrufen(waehrung: string, datum: string): Promise<Kurs | null> {
  if (!WAEHRUNG_CODES.includes(waehrung)) return null;
  return kursZuEUR(waehrung, datum);
}

export async function ausgabeErstellen(
  eingabe: NeueAusgabe
): Promise<{ id?: number; naechste?: string | null; error?: string }> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Nicht angemeldet.' };

  const { data: profil } = await supabase
    .from('user')
    .select('id, team_aktiv')
    .eq('user_id', user.id)
    .maybeSingle();
  if (!profil?.team_aktiv) return { error: 'Kein aktives Team.' };

  if (!/^\d{4}-\d{2}-\d{2}$/.test(eingabe.datum)) return { error: 'Bitte ein gültiges Belegdatum angeben.' };
  if (!(eingabe.betragBrutto > 0)) return { error: 'Bitte einen Betrag angeben.' };
  if (eingabe.intervall && !INTERVALLE.includes(eingabe.intervall)) return { error: 'Ungültiges Intervall.' };
  // Beleg darf nur im eigenen Ordner liegen
  if (eingabe.belegPfad && !eingabe.belegPfad.startsWith(`${profil.id}/`)) return { error: 'Ungültiger Dateipfad.' };

  // Währung: in EUR umrechnen (Buchhaltung und Statistiken rechnen in EUR)
  if (!WAEHRUNG_CODES.includes(eingabe.waehrung)) return { error: 'Ungültige Währung.' };
  if (eingabe.konto && !/^\d{4,5}$/.test(eingabe.konto)) return { error: 'Ungültige Kontonummer.' };
  let kurs = 1;
  let kursDatum: string | null = null;
  if (eingabe.waehrung !== 'EUR') {
    if (eingabe.wechselkurs && eingabe.wechselkurs > 0) {
      kurs = eingabe.wechselkurs; // manuell, z. B. Kurs laut Kontoauszug
    } else {
      const ezb = await kursZuEUR(eingabe.waehrung, eingabe.datum);
      if (!ezb) return { error: 'Der Wechselkurs konnte nicht ermittelt werden. Bitte manuell eintragen.' };
      kurs = ezb.kurs;
      kursDatum = ezb.datum;
    }
  }

  const original = Math.round(eingabe.betragBrutto * 100) / 100;
  const brutto = Math.round(original * kurs * 100) / 100;
  const netto = Math.round((brutto / (1 + eingabe.steuersatz)) * 100) / 100;
  const intervall = eingabe.intervall || null;
  const naechste = intervall ? wiederholungsDatum(eingabe.datum, intervall, 1) : null;

  const { data, error } = await supabase
    .from('ausgabe')
    .insert({
      beleg: eingabe.belegPfad,
      betrag_brutto: brutto,
      betrag_gesamt: brutto,
      betrag_netto: netto,
      betrag_steuern: Math.round((brutto - netto) * 100) / 100,
      bezeichnung: eingabe.bezeichnung.trim() || null,
      created_by: profil.id,
      datum: eingabe.datum,
      konto: eingabe.konto || null,
      quelle: 'manuell',
      rechnungsnummer: eingabe.rechnungsnummer.trim() || null,
      status: eingabe.status,
      steuersatz: eingabe.steuersatz,
      team: profil.team_aktiv,
      // Währung
      waehrung: eingabe.waehrung,
      betrag_original: eingabe.waehrung === 'EUR' ? null : original,
      wechselkurs: eingabe.waehrung === 'EUR' ? null : kurs,
      kurs_datum: eingabe.waehrung === 'EUR' ? null : kursDatum ?? eingabe.datum,
      // Wiederholung
      intervall,
      naechste_faelligkeit: naechste,
      wiederholung_aktiv: !!intervall,
      wiederholung_nr: 0,
    })
    .select('id')
    .single();

  if (error || !data) {
    console.error('Ausgabe konnte nicht angelegt werden:', error);
    return { error: 'Die Ausgabe konnte nicht gespeichert werden.' };
  }
  return { id: data.id, naechste };
}

/** Wiederholung einer Ausgabe beenden (z. B. Vertrag gekündigt) */
export async function wiederholungBeenden(id: number): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase
    .from('ausgabe')
    .update({ wiederholung_aktiv: false, naechste_faelligkeit: null })
    .eq('id', id);
  return error ? { error: 'Die Wiederholung konnte nicht beendet werden.' } : {};
}

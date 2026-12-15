'use server';

import { Vorgang, Vorgangaufgabe, Vorgangupdate } from '@/app/types/vorgang';
import { createClient } from '@/app/utils/supabase/server';
import { aenderungenBeschreiben, ichLaden, verlaufEintragen } from '@/app/utils/vorgang/verlauf';

// CREATE
export async function putVorgang(payload: Partial<Vorgang>): Promise<Vorgang> {
  const supabase = await createClient();
  const { data, error } = await supabase.from('vorgang').insert(payload).select().single();
  if (error || !data) {
    console.error('putVorgang:', error);
    throw new Error(error?.message ?? 'Eintrag konnte nicht gespeichert werden.');
  }
  return data;
}

export async function putVorgangAufgabe(payload: Partial<Vorgangaufgabe>): Promise<Vorgangaufgabe> {
  const supabase = await createClient();
  const { data, error } = await supabase.from('vorgang_aufgabe').insert(payload).select().single();
  if (error || !data) {
    console.error('putVorgangAufgabe:', error);
    throw new Error(error?.message ?? 'Eintrag konnte nicht gespeichert werden.');
  }
  const ich = await ichLaden(supabase);
  if (ich) await verlaufEintragen(supabase, ich, Number(data.vorgang), `${ich.name} hat die Aufgabe „${data.name}“ erstellt.`);
  return data;
}

export async function putVorgangUpdate(payload: Partial<Vorgangupdate>): Promise<Vorgangupdate> {
  const supabase = await createClient();
  const { data, error } = await supabase.from('vorgang_update').insert(payload).select().single();
  if (error || !data) {
    console.error('putVorgangUpdate:', error);
    throw new Error(error?.message ?? 'Eintrag konnte nicht gespeichert werden.');
  }
  return data;
}

// READ
/**
 * Alle Vorgänge eines Mandanten: verknüpft (user) ODER selbst angelegt (created_by).
 * Vorher nur created_by – Vorgänge, die Admin/Agentur für den Mandanten angelegt haben, fehlten.
 */
export async function fetchVorgaengeByClient(id: string | number): Promise<Vorgang[]> {
  const nr = Number(id);
  if (!Number.isInteger(nr) || nr <= 0) return [];
  const supabase = await createClient();
  const [verknuepft, erstellt] = await Promise.all([
    supabase.from('vorgang').select().eq('user', nr),
    supabase.from('vorgang').select().eq('created_by', nr),
  ]);
  if (verknuepft.error) console.error('fetchVorgaengeByClient (user):', verknuepft.error);
  if (erstellt.error) console.error('fetchVorgaengeByClient (created_by):', erstellt.error);

  // Zusammenführen ohne Doppelte, neueste zuerst
  const alle = new Map<number, Vorgang>();
  for (const v of [...(verknuepft.data ?? []), ...(erstellt.data ?? [])]) alle.set(Number(v.id), v);
  return [...alle.values()].sort(
    (a, b) => new Date(b.created_at as unknown as string).getTime() - new Date(a.created_at as unknown as string).getTime()
  );
}

export async function fetchVorgangById(id: string | number): Promise<Vorgang> {
  const supabase = await createClient();
  const { data } = await supabase.from('vorgang').select().eq('id', id).single();
  return data;
}

export async function fetchVorgangAufgaben(id: string | number): Promise<Vorgangaufgabe[]> {
  const supabase = await createClient();
  const { data } = await supabase.from('vorgang_aufgabe').select().eq('vorgang', id);
  return data || [];
}

export async function fetchVorgaengeAdmin(): Promise<Vorgang[]> {
  const supabase = await createClient();
  const { data } = await supabase.from('vorgang').select().neq('status', 'geschlossen');
  return data || [];
}

export async function fetchVorgaengeAll(): Promise<Vorgang[]> {
  const supabase = await createClient();
  const { data } = await supabase.from('vorgang').select();
  return data || [];
}

export async function fetchVorgangUpdates(id: number): Promise<Vorgangupdate[]> {
  const supabase = await createClient();
  const { data } = await supabase.from('vorgang_update').select().eq('vorgang', id);
  return data || [];
}

// UPDATE
// Felder, die nur technisch sind und keinen Verlaufseintrag auslösen
const OHNE_VERLAUF = new Set(['last_updated', 'opened_advact', 'opened_client']);

/**
 * Vorgang ändern. Jede inhaltliche Änderung (Status, Bearbeiter, Frist, Titel …)
 * wird automatisch im Verlauf erfasst.
 * `verlauf: false` nur verwenden, wenn der Aufrufer selbst einen eigenen Eintrag schreibt.
 */
export async function patchVorgang(
  payload: Partial<Vorgang>,
  id: string | number,
  optionen: { verlauf?: boolean } = {}
): Promise<Vorgang> {
  const supabase = await createClient();
  const mitVerlauf =
    optionen.verlauf !== false && Object.keys(payload).some((k) => !OHNE_VERLAUF.has(k));

  const { data: alt } = mitVerlauf
    ? await supabase.from('vorgang').select().eq('id', id).maybeSingle()
    : { data: null };

  const { data, error } = await supabase
    .from('vorgang')
    .update({ last_updated: new Date(), ...payload })
    .eq('id', id)
    .select()
    .single();
  if (error || !data) {
    console.error('patchVorgang:', error);
    throw new Error(error?.message ?? 'Der Vorgang konnte nicht gespeichert werden.');
  }

  if (mitVerlauf && alt) {
    const ich = await ichLaden(supabase);
    if (ich) {
      const eintraege = await aenderungenBeschreiben(supabase, ich, alt, payload);
      for (const e of eintraege) await verlaufEintragen(supabase, ich, Number(id), e.text, e.dokumente);
    }
  }
  return data;
}

export async function patchVorgangAufgabe(
  payload: Partial<Vorgangaufgabe>,
  id: string | number
): Promise<Vorgangaufgabe> {
  const supabase = await createClient();
  const { data: alt } = await supabase.from('vorgang_aufgabe').select().eq('id', id).maybeSingle();
  const { data, error } = await supabase
    .from('vorgang_aufgabe')
    .update(payload)
    .eq('id', id)
    .select()
    .single();
  if (error || !data) {
    console.error('patchVorgangAufgabe:', error);
    throw new Error(error?.message ?? 'Die Aufgabe konnte nicht gespeichert werden.');
  }

  const ich = await ichLaden(supabase);
  if (ich && alt) {
    const vorgangId = Number(data.vorgang);
    if ('erledigt' in payload && !!alt.erledigt !== !!data.erledigt) {
      await verlaufEintragen(
        supabase,
        ich,
        vorgangId,
        data.erledigt
          ? `${ich.name} hat die Aufgabe „${data.name}“ erledigt.`
          : `${ich.name} hat die Aufgabe „${data.name}“ wieder geöffnet.`
      );
    }
    if ('name' in payload && alt.name !== data.name) {
      await verlaufEintragen(supabase, ich, vorgangId, `${ich.name} hat die Aufgabe „${alt.name}“ in „${data.name}“ umbenannt.`);
    }
    await supabase.from('vorgang').update({ last_updated: new Date() }).eq('id', vorgangId);
  }
  return data;
}

/**
 * Vorgang beim ersten Öffnen durch einen Bearbeiter auf „In Bearbeitung“ setzen.
 * Atomar (nur wenn der Status noch „neu“ ist): mehrfaches Öffnen, doppelte Effekte oder
 * zwei offene Tabs erzeugen so genau EINEN Verlaufseintrag. Mandanten lösen das nicht aus.
 */
export async function vorgangOeffnen(id: string | number): Promise<boolean> {
  const supabase = await createClient();
  const ich = await ichLaden(supabase);
  if (!ich) return false;

  const { data: profil } = await supabase.from('user').select('rolle').eq('id', ich.id).maybeSingle();
  if (!profil || !['admin', 'partner', 'agency'].includes(String(profil.rolle))) return false;

  const { data, error } = await supabase
    .from('vorgang')
    .update({ status: 'in_bearbeitung', last_updated: new Date() })
    .eq('id', id)
    .eq('status', 'neu')
    .select('id');
  if (error) {
    console.error('vorgangOeffnen:', error);
    return false;
  }
  if (!data?.length) return false; // schon geöffnet → kein Eintrag

  await verlaufEintragen(supabase, ich, Number(id), `${ich.name} hat den Vorgang geöffnet.`);
  return true;
}

// DELETE
export async function deleteVorgang(id: string | number) {
  const supabase = await createClient();
  const { data } = await supabase.from('vorgang').delete().eq('id', id);
  return data;
}

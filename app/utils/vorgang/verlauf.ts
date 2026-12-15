import 'server-only';

import { ticket_options } from '@/app/constants/Constants';
import { vorgang_status } from '@/app/constants/status/vorgaenge';
import { Vorgang } from '@/app/types/vorgang';
import { formatDate } from '@/app/utils/formats';
import { createClient } from '@/app/utils/supabase/server';

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Ich = { id: number; name: string };

/** Eingeloggten Nutzer (public.user) mit Anzeigenamen laden */
export async function ichLaden(supabase: Supabase): Promise<Ich | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from('user')
    .select('id, vorname, nachname')
    .eq('user_id', user.id)
    .single();
  if (!data) return null;
  const name = `${data.vorname ?? ''} ${data.nachname ?? ''}`.trim() || 'Jemand';
  return { id: Number(data.id), name };
}

/**
 * Eintrag in den Verlauf eines Vorgangs schreiben.
 * Fehler werden nur protokolliert – der Verlauf darf die eigentliche Aktion nie blockieren.
 */
export async function verlaufEintragen(
  supabase: Supabase,
  ich: Ich,
  vorgangId: number,
  text: string,
  dokumente?: number[]
) {
  const { error } = await supabase.from('vorgang_update').insert({
    body: text,
    created_by: ich.id,
    vorgang: vorgangId,
    ...(dokumente?.length ? { dokumente } : {}),
  });
  if (error) console.error('Verlaufseintrag fehlgeschlagen:', error);
}

// ---------- Texte für Änderungen am Vorgang ----------

const STATUS_EXTRA: Record<string, string> = { wiedervorlage: 'Wiedervorlage' };

const statusLabel = (s?: string | null) =>
  vorgang_status.find((x) => x.value === s)?.label ?? STATUS_EXTRA[s ?? ''] ?? s ?? '–';

const kategorieLabel = (k?: string | null) =>
  ticket_options.find((x) => x.value === k)?.label ?? k ?? '–';

const datum = (d: unknown) => (d ? formatDate(d as Date) : null);

async function nutzerName(supabase: Supabase, id: number | null | undefined) {
  if (!id) return 'niemanden';
  const { data } = await supabase.from('user').select('vorname, nachname').eq('id', id).maybeSingle();
  return data ? `${data.vorname ?? ''} ${data.nachname ?? ''}`.trim() || 'Unbekannt' : 'Unbekannt';
}

/** Vergleicht alten und neuen Stand und liefert die Texte für den Verlauf */
export async function aenderungenBeschreiben(
  supabase: Supabase,
  ich: Ich,
  alt: Partial<Vorgang>,
  neu: Partial<Vorgang>
): Promise<{ text: string; dokumente?: number[] }[]> {
  const eintraege: { text: string; dokumente?: number[] }[] = [];
  const n = ich.name;
  const geaendert = (k: keyof Vorgang) => k in neu && String(alt[k] ?? '') !== String(neu[k] ?? '');

  if (geaendert('status')) {
    if (alt.status === 'neu' && neu.status === 'in_bearbeitung') {
      eintraege.push({ text: `${n} hat den Vorgang geöffnet.` });
    } else if (neu.status === 'geschlossen') {
      eintraege.push({ text: `${n} hat den Vorgang abgeschlossen.` });
    } else if (alt.status === 'geschlossen') {
      eintraege.push({ text: `${n} hat den Vorgang wieder geöffnet (${statusLabel(neu.status)}).` });
    } else {
      eintraege.push({ text: `${n} hat den Status von „${statusLabel(alt.status)}“ auf „${statusLabel(neu.status)}“ geändert.` });
    }
  }
  if (geaendert('bearbeiter')) {
    eintraege.push({ text: `${n} hat den Vorgang an ${await nutzerName(supabase, neu.bearbeiter)} übertragen.` });
  }
  if (geaendert('user')) {
    eintraege.push({ text: `${n} hat den Mandanten auf ${await nutzerName(supabase, neu.user)} geändert.` });
  }
  if (geaendert('due_date') && datum(alt.due_date) !== datum(neu.due_date)) {
    const d = datum(neu.due_date);
    eintraege.push({ text: d ? `${n} hat die Frist auf den ${d} gesetzt.` : `${n} hat die Frist entfernt.` });
  }
  if (geaendert('titel')) {
    eintraege.push({ text: `${n} hat den Titel in „${neu.titel}“ geändert.` });
  }
  if (geaendert('beschreibung')) {
    eintraege.push({ text: `${n} hat die Beschreibung geändert.` });
  }
  if (geaendert('kategorie')) {
    eintraege.push({ text: `${n} hat die Kategorie auf „${kategorieLabel(neu.kategorie)}“ geändert.` });
  }
  if ('dokumente' in neu) {
    const vorher = new Set((alt.dokumente ?? []).map(Number));
    const nachher = (neu.dokumente ?? []).map(Number);
    const hinzu = nachher.filter((d) => !vorher.has(d));
    const weg = [...vorher].filter((d) => !nachher.includes(d));
    if (hinzu.length) {
      eintraege.push({
        text: `${n} hat ${hinzu.length === 1 ? 'ein Dokument' : `${hinzu.length} Dokumente`} hinzugefügt.`,
        dokumente: hinzu,
      });
    }
    if (weg.length) {
      eintraege.push({ text: `${n} hat ${weg.length === 1 ? 'ein Dokument' : `${weg.length} Dokumente`} entfernt.` });
    }
  }
  return eintraege;
}

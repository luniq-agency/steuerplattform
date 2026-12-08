'use server';

import { TempPosten } from '@/app/types/rechnung/Rechnungen';
import { Beleg, BelegPosten } from '@/app/utils/belege/types';
import { createClient } from '@/app/utils/supabase/server';

export async function createBeleg(
  payload: Partial<Beleg>,
  posten: TempPosten[]
): Promise<{ id?: string; error?: string }> {
  const supabase = await createClient();
  const { data } = await supabase.from('ausgabe').insert(payload).select().single();
  const id = data.id;
  if (posten.length > 0) {
    const rows = posten.map((p) => ({
      ausgabe: id,
      beschreibung: p.beschreibung,
      id: p.id,
      index: p.index,
      menge: p.menge,
      einzelpreis: p.einzelpreis,
      gesamtpreis: p.gesamtpreis,
    }));
    const { error } = await supabase.from('ausgabe_posten').upsert(rows, { onConflict: 'id' });
    if (error) return { id, error: error.message };
  }

  return { id };
}

export async function fetchBeleg(id: number | string): Promise<Beleg> {
  const supabase = await createClient();
  const { data } = await supabase.from('ausgabe').select().eq('id', id).single();
  return data;
}

export async function fetchBelegeByTeam(team: number): Promise<Beleg[]> {
  const supabase = await createClient();
  const { data } = await supabase.from('ausgabe').select().eq('team', team);
  return data || [];
}

export async function fetchBelegPosten(id: number): Promise<BelegPosten[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from('ausgabe_posten').select('*').eq('ausgabe', id);

  if (error) throw new Error(error.message);
  return data;
}

export async function updateBeleg(payload: Partial<Beleg>, id: number): Promise<Beleg> {
  const supabase = await createClient();
  const { data } = await supabase.from('ausgabe').update(payload).eq('id', id).select().single();
  return data;
}

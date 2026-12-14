'use server';

import { Rechnung, Rechnungsposten } from '@/app/types/rechnung/Rechnungen';
import { createClient } from '@/app/utils/supabase/server';

// FETCH
export async function fetchInvoiceById(id: string | number): Promise<Rechnung> {
  const supabase = await createClient();
  const { data } = await supabase.from('rechnung').select('*').eq('id', id).single();
  return data;
}

export async function fetchRechnungenByTeam(team: string | number): Promise<Rechnung[]> {
  const supabase = await createClient();
  const { data } = await supabase.from('rechnung').select('*').eq('team', team);
  return data || [];
}

export async function fetchInvoicePositions(id: string | number): Promise<Rechnungsposten[]> {
  const supabase = await createClient();
  const { data } = await supabase.from('rechnungsposten').select('*').eq('rechnung', id);
  return data || [];
}

// DELETE
export async function deleteInvoice(id: string | number) {
  const supabase = await createClient();
  const { data } = await supabase.from('rechnung').delete().eq('id', id).single();
  return data;
}

// UPDATE
export async function updateInvoice(
  payload: Partial<Rechnung>,
  id: string | number
): Promise<Rechnung> {
  const supabase = await createClient();
  const { data } = await supabase.from('rechnung').update(payload).eq('id', id).select().single();
  return data;
}

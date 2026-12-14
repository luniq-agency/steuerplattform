'use server';

import { createClient } from '@/app/utils/supabase/server';
import { User } from '../types/Database';

export async function adminInvite(
  data: Partial<User>,
): Promise<User> {
  const supabase = await createClient();
  const { data: created, error } = await supabase.from('user').insert(data).select().single();
  if (error) throw new Error(error.message);
  return created;
}

export async function adminLookUp(id: string): Promise<User> {
  const supabase = await createClient();

  const { data, error } = await supabase.from('user').select('*').eq('id', id).single();

  return data;
}

export async function adminsLoadAll(): Promise<User[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from('user').select('*').eq('rolle', 'admin');
  if (error) throw new Error(error.message);
  return data || [];
}

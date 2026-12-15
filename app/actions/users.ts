'use server';

import { createClient } from '@/app/utils/supabase/server';
import { Task, TaskUpdate, User } from '../types/Database';
import { mandantFehler, pruefenOderWerfen } from '@/app/utils/validierung';

export async function userDelete(id: number) {
  const supabase = await createClient();

  const { data, error } = await supabase.from('user').delete().eq('id', id);
  if (error) throw new Error(error.message);

  return data;
}

export async function usersLoadAgentsAdmins(): Promise<User[]> {
  const supabase = await createClient();

  const { data, error } = await supabase.from('user').select('*').in('rolle', ['admin', 'agency']);

  if (error) throw new Error(error.message);
  return data || [];
}

export async function usersLoadAll(): Promise<User[]> {
  const supabase = await createClient();

  const { data, error } = await supabase.from('user').select('*');

  if (error) throw new Error(error.message);
  return data || [];
}

export async function userCreate(userData: Partial<User>) {
  pruefenOderWerfen(mandantFehler(userData, { neu: userData.rolle === 'client' }));
  const supabase = await createClient();

  const { data, error } = await supabase.from('user').insert(userData).select().single();
  if (error) throw new Error(error.message);

  return data;
}

export async function userLookup(id: number): Promise<User> {
  const supabase = await createClient();
  const { data, error } = await supabase.from('user').select('*').eq('id', id).single();
  return data;
}

export async function userLookupWithId(id: string): Promise<User> {
  const supabase = await createClient();

  const { data, error } = await supabase.from('user').select('*').eq('user_id', id).single();
  if (error) throw new Error(error.message);

  return data;
}
export async function userUpdate(userData: Partial<User>, id: number) {
  pruefenOderWerfen(mandantFehler(userData));
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('user')
    .update(userData)
    .eq('id', id)
    .select()
    .single();
  if (error) throw new Error(error.message);

  return data;
}

export async function usersLoadByRole(role: string): Promise<User[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from('user').select('*').eq('rolle', role);
  if (error) throw new Error(error.message);
  return data || [];
}

/**
 * Mandanten für Auswahllisten (Abos, Rechnungen …):
 * nur Rolle 'client' mit Namen, ohne Konten, die zu Mitarbeitern gehören
 * (gleiche E-Mail oder gleicher Login wie ein Admin/Partner/Agentur-Konto, z. B. Test-Profile).
 */
export async function mandantenFuerAuswahl(): Promise<User[]> {
  const supabase = await createClient();
  const [mandanten, mitarbeiter] = await Promise.all([
    supabase.from('user').select('*').eq('rolle', 'client'),
    supabase.from('user').select('email, user_id').in('rolle', ['admin', 'partner', 'agency']),
  ]);
  if (mandanten.error) throw new Error(mandanten.error.message);

  const mitarbeiterEmails = new Set(
    (mitarbeiter.data ?? []).map((m) => m.email?.trim().toLowerCase()).filter(Boolean) as string[]
  );
  const mitarbeiterLogins = new Set((mitarbeiter.data ?? []).map((m) => m.user_id).filter(Boolean));

  return (mandanten.data ?? []).filter((m) => {
    const hatNamen = !!(m.vorname?.trim() || m.nachname?.trim());
    const email = m.email?.trim().toLowerCase();
    const istMitarbeiter = (!!email && mitarbeiterEmails.has(email)) || (!!m.user_id && mitarbeiterLogins.has(m.user_id));
    return hatNamen && !istMitarbeiter;
  });
}

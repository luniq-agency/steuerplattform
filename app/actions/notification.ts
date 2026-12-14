'use server';

import { createClient } from '@/app/utils/supabase/server';
import { Benachrichtigung, User } from '../types/Database';
import { benachrichtigungMailen } from '../utils/benachrichtigungMail';

export async function putBenachrichtigung(data: Partial<Benachrichtigung>, recipient: User) {
  const supabase = await createClient();
  const eintrag = data as Partial<Benachrichtigung> & { message?: string; recipient?: number | string };

  let created = null;
  if (recipient.permission_notifications_push === true) {
    const { data: neu, error } = await supabase.from('benachrichtigung').insert(data).select().single();
    if (error) throw new Error(error.message);
    created = neu;
  }

  // E-Mail nach den Einstellungen des Empfängers. Die Daten (E-Mail, Einstellungen)
  // werden serverseitig geladen – dem übergebenen recipient-Objekt wird nicht vertraut.
  const empfaengerId = eintrag.user ?? eintrag.recipient ?? recipient.id;

  // Nur an Personen mailen, die der Aufrufer laut RLS überhaupt sehen darf
  // (eigene Mandanten, eigener Bearbeiter, Mitarbeiter) – verhindert Spam an beliebige Nutzer.
  const { data: sichtbar } = await supabase.from('user').select('id').eq('id', empfaengerId).maybeSingle();
  if (!sichtbar) return created;

  await benachrichtigungMailen(
    empfaengerId,
    eintrag.type,
    eintrag.title ?? 'Neue Benachrichtigung',
    eintrag.body ?? eintrag.message ?? ''
  );

  return created;
}

export async function notificationDelete(id: string) {
  const supabase = await createClient();

  const { data: deleted, error } = await supabase
    .from('benachrichtigung')
    .delete()
    .eq('id', id)
    .single();

  if (error) throw new Error(error.message);

  return deleted;
}

export async function notificationsLoadUser(id: number): Promise<Benachrichtigung[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('benachrichtigung')
    .select('*')
    .eq('user', id)
    .eq('gelesen', false);

  if (error) throw new Error(error.message);
  return data || [];
}

export async function notificationsMarkAllRead(id: string): Promise<Benachrichtigung[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('benachrichtigung')
    .update({ read: true })
    .eq('user', id)
    .eq('gelesen', false);

  if (error) throw new Error(error.message);
  return data || [];
}

export async function patchBenachrichtigung(data: Partial<Benachrichtigung>, id: string) {
  const supabase = await createClient();

  const { data: created, error } = await supabase
    .from('benachrichtigung')
    .update(data)
    .eq('id', id)
    .select();

  if (error) throw new Error(error.message);

  return created;
}

'use server';

import { createClient } from '@/app/utils/supabase/server';
import { adminPruefen } from '@/app/utils/stripe/helpers';
import { einladungMailen } from '@/app/utils/einladung/einladungMail';

/** Einladung an eine Agentur senden (Vorlage „agentur_einladung“) – nur Admins. */
export async function agenturEinladungSenden(agenturId: number): Promise<{ error?: string; gesendetAn?: string }> {
  const supabase = await createClient();
  if (!(await adminPruefen(supabase))) return { error: 'Keine Berechtigung.' };
  return einladungMailen(Number(agenturId), 'agentur_einladung');
}

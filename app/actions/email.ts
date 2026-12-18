'use server';

import { createClient } from '@/app/utils/supabase/server';
import { Email } from '../types/Database';

// Ausgehende E-Mails laufen ausschließlich über die Vorlagen der App:
// app/utils/emails/versand.ts (emailMitVorlage) – keine Resend-Vorlagen mehr.
// Die früheren Funktionen sendEmail/sendEmailWithAttachment/sendInvoiceEmail/sendAdminInviteEmail
// sind entfernt (sendEmail konnte ohne Anmeldeprüfung beliebige Mails verschicken).

/** Eingegangene E-Mails (Posteingang im Admin) */
export async function fetchEmails(): Promise<Email[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from('email').select('*');
  if (error) throw new Error(error.message);
  return data || [];
}

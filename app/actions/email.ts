'use server';

import { createClient } from '@/app/utils/supabase/server';
import { Resend } from 'resend';
import { TemplateInvite } from '../components/emails/TemplateInvite';
import { Email, Invoice, InvoiceItem, User } from '../types/Database';
import { generateInvoicePDF } from './pdf';
import { Rechnungsposten } from '../types/rechnung/Rechnungen';

// Erst beim Aufruf erzeugen – sonst scheitert der Build ohne RESEND_API_KEY (z. B. Preview)
let resendClient: Resend | null = null;
const resend = {
  get emails() {
    return (resendClient ??= new Resend(process.env.RESEND_API_KEY)).emails;
  },
};

export async function fetchEmails(): Promise<Email[]> {
  const supabase = await createClient();

  const { data, error } = await supabase.from('email').select('*');

  if (error) throw new Error(error.message);
  return data || [];
}

export async function sendEmail(templateId: string, to: string, props: any) {
  const { data, error } = await resend.emails.send({
    from: 'ADVACT <info@advact.de>',
    to,
    template: { id: templateId, variables: props },
  } as any);

  if (error) throw new Error(JSON.stringify(error));
  return data;
}

export async function sendEmailWithAttachment({
  to,
  subject,
  recipientName,
  invoiceNumber,
  pdfBuffer,
  pdfFilename,
}: {
  to: string;
  subject: string;
  recipientName: string;
  invoiceNumber: string;
  pdfBuffer: Buffer;
  pdfFilename: string;
}) {
  const { data, error } = await resend.emails.send({
    from: 'ADVACT <info@advact.de>',
    to,
    subject,
    template: {
      id: 'rechnung',
      variables: { name: recipientName, invoice: invoiceNumber },
    },
    attachments: [
      {
        filename: pdfFilename,
        content: pdfBuffer.toString('base64'),
      },
    ],
  } as any);

  if (error) throw new Error(JSON.stringify(error));
  return data;
}

export async function sendInvoiceEmail(
  invoice: Invoice,
  items: Rechnungsposten[],
  recipient: User,
  link: string
) {
  // PDF direkt hier generieren – kein Transfer zum Client
  const buffer = await generateInvoicePDF(invoice, items, recipient);

  const { data, error } = await resend.emails.send({
    from: 'ADVACT <info@advact.de>',
    to: recipient.email,
    subject: `Rechnung ${invoice.invoice_number}`,
    template: {
      id: 'rechnung',
      variables: {
        NAME: recipient.vorname,
        INVOICE: invoice.invoice_number,
        URL: link,
      },
    },
    attachments: [
      {
        filename: `Rechnung-${invoice.invoice_number}.pdf`,
        content: buffer.toString('base64'),
      },
    ],
  } as any);

  if (error) throw new Error(JSON.stringify(error));
  return data;
}

export async function sendAdminInviteEmail(name: string, to: string, url: string) {
  const { data, error } = await resend.emails.send({
    from: 'ADVACT <info@advact.de>',
    to,
    subject: 'Deine Einladung zu ADVACT',
    template: {
      id: 'agentur-einladung',
      variables: {
        NAME: name,
        URL: String(url),
      },
    },
  } as any);
  if (error) console.log('E-Mail-Fehler:', error);

  return data;
}

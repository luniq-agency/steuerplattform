import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { vorlageLaden } from '@/app/actions/emailVorlagen';
import EmailVorlageEditor from '@/app/components/admin/emails/EmailVorlageEditor';
import { vorlageDefinition } from '@/app/utils/emails/vorlagen';

export const metadata: Metadata = {
  title: 'E-Mail-Vorlage bearbeiten | ADVACT',
  description: '',
};

export default async function EmailVorlageSeite({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const definition = vorlageDefinition(id);
  if (!definition) notFound();

  const res = await vorlageLaden(id);
  if (res.error) notFound();

  return (
    <EmailVorlageEditor
      angepasst={!!res.angepasst}
      betreff={res.betreff ?? definition.betreff}
      definition={definition}
      inhalt={res.inhalt ?? definition.inhalt}
      key={`${id}-${res.inhalt?.length ?? 0}`}
      rahmen={res.rahmen ?? ''}
    />
  );
}

import { Metadata } from 'next';
import { clientsLoadAgency } from '@/app/actions/clients';
import { agencyLoad } from '@/app/actions/agency';
import Agentur from './Agentur';
import { notFound } from 'next/navigation';

export const metadata: Metadata = {
  title: 'Agentur | ADVACT',
  description: '',
};

export default async function AdminAgencyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const agency = await agencyLoad(id).catch(() => null);
  const clients = await clientsLoadAgency(id);

  if (!agency) notFound();

  return (
    <Agentur agency={agency} clients={clients} />
  );
}

import { Metadata } from 'next';
import { userLookup } from '@/app/actions/users';
import KundeDetailPage from './KundeDetailPage';
import { notFound } from 'next/navigation';

export const metadata: Metadata = {
  title: 'Mandant | ADVACT',
  description: '',
};

export default async function AdminClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await userLookup(Number(id));
  if (!user) notFound();
  const bearbeiter = user.bearbeiter ? await userLookup(user.bearbeiter) : null;

  return <KundeDetailPage bearbeiter={bearbeiter} user={user} />;
}

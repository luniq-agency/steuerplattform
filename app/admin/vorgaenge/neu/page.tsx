import { Metadata } from 'next';
import AdminVorgangNeu from './VorgangNeu';

export const metadata: Metadata = {
  title: 'Vorgang erstellen | ADVACT',
  description: '',
};

// ?mandant=<id> wählt den Mandanten vor (z. B. aus der Kundenakte)
export default async function Page({ searchParams }: { searchParams: Promise<{ mandant?: string }> }) {
  const { mandant } = await searchParams;
  const vorauswahl = Number(mandant) > 0 ? Number(mandant) : null;
  return <AdminVorgangNeu vorauswahl={vorauswahl} />;
}

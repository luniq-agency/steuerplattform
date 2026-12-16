import { clientsLoadAdmin } from '@/app/actions/clients';
import { invoicesLoadTeam } from '@/app/actions/invoice';
import { Metadata } from 'next';
import Einnahmen from './Einnahmen';

export const metadata: Metadata = {
  title: 'Einnahmen | ADVACT',
  description: '',
};

export default async function AdminInvoicesPage() {
  const clients = await clientsLoadAdmin();
  const invoices = await invoicesLoadTeam(7);

  return <Einnahmen clients={clients} invoices={invoices} />;
}

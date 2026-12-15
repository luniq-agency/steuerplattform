import { Metadata } from 'next';
import PageTicketErstellen from '../vorgaenge/neu/VorgangNeu';

export const metadata: Metadata = {
  title: 'Neuer Vorgang | ADVACT',
  description: '',
};

export default function Page() {
  return (
    <div className="content-wrapper" style={{ height: '100%', padding: 16 }}>
      <PageTicketErstellen />
    </div>
  );
}

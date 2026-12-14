import DividerBlock from '@/app/components/DividerBlock';
import EmailEinstellungen from '@/app/components/einstellungen/EmailEinstellungen';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Einstellungen | ADVACT',
  description: '',
};

export default function EinstellungenPage() {
  return (
    <div className="page-content">
      <h1>Einstellungen</h1>
      <DividerBlock height={2} />
      <EmailEinstellungen />
    </div>
  );
}

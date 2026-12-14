import DividerBlock from '@/app/components/DividerBlock';
import UserSettings from '@/app/components/UserSettings';
import EmailEinstellungen from '@/app/components/einstellungen/EmailEinstellungen';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Einstellungen | ADVACT',
  description: '',
};

export default function AdminSettingsPage() {
  return (
    <div className="page-content">
      <div className="row space-between">
        <h1>Einstellungen & Profil</h1>
      </div>
      <DividerBlock height={2} />
      <div className="container">
        <UserSettings />
      </div>
      <DividerBlock height={1} />
      <EmailEinstellungen />
    </div>
  );
}

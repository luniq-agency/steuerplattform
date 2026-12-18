import Link from 'next/link';
import AdminVerwaltung from '@/app/components/admin/AdminVerwaltung';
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
      <AdminVerwaltung />
      <DividerBlock height={1} />
      <EmailEinstellungen />
      <DividerBlock height={1} />
      {/* Alle E-Mails an Mandanten/Agenturen – Texte, Rahmen, Testmail */}
      <Link
        href="/admin/einstellungen/emails"
        style={{ background: 'var(--background-container)', border: '1px solid var(--border-color)', borderRadius: 20, color: 'inherit', display: 'block', padding: '1.25rem', textDecoration: 'none' }}
      >
        <strong>E-Mail-Vorlagen bearbeiten →</strong>
        <div className="text-meta">Texte, Betreffzeilen und den Rahmen (Logo, Fußzeile) aller E-Mails an Mandanten und Agenturen anpassen.</div>
      </Link>
    </div>
  );
}

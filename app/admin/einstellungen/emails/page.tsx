import { Metadata } from 'next';
import { vorlagenListe } from '@/app/actions/emailVorlagen';
import EmailVorlagenListe from '@/app/components/admin/emails/EmailVorlagenListe';
import DividerBlock from '@/app/components/DividerBlock';

export const metadata: Metadata = {
  title: 'E-Mail-Vorlagen | ADVACT',
  description: '',
};

export default async function EmailVorlagenSeite() {
  const res = await vorlagenListe();

  return (
    <div className="content-wrapper" style={{ padding: 16 }}>
      <h1>E-Mail-Vorlagen</h1>
      <span className="text-meta">
        Alle E-Mails, die ADVACT an Mandanten und Agenturen schickt. Änderungen gelten sofort für alle neuen E-Mails.
      </span>
      <DividerBlock height={1} />
      {res.error && (
        <p style={{ background: 'var(--warning-bg, #fff7e6)', borderRadius: 10, color: 'var(--warning-text, #7a4b00)', margin: '0 0 16px', padding: 12 }}>
          {res.error} Bis dahin werden die Standardtexte verschickt.
        </p>
      )}
      <EmailVorlagenListe vorlagen={res.vorlagen ?? []} />
    </div>
  );
}

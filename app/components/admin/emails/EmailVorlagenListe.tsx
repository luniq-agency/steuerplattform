import Link from 'next/link';
import { Mail } from 'lucide-react';
import type { VorlagenUebersicht } from '@/app/actions/emailVorlagen';
import { formatDateWithTime } from '@/app/utils/formats';

/** Übersicht aller E-Mail-Vorlagen (fest definiert – neue Mails entstehen im Code, nicht hier) */
export default function EmailVorlagenListe({ vorlagen }: { vorlagen: VorlagenUebersicht[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {vorlagen.map((v) => (
        <Link
          href={`/admin/einstellungen/emails/${v.schluessel}`}
          key={v.schluessel}
          style={{
            alignItems: 'center',
            background: 'var(--background-container)',
            border: '1px solid var(--border-color)',
            borderRadius: 14,
            color: 'inherit',
            display: 'flex',
            gap: 14,
            padding: '14px 16px',
            textDecoration: 'none',
          }}
        >
          <Mail size={18} style={{ flexShrink: 0 }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600 }}>{v.name}</div>
            <div className="text-meta">{v.beschreibung}</div>
          </div>
          <div className="text-meta" style={{ flexShrink: 0, textAlign: 'right' }}>
            <div>{v.empfaenger}</div>
            <div>{v.angepasst ? `angepasst${v.geaendertAm ? ` · ${formatDateWithTime(v.geaendertAm)}` : ''}` : 'Standardtext'}</div>
          </div>
        </Link>
      ))}
    </div>
  );
}

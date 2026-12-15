'use client';

import { useEffect, useMemo, useState } from 'react';
import { Dialog } from 'primereact/dialog';
import { Download, Eye, FileText } from 'lucide-react';
import { fetchDocumentsFromList } from '@/app/actions/documents';
import { dokumenteDownload } from '@/app/actions/documents/url';
import DocumentPreviewer from '@/app/components/documents/DocumentPreviewer';
import Button from '@/app/components/buttons/Button';
import { IconButton } from '@/app/components/buttons/IconButton';
import { dateienHerunterladen } from '@/app/utils/download';
import { formatDateWithTime } from '@/app/utils/formats';
import type { Dokument } from '@/app/types/docs';
import type { User } from '@/app/types/Database';
import type { Vorgang, Vorgangupdate } from '@/app/types/vorgang';

// ---------- Hilfen ----------

/** Alle Dokument-IDs eines Vorgangs: am Vorgang selbst + an Verlaufseinträgen (z. B. Upload über den Link) */
export function vorgangDokumentIds(vorgang: Pick<Vorgang, 'dokumente'> | null | undefined, updates: Vorgangupdate[]) {
  const ids = new Set<number>();
  (vorgang?.dokumente ?? []).forEach((id) => ids.add(Number(id)));
  updates.forEach((u) => (u.dokumente ?? []).forEach((id) => ids.add(Number(id))));
  return [...ids].filter((id) => Number.isFinite(id) && id > 0);
}

const name = (u?: User | null) => (u ? [u.vorname, u.nachname].filter(Boolean).join(' ') || u.email || 'Unbekannt' : 'Unbekannt');

// ---------- Vorschau-Dialog (gemeinsam für Liste und Verlauf) ----------

function Vorschau({ doc, onHide }: { doc: Dokument | null; onHide: () => void }) {
  return (
    <Dialog draggable={false} header={doc?.name} onHide={onHide} style={{ maxWidth: 1000, minHeight: 600, width: '95vw' }} visible={!!doc}>
      {doc && <DocumentPreviewer doc={doc} />}
    </Dialog>
  );
}

// ---------- Links im Verlauf ----------

interface LinksProps {
  ids?: (number | string)[] | null;
  dokumente: Dokument[];
}

/** Dokument-Links unter einem Verlaufseintrag: Klick öffnet die Vorschau */
export function VerlaufDokumentLinks({ ids, dokumente }: LinksProps) {
  const [offen, setOffen] = useState<Dokument | null>(null);
  const liste = (ids ?? [])
    .map((id) => dokumente.find((d) => Number(d.id) === Number(id)))
    .filter(Boolean) as Dokument[];
  if (!liste.length) return null;

  return (
    <>
      <Vorschau doc={offen} onHide={() => setOffen(null)} />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
        {liste.map((d) => (
          <button
            key={d.id}
            onClick={() => setOffen(d)}
            style={{
              alignItems: 'center',
              background: 'var(--background-container)',
              border: '1px solid var(--border-color)',
              borderRadius: 8,
              color: 'var(--primary)',
              cursor: 'pointer',
              display: 'inline-flex',
              fontSize: 12,
              gap: 4,
              maxWidth: '100%',
              padding: '4px 8px',
            }}
            title={`${d.name} öffnen`}
            type="button"
          >
            <FileText size={12} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.name}</span>
          </button>
        ))}
      </div>
    </>
  );
}

// ---------- Hook: Dokumente eines Vorgangs laden ----------

export function useVorgangDokumente(vorgang: Pick<Vorgang, 'dokumente'> | null | undefined, updates: Vorgangupdate[]) {
  const ids = useMemo(() => vorgangDokumentIds(vorgang, updates), [vorgang, updates]);
  const schluessel = ids.join(',');
  const [dokumente, setDokumente] = useState<Dokument[]>([]);

  useEffect(() => {
    let aktiv = true;
    const liste = schluessel ? schluessel.split(',').map(Number) : [];
    (liste.length ? fetchDocumentsFromList(liste) : Promise.resolve([] as Dokument[]))
      .then((res) => aktiv && setDokumente(res))
      .catch((err) => console.error('Vorgangsdokumente konnten nicht geladen werden:', err));
    return () => {
      aktiv = false;
    };
  }, [schluessel]);

  return dokumente;
}

// ---------- Reiter „Dokumente“ ----------

interface Props {
  dokumente: Dokument[];
  updates: Vorgangupdate[];
  users: User[];
}

/** Liste aller Dokumente eines Vorgangs mit Herkunft (wer/wann), Vorschau und Download */
export default function VorgangDokumente({ dokumente, updates, users }: Props) {
  const [offen, setOffen] = useState<Dokument | null>(null);
  const [laedt, setLaedt] = useState(false);
  const [fehler, setFehler] = useState('');

  // Herkunft: erster Verlaufseintrag, der das Dokument enthält
  const herkunft = useMemo(() => {
    const m = new Map<number, Vorgangupdate>();
    [...updates]
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      .forEach((u) => (u.dokumente ?? []).forEach((id) => !m.has(Number(id)) && m.set(Number(id), u)));
    return m;
  }, [updates]);

  const sortiert = [...dokumente].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const herunterladen = async (liste: Dokument[]) => {
    setFehler('');
    setLaedt(true);
    try {
      const res = await dokumenteDownload(liste.map((d) => Number(d.id)));
      if (res.error || !res.dateien) throw new Error(res.error ?? 'Download fehlgeschlagen.');
      await dateienHerunterladen(res.dateien, 'Vorgang-Dokumente.zip');
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Download fehlgeschlagen.');
    } finally {
      setLaedt(false);
    }
  };

  if (!sortiert.length) {
    return <span className="text-meta">Zu diesem Vorgang wurden noch keine Dokumente hochgeladen.</span>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Vorschau doc={offen} onHide={() => setOffen(null)} />
      <div style={{ alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' }}>
        <span className="text-meta">{sortiert.length} {sortiert.length === 1 ? 'Dokument' : 'Dokumente'}</span>
        <Button
          disabled={laedt}
          icon={Download}
          label={laedt ? 'Wird vorbereitet …' : sortiert.length === 1 ? 'Herunterladen' : 'Alle herunterladen (ZIP)'}
          mode="tertiary"
          onClick={() => herunterladen(sortiert)}
          size="small"
        />
      </div>
      {fehler && <small style={{ color: 'var(--danger-text, #b42318)' }}>{fehler}</small>}
      {sortiert.map((d) => {
        const u = herkunft.get(Number(d.id));
        const von = u ? users.find((x) => Number(x.id) === Number(u.created_by)) : null;
        return (
          <div
            key={d.id}
            style={{
              alignItems: 'center',
              border: '1px solid var(--border-color)',
              borderRadius: 12,
              display: 'flex',
              gap: 12,
              padding: '10px 12px',
            }}
          >
            <FileText size={18} style={{ flexShrink: 0 }} />
            <button
              onClick={() => setOffen(d)}
              style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', flex: 1, minWidth: 0, padding: 0, textAlign: 'left' }}
              type="button"
            >
              <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.name}</div>
              <div className="text-meta">
                {u ? `Hochgeladen von ${name(von)} · ` : ''}
                {formatDateWithTime(u?.created_at ?? d.created_at)}
              </div>
            </button>
            <IconButton icon={Eye} onClick={() => setOffen(d)} />
            <IconButton icon={Download} onClick={() => herunterladen([d])} />
          </div>
        );
      })}
    </div>
  );
}

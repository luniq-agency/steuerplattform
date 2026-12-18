'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';
import { Toast } from 'primereact/toast';
import { confirmDialog, ConfirmDialog } from 'primereact/confirmdialog';
import { Skeleton } from 'primereact/skeleton';
import { Mail, Plus, Trash2 } from 'lucide-react';
import Button from '@/app/components/buttons/Button';
import { IconButton } from '@/app/components/buttons/IconButton';
import DashboardContainer from '@/app/components/layout/DashboardContainer';
import StatusTag from '@/app/components/status/StatusTag';
import {
  adminEinladen,
  adminEinladungSenden,
  adminEinladungZurueckziehen,
  adminsUebersicht,
  type AdminEintrag,
} from '@/app/actions/adminEinladung';
import { formatDate } from '@/app/utils/formats';
import { emailFehler } from '@/app/utils/validierung';

/** Administratoren verwalten: Liste, einladen, Einladung erneut senden / zurückziehen */
export default function AdminVerwaltung() {
  const toast = useRef<Toast | null>(null);

  const [admins, setAdmins] = useState<AdminEintrag[] | null>(null);
  const [fehler, setFehler] = useState('');
  const [dialog, setDialog] = useState(false);
  const [laeuft, setLaeuft] = useState<number | 'neu' | null>(null);

  const [vorname, setVorname] = useState('');
  const [nachname, setNachname] = useState('');
  const [email, setEmail] = useState('');

  const laden = useCallback(async () => {
    const res = await adminsUebersicht();
    if (res.error) setFehler(res.error);
    setAdmins(res.admins ?? []);
  }, []);

  // Erstes Laden (Ergebnis kommt asynchron, daher kein synchrones setState im Effekt)
  useEffect(() => {
    let aktiv = true;
    adminsUebersicht().then((res) => {
      if (!aktiv) return;
      if (res.error) setFehler(res.error);
      setAdmins(res.admins ?? []);
    });
    return () => {
      aktiv = false;
    };
  }, []);

  const meldung = (ok: boolean, summary: string, detail?: string) =>
    toast.current?.show({ severity: ok ? 'success' : 'error', summary, detail, life: ok ? 4000 : 8000 });

  const mailProblem = email.trim() ? emailFehler(email) : null;
  const gueltig = !!vorname.trim() && !!nachname.trim() && !!email.trim() && !mailProblem;

  const einladen = async () => {
    setLaeuft('neu');
    const res = await adminEinladen({ vorname, nachname, email });
    setLaeuft(null);
    if (res.error) return meldung(false, 'Nicht eingeladen', res.error);
    meldung(true, 'Einladung gesendet', `an ${res.gesendetAn}`);
    setDialog(false);
    setVorname('');
    setNachname('');
    setEmail('');
    laden();
  };

  const erneutSenden = async (a: AdminEintrag) => {
    setLaeuft(a.id);
    const res = await adminEinladungSenden(a.id);
    setLaeuft(null);
    if (res.error) return meldung(false, 'Nicht gesendet', res.error);
    meldung(true, 'Einladung erneut gesendet', `an ${res.gesendetAn}`);
  };

  const zurueckziehen = (a: AdminEintrag) =>
    confirmDialog({
      header: 'Einladung zurückziehen?',
      message: `Die Einladung an ${a.email} wird gelöscht. Der Link funktioniert danach nicht mehr.`,
      acceptLabel: 'Zurückziehen',
      rejectLabel: 'Abbrechen',
      accept: async () => {
        const res = await adminEinladungZurueckziehen(a.id);
        if (res.error) return meldung(false, 'Nicht zurückgezogen', res.error);
        meldung(true, 'Einladung zurückgezogen');
        laden();
      },
    });

  return (
    <DashboardContainer
      button={<Button icon={Plus} label="Admin einladen" mode="secondary" onClick={() => setDialog(true)} size="small" />}
      header="Administratoren"
    >
      <Toast ref={toast} />
      <ConfirmDialog />
      <Dialog draggable={false} header="Administrator einladen" onHide={() => setDialog(false)} style={{ maxWidth: 440, width: '95vw' }} visible={dialog}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <span className="text-meta">
            Die Person bekommt eine E-Mail mit einem Link, über den sie ihr Passwort festlegt. Admins haben Zugriff auf alle Mandanten,
            Agenturen, Vorgänge und Rechnungen.
          </span>
          <label>Vorname</label>
          <InputText onChange={(e) => setVorname(e.target.value)} value={vorname} />
          <label>Nachname</label>
          <InputText onChange={(e) => setNachname(e.target.value)} value={nachname} />
          <label>E-Mail-Adresse</label>
          <InputText invalid={!!mailProblem} onChange={(e) => setEmail(e.target.value)} type="email" value={email} />
          {mailProblem && <small style={{ color: 'var(--danger-text, #b42318)' }}>{mailProblem}</small>}
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 8 }}>
            <Button disabled={laeuft === 'neu'} label="Abbrechen" mode="tertiary" onClick={() => setDialog(false)} />
            <Button disabled={!gueltig || laeuft === 'neu'} label={laeuft === 'neu' ? 'Wird eingeladen …' : 'Einladung senden'} mode="primary" onClick={einladen} />
          </div>
        </div>
      </Dialog>

      {fehler && <p style={{ color: 'var(--danger-text, #b42318)', margin: 0 }}>{fehler}</p>}
      {!admins ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Skeleton height="48px" />
          <Skeleton height="48px" />
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {admins.map((a) => (
            <div
              key={a.id}
              style={{ alignItems: 'center', border: '1px solid var(--border-color)', borderRadius: 12, display: 'flex', flexWrap: 'wrap', gap: 12, padding: '10px 12px' }}
            >
              <div style={{ flex: 1, minWidth: 180 }}>
                <div style={{ fontWeight: 600 }}>
                  {[a.vorname, a.nachname].filter(Boolean).join(' ') || 'Ohne Namen'}
                  {a.ich ? ' (du)' : ''}
                </div>
                <div className="text-meta">
                  {a.email ?? '–'}
                  {!a.aktiv && a.eingeladenAm ? ` · eingeladen am ${formatDate(a.eingeladenAm)}` : ''}
                </div>
              </div>
              <StatusTag
                bg={a.aktiv ? 'var(--success-bg)' : 'var(--warning-bg)'}
                color={a.aktiv ? 'var(--success-text)' : 'var(--warning-text)'}
                label={a.aktiv ? 'Aktiv' : 'Eingeladen'}
              />
              {!a.aktiv && (
                <div style={{ display: 'flex', gap: 4 }}>
                  <IconButton disabled={laeuft === a.id} icon={Mail} onClick={() => erneutSenden(a)} />
                  <IconButton icon={Trash2} onClick={() => zurueckziehen(a)} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </DashboardContainer>
  );
}

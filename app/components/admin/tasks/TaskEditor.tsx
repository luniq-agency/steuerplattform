'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Timeline } from 'primereact/timeline';
import { Dropdown } from 'primereact/dropdown';
import { InputTextarea } from 'primereact/inputtextarea';
import { Toast } from 'primereact/toast';
import { useRef } from 'react';
import { User } from '@/app/types/Database';
import { Vorgang, Vorgangupdate } from '@/app/types/vorgang';
import { usersLoadAll } from '@/app/actions/users';
import { fetchVorgangUpdates, patchVorgang, putVorgangUpdate, vorgangOeffnen } from '@/app/actions/vorgang/vorgang';
import { putBenachrichtigung } from '@/app/actions/notification';
import { useAuth } from '@/app/context/AuthContext';
import { formatDate, formatDateWithTime, toDateString } from '@/app/utils/formats';
import { UserAvatar } from '../../UserAvatar';
import DividerBlock from '../../DividerBlock';
import { DatePicker } from '../../forms/FormElements';
import { PrimaryButton, SecondaryButton } from '../../buttons/Buttons';
import DashboardContainer from '../../layout/DashboardContainer';
import Column from '../../layout/Column';
import Row from '../../layout/Row';
import UserDisplay from '../../users/UserDisplay';
import DetailField from '../../forms/DetailField';
import Button from '../../buttons/Button';
import { Dokument } from '@/app/types/docs';
import { Dialog } from 'primereact/dialog';
import DocumentPreviewer from '../../documents/DocumentPreviewer';
import Grid from '../../layout/Grid';
import VorgangDokumente, { useVorgangDokumente, VerlaufDokumentLinks } from '@/app/components/vorgang/VorgangDokumente';
import { Skeleton } from 'primereact/skeleton';

// Status-Werte müssen zu ticket_status in Constants passen
const STATUS_GESCHLOSSEN = 'geschlossen';
const STATUS_WIEDERVORLAGE = 'wiedervorlage';

const updateOptions = [
  { label: 'Vorgang abschließen', value: 'close' },
  { label: 'Auf Wiedervorlage', value: 'hold' },
  { label: 'Update schreiben', value: 'update' },
];

interface Props {
  task: Vorgang;
  /** Vom Server vorgeladen → Seite erscheint sofort vollständig (kein „–“, das später aufspringt) */
  initialUpdates?: Vorgangupdate[];
  initialUsers?: User[];
}

export default function TaskEditor({ initialUpdates, initialUsers, task }: Props) {
  const router = useRouter();
  const { userProfile } = useAuth();
  const toast = useRef<Toast | null>(null);

  // DATA
  const [updates, setUpdates] = useState<Vorgangupdate[]>(initialUpdates ?? []);
  const [users, setUsers] = useState<User[]>(initialUsers ?? []);
  const [geladen, setGeladen] = useState(!!(initialUpdates && initialUsers));

  // SELECTIONS
  const [selectedDoc, setSelectedDoc] = useState<Dokument | null>(null);

  // STATES
  const [submitting, setSubmitting] = useState(false);
  const [visible, setVisible] = useState(false);

  // INPUTS
  const [date, setDate] = useState<Date | undefined>(undefined);
  const [updateTarget, setUpdateTarget] = useState<User | null>(null);
  const [updateText, setUpdateText] = useState('');
  const [updateType, setUpdateType] = useState('');

  // Alle Dokumente des Vorgangs (am Vorgang + an Verlaufseinträgen)
  const vorgangDokumente = useVorgangDokumente(task, updates);

  // INIT
  // Verlauf und Personen laden (überspringen, wenn der Server sie schon mitgegeben hat)
  const dokumentIds = (task?.dokumente ?? []).join(',');
  const taskId = task?.id;
  const vorgeladen = !!(initialUpdates && initialUsers);
  useEffect(() => {
    if (!taskId || vorgeladen) return;
    const load = async () => {
      const [updateRes, userRes] = await Promise.all([fetchVorgangUpdates(taskId), usersLoadAll()]);
      setUpdates(updateRes);
      setUsers(userRes);
      setGeladen(true);
    };
    load();
  }, [taskId, dokumentIds, vorgeladen]);

  useEffect(() => {
    if (!task?.id || !userProfile?.id) return;
    if (task.status != 'neu') return;
    const setOpened = async () => {
      try {
        // nur beim ersten Öffnen (atomar) – sonst entstand bei jedem Öffnen ein Eintrag
        if (await vorgangOeffnen(task.id)) setUpdates(await fetchVorgangUpdates(task.id));
      } catch (err) {
        console.error('Vorgang konnte nicht geöffnet werden:', err);
      }
    }
    setOpened()
  }, [task?.id, task?.status, userProfile?.id])

  // HELPERS
  const findUser = (id: User['id'] | null | undefined) => users.find((u) => u.id === id) ?? null;

  const assignee = findUser(task.bearbeiter);
  const client = findUser(task.user);
  const creator = findUser(task.created_by);
  const geschlossen = task.status === STATUS_GESCHLOSSEN;

  // TEMPLATES
  const customMarker = (item: Vorgangupdate) => (
    <UserAvatar fontSize={16} height={32} user={findUser(item.created_by) || undefined} width={32} />
  );

  const customContent = (item: Vorgangupdate) => {
    const autor = findUser(item.created_by);
    return (
      <Column gap={0}>
        <Row justifyContent="space-between">
          <span style={{ fontSize: 14, fontWeight: 700 }}>
            {autor ? `${autor.vorname} ${autor.nachname}` : 'Unbekannt'}
          </span>
          <span className="text-s" style={{ whiteSpace: 'nowrap' }}>
            {formatDateWithTime(item.created_at)}
          </span>
        </Row>
        <span className="text-s" style={{ whiteSpace: 'pre-line' }}>{item.body}</span>
        <VerlaufDokumentLinks dokumente={vorgangDokumente} ids={item.dokumente} />
      </Column>
    );
  };

  // ACTIONS
  const resetForm = () => {
    setDate(undefined);
    setUpdateTarget(null);
    setUpdateText('');
    setUpdateType('');
  };

  const createUpdate = async () => {
    if (!updateType || !userProfile) return;
    setSubmitting(true);

    let body = updateText;
    let vorgangAenderung: Partial<Vorgang> = {};

    switch (updateType) {
      case 'close':
        body = 'Vorgang wurde abgeschlossen.';
        vorgangAenderung = { status: STATUS_GESCHLOSSEN };
        break;
      case 'transfer':
        if (!updateTarget) return setSubmitting(false);
        body = `Der Vorgang wurde an ${updateTarget.vorname} ${updateTarget.nachname} übertragen.`;
        vorgangAenderung = { bearbeiter: updateTarget.id };
        break;
      case 'hold':
        if (!date) return setSubmitting(false);
        body = `Vorgang auf Wiedervorlage zum ${formatDate(date)} gesetzt.`;
        vorgangAenderung = { status: STATUS_WIEDERVORLAGE, due_date: toDateString(date) };
        break;
    }

    try {
      await putVorgangUpdate({ body, created_by: userProfile.id, vorgang: task.id });
      // eigener Eintrag wurde oben geschrieben – keinen zweiten erzeugen
      await patchVorgang({ ...vorgangAenderung, last_updated: new Date() }, task.id, { verlauf: false });

      // Neuen Bearbeiter informieren
      if (updateType === 'transfer' && updateTarget) {
        await putBenachrichtigung(
          {
            body: `${userProfile.vorname} ${userProfile.nachname} hat dir den Vorgang „${task.titel}“ übertragen.`,
            gelesen: false,
            user: updateTarget.id,
            ref: String(task.id),
            title: 'Vorgang übertragen',
            type: 'vorgang',
          },
          updateTarget
        );
      }

      setUpdates(await fetchVorgangUpdates(task.id));
      router.refresh();
      resetForm();
    } catch (err) {
      console.error(err);
      toast.current?.show({
        severity: 'error',
        summary: 'Speichern fehlgeschlagen',
        detail: 'Das Update konnte nicht gespeichert werden.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  // ACTIONS
  const selectDoc = (d: Dokument) => {
    setSelectedDoc(d);
    setVisible(true);
  }

  // CHECKS
  const unvollstaendig =
    (updateType === 'hold' && !date) ||
    (updateType === 'update' && !updateText.trim()) ||
    (updateType === 'transfer' && !updateTarget);

  return (
    <Row className="mobile-column">
      <Toast ref={toast} />
      <Dialog draggable={false} onHide={() => setVisible(false)} style={{ minHeight: 600, maxWidth: 1000 }} visible={visible}>
        {selectedDoc && <DocumentPreviewer doc={selectedDoc} />}
      </Dialog>
      <Row className="mobile-column" gap={16}>
        <DashboardContainer header={task.titel ?? ''}>
          <DetailField label="Beschreibung" value={task.beschreibung || '–'} />
          <DividerBlock height={1} />
          <Grid columns={2} gap={16}>
            <DetailField label="Erstellt am" value={formatDate(task.created_at)} />
            <DetailField label="Fällig bis" value={task.due_date ? formatDate(task.due_date) : '–'} />
          </Grid>
          <DividerBlock height={1} />
          <label>Dokumente</label>
          <DividerBlock height={0.5} />
          {/* alle Dokumente: am Vorgang + im Verlauf hochgeladene (z. B. über den Upload-Link) */}
          <VorgangDokumente dokumente={vorgangDokumente} updates={updates} users={users} />
          <DividerBlock height={1} />
          {geladen ? (
            <>
              <UserDisplay label="Erstellt von" user={creator} />
              <DividerBlock height={1} />
              <UserDisplay label="Bearbeiter" user={assignee} />
              <DividerBlock height={1} />
              <UserDisplay label="Verknüpfter Mandant" user={client} />
            </>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Skeleton height="44px" />
              <Skeleton height="44px" />
              <Skeleton height="44px" />
            </div>
          )}
          <DividerBlock height={1} />

          {geschlossen ? (
            <div className="column gap-s">
              <label>Update</label>
              <span>Der Vorgang wurde abgeschlossen.</span>
            </div>
          ) : (
            <div className="column gap-s">
              <label>Update</label>
              <Dropdown
                onChange={(e) => setUpdateType(e.value)}
                optionLabel="label"
                optionValue="value"
                options={updateOptions}
                value={updateType}
              />
              <DividerBlock height={0.25} />
              {updateType === 'update' && (
                <InputTextarea onChange={(e) => setUpdateText(e.target.value)} rows={5} value={updateText} />
              )}
              {updateType === 'hold' && (
                <DatePicker label="Erinnerung am" minDate={new Date()} onDateChange={setDate} dateValue={date} />
              )}
              <DividerBlock height={0.5} />
              <Button
                disabled={!updateType || submitting || unvollstaendig}
                label={submitting ? 'Wird gespeichert …' : 'Speichern'}
                mode="secondary"
                onClick={createUpdate}
                size='medium'
              />
            </div>
          )}
        </DashboardContainer>
        <DashboardContainer header="Verlauf">
          {geladen ? (
            <Timeline align="left" content={customContent} marker={customMarker} value={updates} />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Skeleton height="56px" />
              <Skeleton height="56px" />
              <Skeleton height="56px" />
            </div>
          )}
        </DashboardContainer>
      </Row>
    </Row>
  );
}
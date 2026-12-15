'use client';

import { adminsLoadAll } from '@/app/actions/admin';
import { putBenachrichtigung } from '@/app/actions/notification';
import { uploadLinkSenden } from '@/app/actions/uploadLink';
import { usersLoadAll } from '@/app/actions/users';
import { fetchVorgaengeAll, fetchVorgangAufgaben, fetchVorgangById, fetchVorgangUpdates, patchVorgang, patchVorgangAufgabe, putVorgang, putVorgangAufgabe, putVorgangUpdate, vorgangOeffnen } from '@/app/actions/vorgang/vorgang';
import Button from '@/app/components/buttons/Button';
import { ContextButton } from '@/app/components/buttons/Buttons';
import { IconButton } from '@/app/components/buttons/IconButton';
import DividerBlock from '@/app/components/DividerBlock';
import DetailField from '@/app/components/forms/DetailField';
import { TextAreaLabel, TextInputLabel } from '@/app/components/forms/FormElements';
import CheckBox from '@/app/components/inputs/checkbox/CheckBox';
import { SelectLabel } from '@/app/components/inputs/select/SelectLabel';
import { UserSelectLabel } from '@/app/components/inputs/select/UserSelectLabel';
import Column from '@/app/components/layout/Column';
import DashboardContainer from '@/app/components/layout/DashboardContainer';
import Grid from '@/app/components/layout/Grid';
import Row from '@/app/components/layout/Row';
import StatusTag from '@/app/components/status/StatusTag';
import DividerLine from '@/app/components/ui/DividerLine';
import { UserAvatar } from '@/app/components/UserAvatar';
import VorgangList from '@/app/components/vorgang/VorgangList';
import { ticket_options } from '@/app/constants/Constants';
import { vorgang_status } from '@/app/constants/status/vorgaenge';
import { useAuth } from '@/app/context/AuthContext';
import { User } from '@/app/types/Database';
import { Vorgang, Vorgangaufgabe, Vorgangupdate } from '@/app/types/vorgang';
import { formatDate, formatDateWithTime } from '@/app/utils/formats';
import { findFamilyStatus, findJobStatus, findUser } from '@/app/utils/users';
import { CheckCheck, EllipsisVertical, FilePlus, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Dialog } from 'primereact/dialog';
import { OverlayPanel } from 'primereact/overlaypanel';
import { TabPanel, TabView } from 'primereact/tabview';
import { Timeline } from 'primereact/timeline';
import { Toast } from 'primereact/toast';
import { useEffect, useRef, useState } from 'react';
import VorgangDokumente, { useVorgangDokumente, VerlaufDokumentLinks } from '@/app/components/vorgang/VorgangDokumente';

const arten = [
  {
    label: 'Aufgabe',
    value: 'aufgabe'
  },
  {
    label: 'Dokument hochladen',
    value: 'dokument'
  },
  {
    label: 'Rückfrage',
    value: 'rueckfrage'
  }
]

const zustaendigkeit = [
  {
    label: 'ADVACT',
    value: 'advact'
  },
  {
    label: 'Mandant',
    value: 'mandant'
  },
  {
    label: 'Steuerberater',
    value: 'steuerberater'
  }
]

export default function Vorgänge() {
  const { userProfile } = useAuth();
  const router = useRouter();

  const op = useRef<OverlayPanel | null>(null);
  const toast = useRef<Toast | null>(null);

  // DATA
  const [admins, setAdmins] = useState<User[]>([]);
  const [aufgaben, setAufgaben] = useState<Vorgangaufgabe[]>([]);
  const [kategorie, setKategorie] = useState('steuern');
  const [tasks, setTasks] = useState<Vorgang[]>([]);
  const [updates, setUpdates] = useState<Vorgangupdate[]>([]);
  const [users, setUsers] = useState<User[]>([]);

  // INPUTS
  const [art, setArt] = useState('aufgabe');
  const [beschreibung, setBeschreibung] = useState('');
  const [message, setMessage] = useState('');
  const [name, setName] = useState('');
  const [nachricht, setNachricht] = useState('');
  const [titel, setTitel] = useState('');
  const [zustaendig, setZustaendig] = useState('advact');

  // SELECTIONS
  const [selectedClient, setSelectedClient] = useState<User | null>(null); // Mandant des geöffneten Vorgangs
  const [neuerMandant, setNeuerMandant] = useState<User | null>(null);     // Auswahl im Dialog „Neuer Vorgang“
  const [linkSenden, setLinkSenden] = useState(true);                      // Aufgabe „Dokument hochladen“
  const [selectedVorgang, setSelectedVorgang] = useState<Vorgang | null>(null);

  // STATES
  const [creating, setCreating] = useState(false);
  const [creatingVorgang, setCreatingVorgang] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingAufgabe, setSavingAufgabe] = useState(false);
  const [savingVorgang, setSavingVorgang] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!userProfile) return;
    const fetchData = async () => {
      const [adminRes, taskRes, userRes] = await Promise.all([
        adminsLoadAll(),
        fetchVorgaengeAll(),
        usersLoadAll(),
      ]);
      setAdmins(adminRes);
      setTasks(taskRes);
      setUsers(userRes);
      setLoading(false);
    };
    fetchData();
  }, [userProfile]);

  // Alle Dokumente des Vorgangs (am Vorgang + an Verlaufseinträgen)
  const vorgangDokumente = useVorgangDokumente(selectedVorgang, updates);

  // TEMPLATES
  const customContent = (item: Vorgangupdate) => {
    const autor = findUser(item.created_by, users);
    return (
      <Column gap={0}>
        <Row alignItems="center" justifyContent="space-between">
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

  const customMarker = (item: Vorgangupdate) => (
    <UserAvatar fontSize={16} height={32} user={findUser(item.created_by, users) || undefined} width={32} />
  );

  // ACTIONS
  const createAufgabe = async () => {
    if (!selectedVorgang) return;
    // Pflichtfelder mit Meldung prüfen (statt still zu sperren)
    const fehlt = [
      !name.trim() && 'Bezeichnung fehlt.',
      art === 'rueckfrage' && !message.trim() && 'Bei einer Rückfrage ist die Nachricht an den Mandanten Pflicht.',
    ].filter(Boolean) as string[];
    if (fehlt.length) {
      toast.current?.show({ severity: 'warn', summary: 'Bitte Angaben ergänzen', detail: fehlt.join(' '), life: 6000 });
      return;
    }
    setSavingAufgabe(true);
    try {
      await putVorgangAufgabe({ erledigt: false, name, vorgang: selectedVorgang.id });
      if (zustaendig == 'mandant') await patchVorgang({ bearbeiter: selectedVorgang.user }, selectedVorgang.id);
      if (zustaendig == 'steuerberater') await patchVorgang({ bearbeiter: 11 }, selectedVorgang.id);
      if (art == 'rueckfrage' && uploadEmpfaenger && userProfile) {
        await putVorgangUpdate({
          body: `Rückfrage an ${uploadEmpfaenger.vorname ?? 'den Mandanten'}: ${message.trim()}`,
          created_by: userProfile.id,
          vorgang: selectedVorgang.id,
        });
        await putBenachrichtigung(
          {
            body: message.trim(),
            gelesen: false,
            user: uploadEmpfaenger.id,
            ref: String(selectedVorgang.id),
            title: `Rückfrage zu „${selectedVorgang.titel ?? 'deinem Vorgang'}“`,
            type: 'vorgang',
          },
          uploadEmpfaenger
        );
      }
      if (art == 'dokument' && linkSenden && uploadEmpfaenger?.email) {
        const link = await uploadLinkSenden(Number(selectedVorgang.user ?? selectedVorgang.created_by), selectedVorgang.id, message);
        if (link.error) toast.current?.show({ severity: 'warn', summary: 'Upload-Link nicht gesendet', detail: link.error });
        else toast.current?.show({ severity: 'success', summary: 'Upload-Link gesendet', detail: `an ${link.gesendetAn}` });
      }
      const [aufgabenRes, res, updateRes] = await Promise.all([
        fetchVorgangAufgaben(selectedVorgang.id),
        fetchVorgangById(selectedVorgang.id),
        fetchVorgangUpdates(selectedVorgang.id),
      ]);
      setSelectedVorgang(res);
      setAufgaben(aufgabenRes);
      setUpdates(updateRes);
      setCreating(false);
      setName('');
      setMessage('');
      setArt('aufgabe');
      setLinkSenden(true);
    } catch (err) {
      console.error('Aufgabe konnte nicht erstellt werden:', err);
      toast.current?.show({
        severity: 'error',
        summary: 'Aufgabe nicht erstellt',
        detail: err instanceof Error ? err.message : 'Unbekannter Fehler',
      });
    } finally {
      setSavingAufgabe(false);
    }
  }

  const createVorgang = async () => {
    setSavingVorgang(true);
    try {
      const payload = {
        bearbeiter: userProfile?.id,
        beschreibung,
        created_by: userProfile?.id,
        kategorie,
        status: 'in_bearbeitung',
        titel,
        user: neuerMandant?.id,
      };
      const vor = await putVorgang(payload);
      await putVorgangUpdate({
        body: `${userProfile?.vorname} ${userProfile?.nachname} hat den Vorgang erstellt.`,
        created_by: userProfile?.id,
        vorgang: vor.id,
      });
      const [res, updateRes] = await Promise.all([fetchVorgaengeAll(), fetchVorgangUpdates(vor.id)]);
      setTasks(res);
      setUpdates(updateRes);
      setCreatingVorgang(false);
      setBeschreibung('');
      setKategorie('steuern');
      setNeuerMandant(null);
      setTitel('');
      toast.current?.show({ severity: 'success', summary: 'Vorgang erstellt' });
    } catch (err) {
      console.error('Vorgang konnte nicht erstellt werden:', err);
      toast.current?.show({
        severity: 'error',
        summary: 'Vorgang nicht erstellt',
        detail: err instanceof Error ? err.message : 'Unbekannter Fehler',
      });
    } finally {
      setSavingVorgang(false);
    }
  }

  const toggleAufgabe = async (a: Vorgangaufgabe, erledigt: boolean) => {
    // 1. Sofort in der Oberfläche
    setAufgaben((prev) => prev.map((x) => (x.id === a.id ? { ...x, erledigt } : x)));

    // 2. Im Hintergrund speichern, bei Fehler zurücksetzen
    try {
      await patchVorgangAufgabe({ erledigt }, a.id);
      setUpdates(await fetchVorgangUpdates(a.vorgang));
    } catch (err) {
      console.error('Aufgabe konnte nicht gespeichert werden:', err);
      setAufgaben((prev) => prev.map((x) => (x.id === a.id ? { ...x, erledigt: !erledigt } : x)));
    }
  };

  // DOKUMENTE ANFORDERN (gleicher Ablauf wie bei Agenturen)
  const dialogOeffnen = () => {
    op.current?.hide();
    setRequesting(true);
  };

  const dialogSchliessen = () => {
    if (sending) return;
    setRequesting(false);
    setNachricht('');
  };

  const requestDocs = async () => {
    if (!selectedVorgang) return;
    // Verknüpfter Mandant, sonst der Ersteller
    const mandantId = Number(selectedVorgang.user ?? selectedVorgang.created_by);
    setSending(true);
    const res = await uploadLinkSenden(mandantId, Number(selectedVorgang.id), nachricht);
    setSending(false);

    if (res.error) {
      toast.current?.show({ severity: 'error', summary: 'Nicht gesendet', detail: res.error });
      return;
    }

    toast.current?.show({ severity: 'success', summary: 'Upload-Link gesendet', detail: `an ${res.gesendetAn}` });
    setRequesting(false);
    setNachricht('');
    // Verlaufseintrag direkt anzeigen
    setUpdates(await fetchVorgangUpdates(selectedVorgang.id));
  };

  const markVorgangComplete = async () => {
    if (!selectedVorgang) return;
    try {
      await patchVorgang({ status: 'geschlossen' }, selectedVorgang.id); // Verlauf: „hat den Vorgang abgeschlossen“
      const [res, resVorgang, updateRes] = await Promise.all([
        fetchVorgangById(selectedVorgang.id),
        fetchVorgaengeAll(),
        fetchVorgangUpdates(selectedVorgang.id),
      ]);
      setSelectedVorgang(res);
      setTasks(resVorgang);
      setUpdates(updateRes);
    } catch (err) {
      toast.current?.show({
        severity: 'error',
        summary: 'Nicht gespeichert',
        detail: err instanceof Error ? err.message : 'Unbekannter Fehler',
      });
    }
  }

  const selectVorgang = async (v: Vorgang) => {
    setLoaded(false);
    setSelectedVorgang(v);
    setSelectedClient(findUser(v.user, users));
    const res = await fetchVorgangUpdates(v.id);
    const aufgabenRes = await fetchVorgangAufgaben(v.id);
    setAufgaben(aufgabenRes);
    setUpdates(res);
    setLoaded(true);
  }

  // FILTERS
  const clients = users.filter((u) => u.rolle == 'client');
  const createdBy = users.find((u) => u.id == selectedVorgang?.created_by);
  const creator = createdBy ? `${createdBy.nachname}, ${createdBy.vorname}` : '';
  const status = vorgang_status.find((v) => v.value == selectedVorgang?.status);

  // Empfänger des Upload-Links: verknüpfter Mandant, sonst Ersteller
  const uploadEmpfaenger = selectedVorgang ? findUser(selectedVorgang.user ?? selectedVorgang.created_by, users) : null;

  // CHECKS
  const vorgangValid = titel && neuerMandant && kategorie;

  useEffect(() => {
    if (!selectedVorgang || selectedVorgang.status != 'neu') return;
    const beimOeffnen = async () => {
      try {
        // nur beim ersten Öffnen (atomar) – genau ein Verlaufseintrag
        if (!(await vorgangOeffnen(selectedVorgang.id))) return;
        const [res, resVorgang, updateRes] = await Promise.all([
          fetchVorgangById(selectedVorgang.id),
          fetchVorgaengeAll(),
          fetchVorgangUpdates(selectedVorgang.id),
        ]);
        setSelectedVorgang(res);
        setTasks(resVorgang);
        setUpdates(updateRes);
      } catch (err) {
        console.log(err);
      }
    }
    beimOeffnen();
  }, [selectedVorgang?.id, selectedVorgang?.status]) // eslint-disable-line react-hooks/exhaustive-deps

  // SELECTED
  const assignee = users.find((u) => u.id == selectedVorgang?.bearbeiter);
  const bearbeiter = assignee ? `${assignee.vorname} ${assignee.nachname}` : '–';
  const client = users.find((u) => u.id == selectedVorgang?.user);
  const dueDate = selectedVorgang?.due_date ? formatDate(selectedVorgang.due_date) : '–';
  const mandant = client ? `${client.vorname} ${client.nachname}` : '–';

  if (loading) return;

  return (
    <Row gap={0} height="100%">
      <Dialog header="Neuen Vorgang erstellen" onHide={() => setCreatingVorgang(false)} style={{ maxWidth: 360 }} visible={creatingVorgang}>
        <Column gap={16}>
          <TextInputLabel label="Name des Vorgangs" onChange={setTitel} value={titel} />
          <TextAreaLabel label="Beschreibung (optional)" onChange={setBeschreibung} value={beschreibung} />
          <SelectLabel label="Kategorie" onChange={setKategorie} options={ticket_options} value={kategorie} />
          <UserSelectLabel label="Mandant" onChange={setNeuerMandant} options={clients} value={neuerMandant} />
          <Button disabled={!vorgangValid || savingVorgang} label="Vorgang erstellen" onClick={createVorgang} />
        </Column>
      </Dialog>
      <Dialog header="Neue Aufgabe erstellen" onHide={() => setCreating(false)} style={{ maxWidth: 360 }} visible={creating}>
        <Column gap={24}>
          <TextInputLabel label="Bezeichnung" onChange={setName} value={name} />
          <SelectLabel label="Zuständig" onChange={setZustaendig} options={zustaendigkeit} value={zustaendig} />
          <SelectLabel label="Art" onChange={setArt} options={arten} value={art} />
          {['dokument', 'rueckfrage'].includes(art) && (
            <TextAreaLabel
              additional={art === 'rueckfrage' ? '*' : '(optional)'}
              label="Nachricht an den Mandanten"
              onChange={setMessage}
              rows={art === 'rueckfrage' ? 4 : 2}
              value={message}
            />
          )}
          {art === 'dokument' && (
            <Column gap={8}>
              <CheckBox checked={linkSenden && !!uploadEmpfaenger?.email} label="Upload-Link jetzt per E-Mail senden" onCheck={setLinkSenden} />
              <span className="text-meta">
                {!uploadEmpfaenger?.email
                  ? 'Für diesen Mandanten ist keine E-Mail-Adresse hinterlegt – es wird kein Link verschickt.'
                  : linkSenden
                    ? `Beim Erstellen erhält ${uploadEmpfaenger.vorname ?? 'der Mandant'} sofort eine E-Mail an ${uploadEmpfaenger.email} mit einem sicheren Link (14 Tage gültig), über den Dokumente hochgeladen werden können. Die Nachricht oben steht in der E-Mail.`
                    : 'Es wird keine E-Mail verschickt. Den Link kannst du später über „Dokumente anfordern“ senden.'}
              </span>
            </Column>
          )}
          <Button
            disabled={savingAufgabe}
            label={savingAufgabe ? 'Wird erstellt …' : art === 'dokument' && linkSenden && uploadEmpfaenger?.email ? 'Aufgabe erstellen & Link senden' : 'Aufgabe erstellen'}
            onClick={createAufgabe}
            width="100%"
          />
        </Column>
      </Dialog>
      <Toast ref={toast} />
      <Dialog
        draggable={false}
        header="Dokumente anfordern"
        onHide={dialogSchliessen}
        style={{ maxWidth: 480, width: '100%' }}
        visible={requesting}
      >
        <Column gap={16}>
          <span>
            Der Mandant erhält per E-Mail einen sicheren Link, über den er Dokumente zu diesem Vorgang hochladen kann.
          </span>
          <TextAreaLabel
            label="Nachricht an den Mandanten (optional)"
            onChange={setNachricht}
            rows={5}
            value={nachricht}
          />
          <span className="text-meta" style={{ textAlign: 'right' }}>{nachricht.length} / 2000</span>
          <Row gap={8} justifyContent="end">
            <Button disabled={sending} label="Abbrechen" mode="tertiary" onClick={dialogSchliessen} />
            <Button
              disabled={sending || nachricht.length > 2000}
              label={sending ? 'Wird gesendet …' : 'Link senden'}
              mode="primary"
              onClick={requestDocs}
            />
          </Row>
        </Column>
      </Dialog>
      <OverlayPanel ref={op}>
        <ContextButton icon={CheckCheck} label="Als erledigt markieren" onClick={() => { op.current?.hide(); markVorgangComplete() }} />
        <ContextButton icon={FilePlus} label="Dokumente anfordern" onClick={dialogOeffnen} />
      </OverlayPanel>
      <VorgangList onNew={() => setCreatingVorgang(true)} onSelect={selectVorgang} users={users} vorgaenge={tasks} />
      <div className="page-content">
        {selectedVorgang && loaded &&
          <Column gap={0}>
            <Row justifyContent='space-between'>
              <Row alignItems='center' gap={16}>
                <h1>{selectedVorgang.titel}</h1>
                <StatusTag bg={status?.bg || 'var(--neutral-bg)'} color={status?.color || 'var(--neutral-text)'} label={status?.label || ''} />
              </Row>
              <IconButton icon={EllipsisVertical} onClick={(e) => op.current?.toggle(e)} />
            </Row>
            <DividerBlock height={1} />
            <TabView >
              <TabPanel header="Überblick">
                <DashboardContainer>
                  <Column>
                    <h2>Überblick</h2>
                    <DetailField label="Beschreibung" value={selectedVorgang.beschreibung} />
                    <Grid columns={5} gap={16}>
                      <DetailField label="Erstellt am" value={formatDateWithTime(selectedVorgang.created_at)} />
                      <DetailField label="Erstellt von" value={creator} />
                      <DetailField label="Mandant" value={mandant} />
                      <DetailField label="Bearbeiter" value={bearbeiter} />
                      <DetailField label="Fällig bis" value={dueDate} />
                      <DetailField label="Vorgangs-ID" value={selectedVorgang.id} />
                    </Grid>
                  </Column>
                </DashboardContainer>
                <DividerBlock height={1} />
                <DashboardContainer>
                  <Row alignItems='center' justifyContent='space-between'>
                    <h3>Aufgaben</h3>
                    <IconButton bg="var(--button-secondary)" color="white" icon={Plus} onClick={() => setCreating(true)} round />
                  </Row>
                  <Column>
                    {aufgaben.map((a, i) => <CheckBox checked={a.erledigt || false} key={i} label={a.name ?? ''} onCheck={(v) => toggleAufgabe(a, v)} />)}
                  </Column>
                </DashboardContainer>
              </TabPanel>
              <TabPanel header="Verlauf">
                <DashboardContainer>
                  <Column>
                    <h2>Verlauf</h2>
                    <Timeline align="left" content={customContent} marker={customMarker} value={updates} />
                  </Column>
                </DashboardContainer>
              </TabPanel>
              <TabPanel header={`Dokumente${vorgangDokumente.length ? ` (${vorgangDokumente.length})` : ''}`}>
                <DashboardContainer>
                  <Column>
                    <h2>Dokumente</h2>
                    <VorgangDokumente dokumente={vorgangDokumente} updates={updates} users={users} />
                  </Column>
                </DashboardContainer>
              </TabPanel>
              <TabPanel header="Mandantendaten">
                <DashboardContainer>
                  <h2>Mandantendaten</h2>
                  <DividerBlock height={1} />
                  <Grid columns={5} gap={16}>
                    <DetailField label="Name" value={`${selectedClient?.nachname}, ${selectedClient?.vorname}`} />
                    <DetailField label="Registriert seit" value={formatDate(selectedClient?.created_at || new Date())} />
                    <DetailField label="Berufsstatus" missing={!selectedClient?.berufsstatus} value={findJobStatus(selectedClient?.berufsstatus)} />
                    <DetailField label="Beruf" missing={!selectedClient!.beruf} value={selectedClient?.beruf || ''} />
                    <DetailField label="Geburstdatum" value={selectedClient?.geburtsdatum ? formatDate(selectedClient!.geburtsdatum) : '–'} />
                    <DetailField label="E-Mail" missing={!selectedClient!.email} value={selectedClient?.email} />
                    <DetailField label="Telefon" value={selectedClient?.telefon || '–'} />
                    <DetailField label="Familenstand" missing={!selectedClient?.familienstand} value={findFamilyStatus(selectedClient?.familienstand)} />
                    <DetailField label="Kinder" value={selectedClient?.kinder || '0'} />
                  </Grid>
                </DashboardContainer>
                <DividerBlock height={1} />
                <DashboardContainer>
                  <h2>Steuer-Daten</h2>
                  <DividerBlock height={1} />
                  <span>Steuer-ID und IBAN liegen verschlüsselt in der Mandantenakte. Jede Einsicht wird protokolliert.</span>
                  <DividerBlock height={1} />
                  <Button label="In der Mandantenakte einsehen" mode='tertiary' size='small' />
                </DashboardContainer>
              </TabPanel>
            </TabView>

          </Column>
        }
      </div>
    </Row>

  );
}
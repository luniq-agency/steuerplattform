'use client';

import { adminsLoadAll } from '@/app/actions/admin';
import { usersLoadAll } from '@/app/actions/users';
import { fetchVorgaengeAll, fetchVorgangAufgaben, fetchVorgangById, fetchVorgangUpdates, patchVorgang, patchVorgangAufgabe, putVorgang, putVorgangAufgabe, putVorgangUpdate } from '@/app/actions/vorgang/vorgang';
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
import { useEffect, useRef, useState } from 'react';


export default function Vorgänge() {
  const { userProfile } = useAuth();
  const router = useRouter();

  const op = useRef<OverlayPanel | null>(null);

  // DATA
  const [admins, setAdmins] = useState<User[]>([]);
  const [aufgaben, setAufgaben] = useState<Vorgangaufgabe[]>([]);
  const [kategorie, setKategorie] = useState('steuern');
  const [tasks, setTasks] = useState<Vorgang[]>([]);
  const [updates, setUpdates] = useState<Vorgangupdate[]>([]);
  const [users, setUsers] = useState<User[]>([]);

  // INPUTS
  const [beschreibung, setBeschreibung] = useState('');
  const [name, setName] = useState('');
  const [titel, setTitel] = useState('');

  // SELECTIONS
  const [selectedClient, setSelectedClient] = useState<User | null>(null);
  const [selectedVorgang, setSelectedVorgang] = useState<Vorgang | null>(null);

  // STATES
  const [creating, setCreating] = useState(false);
  const [creatingVorgang, setCreatingVorgang] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingAufgabe, setSavingAufgabe] = useState(false);
  const [savingVorgang, setSavingVorgang] = useState(false);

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
        <span className="text-s">{item.body}</span>
      </Column>
    );
  };

  const customMarker = (item: Vorgangupdate) => (
    <UserAvatar fontSize={16} height={32} user={findUser(item.created_by, users) || undefined} width={32} />
  );

  // ACTIONS
  const createAufgabe = async () => {
    if (!selectedVorgang) return;
    setSavingAufgabe(true);
    const payload = {
      erledigt: false,
      name,
      vorgang: selectedVorgang?.id,
    }
    await putVorgangAufgabe(payload);
    const aufgabenRes = await fetchVorgangAufgaben(selectedVorgang.id);
    const res = await fetchVorgangById(selectedVorgang.id);
    setSelectedVorgang(res);
    setAufgaben(aufgabenRes);
    setCreating(false);
    setName('');
    setSavingAufgabe(true);
  }

  const createVorgang = async () => {
    setSavingVorgang(true);
    const payload = {
      bearbeiter: userProfile?.id,
      beschreibung,
      created_by: userProfile?.id,
      kategorie,
      status: 'in_bearbeitung',
      titel,
      user: selectedClient?.id,
    };
    const vor = await putVorgang(payload);
    const updatePayload = {
      body: `${userProfile?.vorname} ${userProfile?.nachname} hat die Aufgabe erstellt.`,
      created_by: userProfile?.id,
      vorgang: vor.id,
    }
    await putVorgangUpdate(updatePayload);
    const res = await fetchVorgaengeAll();
    const updateRes = await fetchVorgangUpdates(vor.id);
    setTasks(res);
    setUpdates(updateRes);
    setCreatingVorgang(false);
    setBeschreibung('');
    setKategorie('steuern');
    setSelectedClient(null);
    setTitel('');
    setSavingVorgang(false);
  }

  const toggleAufgabe = async (a: Vorgangaufgabe, erledigt: boolean) => {
    // 1. Sofort in der Oberfläche
    setAufgaben((prev) => prev.map((x) => (x.id === a.id ? { ...x, erledigt } : x)));

    // 2. Im Hintergrund speichern, bei Fehler zurücksetzen
    try {
      await patchVorgangAufgabe({ erledigt }, a.id);
    } catch (err) {
      console.error('Aufgabe konnte nicht gespeichert werden:', err);
      setAufgaben((prev) => prev.map((x) => (x.id === a.id ? { ...x, erledigt: !erledigt } : x)));
    }
  };

  const markVorgangComplete = async () => {
    if (!selectedVorgang) return;
    await patchVorgang({ status: 'geschlossen', }, selectedVorgang?.id);
    const res = await fetchVorgangById(selectedVorgang.id);
    setSelectedVorgang(res);
    const resVorgang = await fetchVorgaengeAll();
    setTasks(resVorgang);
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

  // CHECKS
  const vorgangValid = titel && selectedClient && kategorie;

  useEffect(() => {
    if (!selectedVorgang) return;
    const changeVorgang = async () => {
      if (selectedVorgang.status == 'neu') try {
        await patchVorgang({ last_updated: new Date(), status: 'in_bearbeitung' }, selectedVorgang?.id)
        const res = await fetchVorgangById(selectedVorgang.id);
        setSelectedVorgang(res);
        const resVorgang = await fetchVorgaengeAll();
        setTasks(resVorgang);
        await putVorgangUpdate({ body: `${userProfile?.vorname} ${userProfile?.nachname} hat die Aufgabe geöffnet.`, created_by: userProfile?.id, vorgang: selectedVorgang.id })
      } catch (err) {
        console.log(err);
      }
    }
    changeVorgang();
  }, [selectedVorgang])

  if (loading) return;

  return (
    <Row gap={0} height="100%">
      <Dialog header="Neuen Vorgang erstellen" onHide={() => setCreatingVorgang(false)} style={{ maxWidth: 360 }} visible={creatingVorgang}>
        <Column gap={16}>
          <TextInputLabel label="Name des Vorgangs" onChange={setTitel} value={titel} />
          <TextAreaLabel label="Beschreibung (optional)" onChange={setBeschreibung} value={beschreibung} />
          <SelectLabel label="Kategorie" onChange={setKategorie} options={ticket_options} value={kategorie} />
          <UserSelectLabel label="Mandant" onChange={setSelectedClient} options={clients} value={selectedClient} />
          <Button disabled={!vorgangValid || savingVorgang} label="Vorgang erstellen" onClick={createVorgang} />
        </Column>
      </Dialog>
      <Dialog header="Neue Aufgabe erstellen" onHide={() => setCreating(false)} style={{ maxWidth: 360 }} visible={creating}>
        <Column gap={16}>
          <TextInputLabel label="Name" onChange={setName} value={name} />
          <Button disabled={!name || savingAufgabe} label="Aufgabe erstellen" onClick={createAufgabe} />
        </Column>
      </Dialog>
      <OverlayPanel ref={op}>
        <ContextButton icon={CheckCheck} label="Als erledigt markieren" onClick={() => { op.current?.hide(); markVorgangComplete() }} />
        <ContextButton icon={FilePlus} label="Dokumente anfordern" />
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
                    <DetailField label="Erstellt am" value={formatDateWithTime(selectedVorgang.created_at)} />
                    <DetailField label="Erstellt von" value={creator} />
                  </Column>
                </DashboardContainer>
                <DividerBlock height={1} />
                <Row alignItems='center' justifyContent='space-between' padding="1.25rem">
                  <h3>Aufgaben</h3>
                  <IconButton bg="var(--button-secondary)" color="white" icon={Plus} onClick={() => setCreating(true)} round />
                </Row>
                <Column padding={16}>
                  {aufgaben.map((a, i) => <CheckBox checked={a.erledigt || false} key={i} label={a.name} onCheck={(v) => toggleAufgabe(a, v)} />)}
                </Column>
              </TabPanel>
              <TabPanel header="Verlauf">
                <DashboardContainer>
                  <Column>
                    <h2>Verlauf</h2>
                    <Timeline align="left" content={customContent} marker={customMarker} value={updates} />
                  </Column>
                </DashboardContainer>
              </TabPanel>
              <TabPanel header="Kundendaten">
                <DashboardContainer>
                  <h2>Kundendaten</h2>
                  <DividerBlock height={1} />
                  <Grid columns={2}>
                    <DetailField label="Name" value={`${selectedClient?.nachname}, ${selectedClient?.vorname}`} />
                    <DetailField label="Registriert seit" value={formatDate(selectedClient?.created_at || new Date())} />
                    <DetailField label="Beruf" missing={!selectedClient!.beruf} value={selectedClient?.beruf || ''} />
                    <DetailField label="Berufsstatus" missing={!selectedClient?.berufsstatus} value={findJobStatus(selectedClient?.berufsstatus)} />
                    <DetailField label="Familenstand" missing={!selectedClient?.familienstand} value={findFamilyStatus(selectedClient?.familienstand)} />
                    <DetailField label="Kinder" value={selectedClient?.kinder || '0'} />
                  </Grid>
                  <DividerBlock height={1} />
                  <h2>Steuer-Daten</h2>
                  <DividerBlock height={1} />
                  <Grid columns={2}>
                    <DetailField label="Steuer-ID" missing={!selectedClient?.steuer_id} value={selectedClient?.steuer_id || ''} />
                  </Grid>
                </DashboardContainer>
              </TabPanel>
            </TabView>

          </Column>
        }
      </div>
    </Row>

  );
}
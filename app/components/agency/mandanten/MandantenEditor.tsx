"use client"

import { userCreate, usersLoadByRole, userUpdate } from "@/app/actions/users";
import Button from "@/app/components/buttons/Button";
import DividerBlock from "@/app/components/DividerBlock";
import { DatePicker } from "@/app/components/forms/datepicker/DatePicker";
import { NumberInputLabel, TextAreaLabel, TextInputLabel } from "@/app/components/forms/FormElements";
import { SelectLabel, UserSelectLabel } from "@/app/components/inputs/Select";
import DashboardContainer from "@/app/components/layout/DashboardContainer";
import Grid from "@/app/components/layout/Grid";
import Row from "@/app/components/layout/Row";
import { family_options, job_categories } from "@/app/constants/Constants";
import { useAuth } from "@/app/context/AuthContext";
import { parseDate, toDateString } from "@/app/utils/formats";
import { OverlayPanel } from "primereact/overlaypanel";
import { Toast } from "primereact/toast";
import { useEffect, useRef, useState } from "react";
import { Dialog } from "primereact/dialog";
import Column from "../../layout/Column";
import { IconButton } from "../../buttons/IconButton";
import { Copy } from "lucide-react";
import { User } from "@/app/types/Database";
import IbanInputLabel from '@/app/components/forms/IbanInputLabel';
import { ibanNormalisieren } from '@/app/utils/iban';
import { geburtsdatumFehler, mandantFehler } from '@/app/utils/validierung';

interface Props {
    client?: User,
    header: string;
    onSave: () => void;
}

export default function MandantenEditor({ client, header, onSave }: Props) {
    const { team, user, userProfile } = useAuth();

    // ROLES
    const admin = userProfile?.rolle == 'admin';

    // IMPORTS
    const op = useRef<OverlayPanel | null>(null);
    const toast = useRef<Toast | null>(null);

    // DATA
    const [agencies, setAgencies] = useState<User[]>([]);

    // SELECTIONS
    const [selectedAgent, setSelectedAgent] = useState<User | null>(null);

    // STATES
    const [saved, setSaved] = useState<string | number>('');
    const [einladungToken, setEinladungToken] = useState('');
    const [saving, setSaving] = useState(false);
    const [visible, setVisible] = useState(false);

    // INPUTS
    const [beruf, setBeruf] = useState('');
    const [berufsstatus, setBerufsstatus] = useState('employed');
    const [email, setEmail] = useState('');
    const [familienstand, setFamilienstand] = useState('single');
    const [geburtsdatum, setGeburtsdatum] = useState<Date | null>(null);
    const [geburtsdatumUngueltig, setGeburtsdatumUngueltig] = useState(false);
    const [hausnummer, setHausnummer] = useState('');
    const [iban, setIban] = useState('');
    const [kinder, setKinder] = useState(0);
    const [kundennummer, setKundennummer] = useState('');
    const [nachname, setNachname] = useState('');
    const [notizen, setNotizen] = useState('');
    const [ort, setOrt] = useState('');
    const [plz, setPlz] = useState('');
    const [steuerId, setSteuerId] = useState('');
    const [strasse, setStrasse] = useState('');
    const [telefon, setTelefon] = useState('');
    const [vorname, setVorname] = useState('');

    // INIT
    useEffect(() => {
        if (!client) return
        const setData = () => {
            setBeruf(client.beruf || '')
            setBerufsstatus(client.berufsstatus || '')
            setEmail(client.email || '')
            setFamilienstand(client.familienstand || '')
            setGeburtsdatum(parseDate(client.geburtsdatum));
            setHausnummer(client.hausnummer || '')
            setIban(client.iban || '')
            setKinder(client.kinder || 0)
            setNachname(client.nachname || '')
            setNotizen(client.notizen || '')
            setOrt(client.ort || '')
            setPlz(client.plz || '')
            setSteuerId(client.steuer_id || '')
            setStrasse(client.strasse || '')
            setTelefon(client.telefon || '')
            setVorname(client.vorname || '')
        }
        setData();
    }, [client])

    useEffect(() => {
        if (!admin) return;
        const fetchAgents = async () => {
            const res = await usersLoadByRole('agency');
            setAgencies(res);
        }
        fetchAgents()
    }, [admin])

    // ACTIONS
    const createClient = async () => {
    // Pflichtfelder & Formate prüfen (Name, E-Mail, Steuer-ID, IBAN, Geburtsdatum)
    const pruefung = [
      ...mandantFehler({ vorname, nachname, email, steuer_id: steuerId, iban, kinder, geburtsdatum: toDateString(geburtsdatum) }, { neu: !(saved || client?.id) }),
      ...(geburtsdatumUngueltig ? ['Das Geburtsdatum ist ungültig.'] : []),
    ];
    if (pruefung.length) {
      toast.current?.show({ severity: 'error', summary: 'Bitte Angaben prüfen', detail: pruefung.join(' '), life: 8000 });
      return;
    }
        setSaving(true);
        const payload = {
            bearbeiter: selectedAgent ? selectedAgent.id : userProfile?.id,
            beruf,
            berufsstatus,
            email,
            familienstand,
            geburtsdatum: toDateString(geburtsdatum),
            hausnummer,
            iban: ibanNormalisieren(iban) || null,
            kinder,
            nachname,
            notizen,
            ort,
            plz,
            rolle: 'client',
            steuer_id: steuerId,
            strasse,
            telefon,
            vorname,
        }

        const isSaved = saved || client?.id;

        try {
            if (saved || client) {
                await userUpdate(payload, Number(isSaved));
                onSave();
            } else {
                // Einladungscode für /konto-erstellen/[id]?code=…
                const bytes = crypto.getRandomValues(new Uint8Array(32));
                const token = btoa(String.fromCharCode(...bytes))
                    .replace(/\+/g, '-')
                    .replace(/\//g, '_')
                    .replace(/=+$/, '');
                const res = await userCreate({ ...payload, einladung_token: token });
                setSaved(res.id);
                setEinladungToken(token);
                setVisible(true);
                onSave();
            }
        } catch (err) {
            console.error(err);
            toast.current?.show({
                severity: 'error',
                summary: 'Speichern fehlgeschlagen',
                detail: 'Der Mandant konnte nicht gespeichert werden.',
            });
        } finally {
            setSaving(false);
        }
    }

    // EINLADUNG
    const einladungsLink =
        saved && einladungToken && typeof window !== 'undefined'
            ? `${window.location.origin}/konto-erstellen/${saved}?code=${einladungToken}`
            : '';

    const linkKopieren = async () => {
        if (!einladungsLink) return;
        try {
            await navigator.clipboard.writeText(einladungsLink);
            toast.current?.show({ severity: 'success', summary: 'Link kopiert', life: 3000 });
        } catch {
            toast.current?.show({ severity: 'error', summary: 'Kopieren fehlgeschlagen', detail: einladungsLink, life: 8000 });
        }
    };

    // CHECKS
    const required = vorname && nachname;

    return (
        <div className="content-wrapper" style={{ minHeight: '100%', overflowY: 'auto', padding: '16px 16px 200px 16px' }}>
            <Toast ref={toast} />
            <Dialog draggable={false} header="Neuen Mandanten anlegen" onHide={() => setVisible(false)} style={{ maxWidth: 480 }} visible={visible}>
                <p>Nach dem Anlegen des Mandanten senden wir eine Einladung an die E-Mail-Adresse.</p>
                <p>Du kannst den Link auch direkt kopieren und so an deinen Mandanten senden.</p>
                <TextInputLabel label="E-Mail" value={email} />
                <DividerBlock height={1} />
                <Column gap={4}>
                    <label>Einladungslink</label>
                    <div className="input">
                        <Row alignItems="center" gap={16}>
                            <span style={{ fontSize: 14, overflowWrap: 'anywhere' }}>{einladungsLink}</span>
                            <IconButton icon={Copy} onClick={linkKopieren} />
                        </Row>
                    </div>
                </Column>
                <DividerBlock height={1} />
                <Row justifyContent="center">
                    <Button label="Einladung versenden" mode="secondary" size="medium" />
                </Row>
            </Dialog>
            <Row alignItems="center" justifyContent="space-between">
                <h1>{header}</h1>
                <Row gap={4} width="fit-content">
                    <Button disabled={saving || !required} label="Speichern" mode="secondary" onClick={createClient} size="small" />
                </Row>
            </Row>
            <DividerBlock height={1} />
            <DashboardContainer>
                <h2>Allgemeine Angaben</h2>
                <DividerBlock height={1} />
                <Grid columns={2} gap={16}>
                    <TextInputLabel label="Vorname" onChange={setVorname} value={vorname} />
                    <TextInputLabel label="Nachname" onChange={setNachname} value={nachname} />
                    <DatePicker label="Geburtsdatum" onChange={setGeburtsdatum} onUngueltig={setGeburtsdatumUngueltig} pruefen={(d) => geburtsdatumFehler(d)} value={geburtsdatum} />
                    {admin && <UserSelectLabel label="Agenturist" onChange={setSelectedAgent} options={agencies} value={selectedAgent} />}
                    {!client && <TextInputLabel label="Kundennummer (optional)" onChange={setKundennummer} value={kundennummer} />}
                </Grid>
            </DashboardContainer>
            <DividerBlock height={1} />
            <DashboardContainer>
                <h2>Anschrift & Kontakt</h2>
                <DividerBlock height={1} />
                <Grid columns={2} gap={16}>
                    <TextInputLabel label="Strasse" onChange={setStrasse} value={strasse} />
                    <TextInputLabel label="Hausnummer" onChange={setHausnummer} value={hausnummer} />
                    <TextInputLabel label="PLZ" onChange={setPlz} value={plz} />
                    <TextInputLabel label="Ort" onChange={setOrt} value={ort} />
                    <TextInputLabel label="E-Mail" onChange={setEmail} value={email} />
                    <TextInputLabel label="Telefon" onChange={setTelefon} value={telefon} />
                </Grid>
            </DashboardContainer>
            <DividerBlock height={1} />
            <DashboardContainer>
                <h2>Steuern & Berufsstatus</h2>
                <DividerBlock height={1} />
                <Grid columns={2} gap={16}>
                    <SelectLabel label="Berufsstatus" onChange={setBerufsstatus} optionLabel="label" optionValue="value" options={job_categories} value={berufsstatus} />
                    <TextInputLabel label="Beruf" onChange={setBeruf} value={beruf} />
                    <SelectLabel label="Familienstand" onChange={setFamilienstand} optionLabel="label" optionValue="value" options={family_options} value={familienstand} />
                    <NumberInputLabel label="Anzahl Kinder" onNumberChange={setKinder} numberValue={kinder} />
                    <IbanInputLabel onChange={setIban} value={iban} />
                    <TextInputLabel label="Steuer-ID" onChange={setSteuerId} value={steuerId} />
                </Grid>
            </DashboardContainer>
            <DividerBlock height={1} />
            <DashboardContainer>
                <h2>Sonstiges</h2>
                <DividerBlock height={1} />
                <TextAreaLabel label="Notizen" onChange={setNotizen} value={notizen} />
            </DashboardContainer>
        </div>
    )
}
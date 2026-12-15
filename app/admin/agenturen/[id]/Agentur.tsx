"use client"

import { sendEmail } from '@/app/actions/email';
import { userDelete, userUpdate } from '@/app/actions/users';
import AgencyActions from '@/app/components/agency/AgencyActions';
import Button from '@/app/components/buttons/Button';
import { ContextButton } from '@/app/components/buttons/Buttons';
import DividerBlock from '@/app/components/DividerBlock';
import { TextInputLabel } from '@/app/components/forms/FormElements';
import Column from '@/app/components/layout/Column';
import DashboardContainer from '@/app/components/layout/DashboardContainer';
import Grid from '@/app/components/layout/Grid';
import Row from '@/app/components/layout/Row';
import AgencyClientTable from '@/app/components/users/AgencyClientTable';
import { User } from '@/app/types/Database';
import { Send, Trash } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Dialog } from 'primereact/dialog';
import { OverlayPanel } from 'primereact/overlaypanel';
import { TabPanel, TabView } from 'primereact/tabview';
import { Toast } from 'primereact/toast';
import { useEffect, useRef, useState } from 'react';

interface Props {
    agency: User;
    clients: User[];
}

export default function Agentur({ agency, clients }: Props) {

    const router = useRouter();

    // REFS
    const op = useRef<OverlayPanel | null>(null);
    const toast = useRef<Toast | null>(null);

    // INPUTS
    const [deleteName, setDeleteName] = useState('');
    const [email, setEmail] = useState('');
    const [firma, setFirma] = useState('');
    const [nachname, setNachname] = useState('');
    const [vorname, setVorname] = useState('');

    // STATES
    const [deleting, setDeleting] = useState(false);
    const [saving, setSaving] = useState(false);
    const [sending, setSending] = useState(false);
    const [visible, setVisible] = useState(false);

    // INIT
    useEffect(() => {
        if (!agency) return;
        setEmail(agency.email || '');
        setFirma(agency.firma || '');
        setNachname(agency.nachname || '');
        setVorname(agency.vorname || '')
    }, [agency])

    // ACTIONS
    const deleteAgency = async () => {
        setDeleting(true);
        await userDelete(agency.id);
        router.push('/admin/agenturen');
    }

    const sendInvite = async () => {
        if (!agency.email) {
            toast.current?.show({ severity: 'error', summary: 'Keine E-Mail-Adresse', detail: 'Für diese Agentur ist keine E-Mail-Adresse hinterlegt.' });
            return;
        }
        setSending(true);
        try {
            await sendEmail('agentur-einladung', agency.email, {
                NAME: agency.vorname ?? '',
                URL: `${agency.id}?code=${agency.einladung_token}`,
            });
            toast.current?.show({
                severity: 'success',
                summary: 'E-Mail gesendet',
                detail: 'Die Einladungs-Email wurde erfolgreich gesendet.',
            });
        } catch (err) {
            console.log(err);
            toast.current?.show({
                severity: 'error',
                summary: 'Fehler',
                detail: 'Die Einladungs-Email konnte nicht gesendet werden.',
            });
        } finally {
            setSending(false);
        }
    }

    const update = async () => {
        setSaving(true);
        const payload = {
            email,
            firma,
            nachname,
            vorname
        }
        await userUpdate(payload, agency.id);
        toast.current?.show({
            severity: 'success',
            summary: 'Agenturist gespeichert',
            detail: 'Der Agenturist wurde erfolgreich gespeichert.',
        });
        setSaving(false);
    }

    const isMatch = deleteName == `${agency.vorname} ${agency.nachname}`

    return (
        <div className="page-content" style={{ padding: 16 }}>
            <Dialog header="Agenturist löschen" onHide={() => setVisible(false)} style={{ maxWidth: 560 }} visible={visible}>
                <Column gap={16}>
                    <span>Bist du sicher, dass du den Agenturisten löschen möchtest? Das kann nicht rückgängig gemacht werden!</span>
                    <span>Bitte gebe den Namen von <strong>{agency.vorname} {agency.nachname}</strong> unten in das Feld ein, um die Löschung zu bestätigen.</span>
                    <TextInputLabel label="Name" onChange={setDeleteName} value={deleteName} />
                    <Button disabled={!deleteName || !isMatch || deleting} label="Löschen" onClick={deleteAgency} />
                </Column>
            </Dialog>
            <Toast ref={toast} />
            <OverlayPanel ref={op}>
                <ContextButton disabled={sending} icon={Send} label="Einladungs E-Mail senden" onClick={() => { op.current?.hide(); sendInvite() }} />
                <ContextButton disabled={deleting} icon={Trash} label="Agenturist löschen" onClick={() => { op.current?.hide(); setVisible(true) }} />
            </OverlayPanel>
            <Row alignItems='center' justifyContent='space-between'>
                <h1>{agency.nachname}, {agency.vorname}</h1>
                <Row gap={8} width="fit-content">
                    <Button label="Aktionen" mode="tertiary" onClick={(e) => op.current?.toggle(e)} size='small' />
                    <Button disabled={saving} label="Speichern" mode="secondary" onClick={update} size='small' />
                </Row>
            </Row>
            <DividerBlock height={1} />
            <TabView>
                <TabPanel header="Mandanten">
                    <AgencyClientTable agent={agency} clients={clients} mode="admin" />
                </TabPanel>
                <TabPanel header="Profil">
                    <DashboardContainer>
                        <Grid columns={2} gap={16}>
                            <TextInputLabel label="Vorname" onChange={setVorname} value={vorname} />
                            <TextInputLabel label="Nachname" onChange={setNachname} value={nachname} />
                            <TextInputLabel label="E-Mail" onChange={setEmail} value={email} />
                            <TextInputLabel label="Firma" onChange={setFirma} value={firma} />
                        </Grid>
                    </DashboardContainer>
                </TabPanel>
            </TabView>

        </div >
    );
}
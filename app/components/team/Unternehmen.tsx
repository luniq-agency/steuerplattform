'use client';

import { useEffect, useRef, useState } from 'react';
import { Toast } from 'primereact/toast';
import { useAuth } from '@/app/context/AuthContext';
import { meineTeamRolle, unternehmenSpeichern } from '@/app/actions/team/unternehmen';
import { LAENDER_SORTIERT } from '@/app/constants/countries';
import Button from '@/app/components/buttons/Button';
import DashboardContainer from '@/app/components/layout/DashboardContainer';
import DividerBlock from '@/app/components/DividerBlock';
import Grid from '@/app/components/layout/Grid';
import Row from '@/app/components/layout/Row';
import { TextInputLabel } from '@/app/components/forms/FormElements';
import { SelectLabel } from '@/app/components/inputs/select/SelectLabel';
import SkeletonGrid from '@/app/components/ui/loading/SkeletonGrid';
import IbanInputLabel from '@/app/components/forms/IbanInputLabel';
import { ibanFehler } from '@/app/utils/iban';

export default function Unternehmen() {
    const { refreshProfile, team } = useAuth();
    const toast = useRef<Toast | null>(null);

    // BERECHTIGUNG
    const [darf, setDarf] = useState<boolean | null>(null);

    // FELDER
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [telefon, setTelefon] = useState('');
    const [webseite, setWebseite] = useState('');
    const [strasse, setStrasse] = useState('');
    const [hausnummer, setHausnummer] = useState('');
    const [plz, setPlz] = useState('');
    const [ort, setOrt] = useState('');
    const [land, setLand] = useState('de');
    const [ust, setUst] = useState('');
    const [iban, setIban] = useState('');
    const [kontoinhaber, setKontoinhaber] = useState('');

    const [speichert, setSpeichert] = useState(false);

    const teamId = team?.id;

    useEffect(() => {
        meineTeamRolle().then((r) => setDarf(r.darfBearbeiten));
    }, [teamId]);

    useEffect(() => {
        if (!team) return;
        /* eslint-disable react-hooks/set-state-in-effect */
        setName(team.team_name ?? '');
        setEmail(team.team_email ?? '');
        setTelefon(team.team_telefon ?? '');
        setWebseite(team.team_webseite ?? '');
        setStrasse(team.anschrift_strasse ?? '');
        setHausnummer(team.anschrift_hausnummer ?? '');
        setPlz(team.anschrift_plz ?? '');
        setOrt(team.anschrift_ort ?? '');
        setLand((team.land || 'de').toLowerCase());
        setUst(team.ust ?? '');
        setIban(team.iban ?? '');
        setKontoinhaber(team.team_kontoinhaber ?? '');
        /* eslint-enable react-hooks/set-state-in-effect */
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [teamId]);

    // Während die Berechtigung geprüft wird: Platzhalter in Form der Seite statt Vollbild-Loader
    if (darf === null) return <SkeletonGrid columns="1fr" count={3} gap={16} height="160px" width="100%" />;

    if (!darf || !team) {
        return (
            <DashboardContainer>
                <h2>Keine Berechtigung</h2>
                <p>Die Unternehmensdaten können nur Team-Admins und Manager bearbeiten. Wende dich an einen Admin deines Teams.</p>
            </DashboardContainer>
        );
    }

    const speichern = async () => {
        const ibanProblem = ibanFehler(iban);
        if (ibanProblem) {
            toast.current?.show({ severity: 'error', summary: 'IBAN prüfen', detail: ibanProblem, life: 6000 });
            return;
        }
        setSpeichert(true);
        const res = await unternehmenSpeichern({
            team_name: name,
            team_email: email,
            team_telefon: telefon,
            team_webseite: webseite,
            anschrift_strasse: strasse,
            anschrift_hausnummer: hausnummer,
            anschrift_plz: plz,
            anschrift_ort: ort,
            land,
            ust,
            iban,
            team_kontoinhaber: kontoinhaber,
        });
        setSpeichert(false);
        if (res.error) {
            toast.current?.show({ severity: 'error', summary: 'Nicht gespeichert', detail: res.error, life: 6000 });
            return;
        }
        await refreshProfile(); // Team im AuthContext aktualisieren (z. B. für Rechnungen)
        toast.current?.show({ severity: 'success', summary: 'Unternehmensdaten gespeichert', life: 3000 });
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Toast ref={toast} />

            <DashboardContainer>
                <Row alignItems="center" justifyContent="space-between">
                    <h2>Allgemein</h2>
                    <Button
                        disabled={speichert || !name.trim()}
                        label={speichert ? 'Wird gespeichert …' : 'Speichern'}
                        mode="secondary"
                        onClick={speichern}
                        size="small"
                    />
                </Row>
                <DividerBlock height={1} />
                <Grid columns={2} gap={16}>
                    <TextInputLabel label="Firmenname" onChange={setName} value={name} />
                    <TextInputLabel label="E-Mail" onChange={setEmail} value={email} />
                    <TextInputLabel label="Telefon" onChange={setTelefon} value={telefon} />
                    <TextInputLabel label="Webseite" onChange={setWebseite} value={webseite} />
                </Grid>
            </DashboardContainer>

            <DashboardContainer>
                <h2>Anschrift</h2>
                <DividerBlock height={1} />
                <Grid columns={2} gap={16}>
                    <TextInputLabel label="Straße" onChange={setStrasse} value={strasse} />
                    <TextInputLabel label="Hausnummer" onChange={setHausnummer} value={hausnummer} />
                    <TextInputLabel label="PLZ" onChange={setPlz} value={plz} />
                    <TextInputLabel label="Ort" onChange={setOrt} value={ort} />
                    <SelectLabel filter label="Land" onChange={setLand} optionLabel="name" optionValue="code" options={LAENDER_SORTIERT} value={land} />
                </Grid>
            </DashboardContainer>

            <DashboardContainer>
                <h2>Steuern & Bankverbindung</h2>
                <span className="text-meta">Erscheint auf euren Rechnungen.</span>
                <DividerBlock height={1} />
                <Grid columns={2} gap={16}>
                    <TextInputLabel label="USt-IdNr." onChange={setUst} value={ust} />
                    <div />
                    <TextInputLabel label="Kontoinhaber" onChange={setKontoinhaber} value={kontoinhaber} />
                    <IbanInputLabel onChange={setIban} value={iban} />
                </Grid>
            </DashboardContainer>
        </div>
    );
}

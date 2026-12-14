'use client';

import { useEffect, useRef, useState } from 'react';
import { Toast } from 'primereact/toast';
import { useAuth } from '@/app/context/AuthContext';
import { InputSwitchLabel } from '@/app/components/forms/FormElements';
import DashboardContainer from '@/app/components/layout/DashboardContainer';
import DividerBlock from '@/app/components/DividerBlock';
import { emailEinstellungenSpeichern } from '@/app/actions/einstellungen';
import { EmailEinstellungen as Werte, EmailKategorie, kategorienFuerRolle } from '@/app/utils/einstellungen/email';

export default function EmailEinstellungen() {
    const { userProfile } = useAuth();
    const toast = useRef<Toast | null>(null);

    const [alle, setAlle] = useState(true);
    const [einzeln, setEinzeln] = useState<Werte>({});
    const [speichert, setSpeichert] = useState(false);

    // Gespeicherte Werte übernehmen, sobald das Profil geladen ist
    const profilId = userProfile?.id;
    useEffect(() => {
        if (!userProfile) return;
        const p = userProfile as typeof userProfile & { email_einstellungen?: Werte | null };
        /* eslint-disable react-hooks/set-state-in-effect */
        setAlle(p.permission_notifications_email !== false);
        setEinzeln(p.email_einstellungen ?? {});
        /* eslint-enable react-hooks/set-state-in-effect */
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [profilId]);

    if (!userProfile) return null;

    const kategorien = kategorienFuerRolle(userProfile.rolle);

    // Jede Änderung sofort speichern; bei Fehler zurücksetzen
    const speichern = async (neuAlle: boolean, neuEinzeln: Werte, vorher: { alle: boolean; einzeln: Werte }) => {
        setAlle(neuAlle);
        setEinzeln(neuEinzeln);
        setSpeichert(true);
        const res = await emailEinstellungenSpeichern(neuAlle, neuEinzeln);
        setSpeichert(false);
        if (res.error) {
            setAlle(vorher.alle);
            setEinzeln(vorher.einzeln);
            toast.current?.show({ severity: 'error', summary: 'Nicht gespeichert', detail: res.error, life: 5000 });
        } else {
            toast.current?.show({ severity: 'success', summary: 'Gespeichert', life: 1500 });
        }
    };

    const einzelnAendern = (key: EmailKategorie, wert: boolean) =>
        speichern(alle, { ...einzeln, [key]: wert }, { alle, einzeln });

    return (
        <DashboardContainer>
            <Toast ref={toast} />
            <h2>E-Mail-Benachrichtigungen</h2>
            <DividerBlock height={1} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20, opacity: speichert ? 0.7 : 1 }}>
                <InputSwitchLabel
                    additional={`An ${userProfile.email ?? 'deine E-Mail-Adresse'}. Ist dies aus, bekommst du keine Benachrichtigungen per E-Mail.`}
                    booleanValue={alle}
                    label="E-Mail-Benachrichtigungen erhalten"
                    onBooleanChange={(v) => speichern(v, einzeln, { alle, einzeln })}
                />
                {kategorien.map((k) => (
                    <div key={k.key} style={{ opacity: alle ? 1 : 0.45, paddingLeft: 16, pointerEvents: alle ? 'auto' : 'none' }}>
                        <InputSwitchLabel
                            additional={k.beschreibung}
                            booleanValue={alle && einzeln[k.key] !== false}
                            label={k.label}
                            onBooleanChange={(v) => einzelnAendern(k.key, v)}
                        />
                    </div>
                ))}
                <span className="text-meta">
                    Wichtige E-Mails wie Anmeldecodes, Einladungen oder Passwort-Links bekommst du immer, unabhängig von diesen Einstellungen.
                </span>
            </div>
        </DashboardContainer>
    );
}

'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ticket_status } from '@/app/constants/Constants';
import { User } from '@/app/types/Database';
import { Vorgang } from '@/app/types/vorgang';
import Button from '@/app/components/buttons/Button';
import DividerBlock from '@/app/components/DividerBlock';
import Row from '@/app/components/layout/Row';
import styles from './VorgangKalender.module.css';
import { vorgang_status } from '@/app/constants/status/vorgaenge';
import { Dialog } from 'primereact/dialog';
import Column from '../layout/Column';
import DetailField from '../forms/DetailField';
import { berlinTag, formatDate, heuteBerlin } from '@/app/utils/formats';
import Grid from '../layout/Grid';
import StatusTag from '../status/StatusTag';
import { status_options } from '@/app/constants/status';

export type KalenderAnsicht = 'faellig' | 'erstellt';

interface Props {
    defaultAnsicht?: KalenderAnsicht;
    header?: string;
    linkPrefix?: string;
    onSelect?: (vorgang: Vorgang) => void;
    users?: User[];
    vorgaenge: Vorgang[];
    showAnsichtToggle?: boolean;
    maxProTag?: number;
}

const WOCHENTAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

// Farben je Status – an eure Werte in ticket_status anpassen
const STATUS_FARBE: Record<string, string> = {
    geschlossen: 'var(--success-bg',
    neu: '#579bfc',
    in_bearbeitung: '#fdab3d',
    wiedervorlage: '#a25ddc',
};

const GESCHLOSSEN = 'geschlossen';

const tagKey = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const vorgangKey = (v: Vorgang, ansicht: KalenderAnsicht): string | null => {
    // Tage in deutscher Zeit (ein Vorgang um 00:30 Uhr gehört nicht zum Vortag)
    if (ansicht === 'faellig') return berlinTag(v.due_date as string | Date | null);
    return berlinTag(v.created_at as string | Date | null);
};

function rasterTage(monat: Date): Date[] {
    const erster = new Date(monat.getFullYear(), monat.getMonth(), 1);
    const start = new Date(erster);
    start.setDate(1 - ((erster.getDay() + 6) % 7));

    const letzter = new Date(monat.getFullYear(), monat.getMonth() + 1, 0);
    const ende = new Date(letzter);
    ende.setDate(letzter.getDate() + (6 - ((letzter.getDay() + 6) % 7)));

    const tage: Date[] = [];
    for (const d = new Date(start); d <= ende; d.setDate(d.getDate() + 1)) tage.push(new Date(d));
    return tage;
}

export default function VorgangKalender({
    header = "Kalender",
    vorgaenge,
    users = [],
    onSelect,
    linkPrefix = 'agentur', // Bereich: 'admin' oder 'agentur' → /<bereich>/vorgaenge/<id>
    defaultAnsicht = 'faellig',
    showAnsichtToggle = true,
    maxProTag = 3,
}: Props) {
    const router = useRouter();

    const [monat, setMonat] = useState(() => new Date());
    const [ansicht, setAnsicht] = useState<KalenderAnsicht>(defaultAnsicht);

    // SELECTIONS
    const [selectedVorgang, setSelectedVorgang] = useState<Vorgang | null>(null);

    // STATES
    const [visible, setVisible] = useState(false);

    const heute = heuteBerlin();
    const tage = useMemo(() => rasterTage(monat), [monat]);

    const proTag = useMemo(() => {
        const map = new Map<string, Vorgang[]>();
        for (const v of vorgaenge) {
            const key = vorgangKey(v, ansicht);
            if (!key) continue;
            map.set(key, [...(map.get(key) ?? []), v]);
        }
        return map;
    }, [vorgaenge, ansicht]);

    const ohneDatum =
        ansicht === 'faellig' ? vorgaenge.filter((v) => !v.due_date && v.status !== GESCHLOSSEN).length : 0;

    const userName = (id: Vorgang['created_by']) => {
        const u = users.find((c) => c.id === id);
        return u ? `${u.nachname ?? ''}, ${u.vorname ?? ''}` : '';
    };

    const oeffnen = (v: Vorgang) => {
        setSelectedVorgang(v);
        setVisible(true);
    };

    const monatWechseln = (delta: number) => setMonat((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));

    const monatTitel = monat.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });

    // TEMPLATES
    const eventCard = (v: Vorgang, tag: string) => {
        const mandant = users.find((u) => u.id === v.user);
        const name = mandant ? `${mandant.nachname ?? ''}, ${mandant.vorname ?? ''}` : '–';
        const status = vorgang_status.find((s) => s.value === v.status);
        const ueberfaellig = ansicht === 'faellig' && tag < heute && v.status !== 'geschlossen';

        return (
            <button
                className={`${styles.eintrag} ${ueberfaellig ? styles.ueberfaellig : ''}`}
                key={v.id}
                onClick={() => oeffnen(v)}
                style={{ backgroundColor: ueberfaellig ? 'var(--error-bg)' : status?.bg, borderLeftColor: ueberfaellig ? 'var(--error-text)' : status?.color ?? '#c4c4c4' }}
                title={[v.titel, name, status?.label].filter(Boolean).join(' · ')}
                type="button"
            >
                <span className={styles.eintragTitel}>{v.titel}</span>
                <span className={styles.eintragName}>{name}</span>
            </button>
        );
    };

    const taskStatus = vorgang_status.find((s) => s.value == selectedVorgang?.status);

    return (
        <>
            <Dialog header="Vorgang" onHide={() => setVisible(false)} style={{ maxWidth: 400 }} visible={visible}>
                {selectedVorgang &&
                    <Column gap={24}>
                        <Grid columns={2} gap={24}>
                            <DetailField label="Titel" value={selectedVorgang.titel || ''} />
                            <DetailField label="Status" value={<StatusTag bg={taskStatus?.bg || 'blue'} color={taskStatus?.color || 'white'} label={taskStatus?.label || ''} />} />

                            <DetailField label="Fällig bis" value={formatDate(selectedVorgang.due_date)} />

                        </Grid>
                        <DetailField label="Beschreibung" value={selectedVorgang.beschreibung || ''} />
                        <Button label="Zum Vorgang" link={`/${linkPrefix}/vorgaenge/${selectedVorgang.id}`} />
                    </Column>
                }
            </Dialog>
            <div className={styles.wrapper}>
                <Row alignItems="center" justifyContent="space-between">
                    <Row alignItems="center" gap={8} width="fit-content">
                        <button aria-label="Vorheriger Monat" className={styles.navButton} onClick={() => monatWechseln(-1)} type="button">
                            <ChevronLeft size={18} />
                        </button>
                        <h2 className={styles.monatTitel}>{monatTitel}</h2>
                        <button aria-label="Nächster Monat" className={styles.navButton} onClick={() => monatWechseln(1)} type="button">
                            <ChevronRight size={18} />
                        </button>
                        <Button label="Heute" mode="tertiary" onClick={() => setMonat(new Date())} size="small" />
                    </Row>

                    <Row alignItems="center" gap={8} width="fit-content">
                        {ohneDatum > 0 && <span className="text-meta">{ohneDatum} offen ohne Fälligkeit</span>}
                        {showAnsichtToggle && (
                            <>
                                <Button
                                    label="Fälligkeit"
                                    mode={ansicht === 'faellig' ? 'secondary' : 'tertiary'}
                                    onClick={() => setAnsicht('faellig')}
                                    size="small"
                                />
                                <Button
                                    label="Erstellt am"
                                    mode={ansicht === 'erstellt' ? 'secondary' : 'tertiary'}
                                    onClick={() => setAnsicht('erstellt')}
                                    size="small"
                                />
                            </>
                        )}
                    </Row>
                </Row>
                <DividerBlock height={1} />
                <div className={styles.kalender}>
                    {WOCHENTAGE.map((t) => (
                        <div className={styles.wochentag} key={t}>
                            {t}
                        </div>
                    ))}

                    {tage.map((tag) => {
                        const key = tagKey(tag);
                        const eintraege = proTag.get(key) ?? [];
                        const imMonat = tag.getMonth() === monat.getMonth();

                        return (
                            <div
                                className={[styles.tag, !imMonat && styles.fremderMonat, key === heute && styles.heute]
                                    .filter(Boolean)
                                    .join(' ')}
                                key={key}
                            >
                                <span className={styles.tagNummer}>{tag.getDate()}</span>
                                <div className={styles.eintraege}>
                                    {eintraege.slice(0, maxProTag).map((v) => eventCard(v, key))}
                                    {eintraege.length > maxProTag && (
                                        <span className={styles.mehr}>+{eintraege.length - maxProTag} weitere</span>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </>

    );
}
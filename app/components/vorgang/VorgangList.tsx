"use client"

import { Vorgang } from "@/app/types/vorgang";
import styles from "./Vorgang.module.css";
import { UserAvatarOther } from "../UserAvatar";
import { User } from "@/app/types/Database";
import { useMemo, useRef, useState } from "react";
import DividerBlock from "../DividerBlock";
import { InputText } from "primereact/inputtext";
import StatusTag from "../status/StatusTag";
import { vorgang_status } from "@/app/constants/status/vorgaenge";
import Row from "../layout/Row";
import { ListFilter, Plus } from "lucide-react";
import { OverlayPanel } from "primereact/overlaypanel";
import CheckBox from "../inputs/checkbox/CheckBox";
import Column from "../layout/Column";
import { IconButton } from "../buttons/IconButton";

interface Props {
    onNew?: () => void;
    onSelect: (v: Vorgang) => void;
    users: User[];
    vorgaenge: Vorgang[];
}

const normalisieren = (s: string) =>
    s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');

// Zeitstempel für die Sortierung: zuletzt bearbeitet, sonst erstellt
const zeit = (v: Vorgang) => {
    const t = new Date((v.last_updated ?? v.created_at ?? 0) as string | number | Date).getTime();
    return Number.isNaN(t) ? 0 : t;
};

const einzeilig: React.CSSProperties = {
    display: 'block',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
};

export default function VorgangList({ onNew, onSelect, users, vorgaenge }: Props) {
    const [selectedVorgang, setSelectedVorgang] = useState<Vorgang | null>(null);
    const [search, setSearch] = useState('');
    // Leere Auswahl = alle Status anzeigen
    const [statusFilter, setStatusFilter] = useState<string[]>([]);
    const filterOp = useRef<OverlayPanel | null>(null);

    const statusUmschalten = (wert: string, an: boolean) =>
        setStatusFilter((prev) => (an ? [...prev, wert] : prev.filter((x) => x !== wert)));

    // Anzahl je Status für die Anzeige im Filter
    const anzahl = useMemo(() => {
        const m = new Map<string, number>();
        vorgaenge.forEach((v) => m.set(String(v.status), (m.get(String(v.status)) ?? 0) + 1));
        return m;
    }, [vorgaenge]);

    const userMap = useMemo(() => new Map(users.map((u) => [Number(u.id), u])), [users]);

    // FILTER + SORTIERUNG
    const liste = useMemo(() => {
        const begriffe = normalisieren(search.trim()).split(/\s+/).filter(Boolean);

        const nachStatus = statusFilter.length
            ? vorgaenge.filter((v) => statusFilter.includes(String(v.status)))
            : vorgaenge;

        const gefiltert = begriffe.length
            ? nachStatus.filter((v) => {
                const u = userMap.get(Number(v.user));
                const text = normalisieren(
                    [v.titel, v.beschreibung, u?.vorname, u?.nachname, u?.email].filter(Boolean).join(' ')
                );
                return begriffe.every((b) => text.includes(b));
            })
            : nachStatus;

        return [...gefiltert].sort((a, b) => zeit(b) - zeit(a));
    }, [vorgaenge, search, statusFilter, userMap]);

    // ACTIONS
    const select = (v: Vorgang) => {
        setSelectedVorgang(v);
        onSelect(v);
    };

    // TEMPLATES
    const itemTemplate = (v: Vorgang) => {
        const selected = selectedVorgang?.id === v.id;
        const status = vorgang_status.find((s) => s.value == v.status);
        const user = userMap.get(Number(v.user));

        return (
            <div className={selected ? `${styles.vorgangBoxActive} ${styles.vorgangBox}` : styles.vorgangBox} onClick={() => select(v)}>
                <div style={{ flexShrink: 0 }}>
                    <UserAvatarOther fontSize={10} user={user} width={30} />
                </div>
                <div style={{ display: 'flex', flex: 1, flexDirection: 'column', minWidth: 0 }}>
                    <div style={{ alignItems: 'center', display: 'flex', gap: 8, justifyContent: 'space-between', minWidth: 0 }}>
                        <span style={{ ...einzeilig, fontSize: 13, fontWeight: 'bold', minWidth: 0 }}>
                            {user?.vorname} {user?.nachname}
                        </span>
                        <div style={{ flexShrink: 0 }}>
                            <StatusTag
                                bg={status?.bg || 'var(--neutral-bg)'}
                                color={status?.color || 'var(--neutral-text)'}
                                label={status?.label || ''}
                                size="small"
                            />
                        </div>
                    </div>
                    <DividerBlock height={0.1} />
                    <span style={{ ...einzeilig, color: 'var(--text-tertiary)', fontSize: 10 }} title={v.beschreibung ?? ''}>
                        {v.beschreibung}
                    </span>
                </div>
            </div>
        );
    };

    return (
        <div
            style={{
                background: 'var(--background-container)',
                border: '1px solid var(--border-color)',
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                maxHeight: 'calc(100vh - 32px)', // falls das Elternelement keine feste Höhe hat
                maxWidth: 350,
                overflow: 'hidden',
                width: '100%',
            }}
        >
            {/* Kopf: bleibt stehen */}
            <div
                style={{
                    borderBottom: '1px solid var(--border-color)',
                    display: 'flex',
                    flexDirection: 'column',
                    flexShrink: 0,
                    gap: 16,
                    padding: 16,
                }}
            >
                <Row alignItems="center" justifyContent="space-between">
                    <h1>Vorgänge</h1>
                    <Row alignItems="center" gap={4}>
                        <div style={{ position: 'relative' }}>
                            <IconButton
                                bg={statusFilter.length ? 'color-mix(in srgb, var(--primary) 15%, transparent)' : undefined}
                                color={statusFilter.length ? 'var(--primary)' : undefined}
                                icon={ListFilter}
                                onClick={(e) => filterOp.current?.toggle(e)}
                            />
                            {statusFilter.length > 0 && (
                                <span
                                    style={{
                                        background: 'var(--primary)',
                                        borderRadius: 100,
                                        color: 'var(--primary-contrast, #fff)',
                                        fontSize: 9,
                                        fontWeight: 700,
                                        lineHeight: '14px',
                                        minWidth: 14,
                                        pointerEvents: 'none',
                                        position: 'absolute',
                                        right: -4,
                                        textAlign: 'center',
                                        top: -4,
                                    }}
                                >
                                    {statusFilter.length}
                                </span>
                            )}
                        </div>
                        <IconButton icon={Plus} onClick={onNew} />
                    </Row>
                </Row>
                <OverlayPanel ref={filterOp}>
                    <Column gap={12}>
                        <span style={{ fontSize: 12, fontWeight: 700 }}>Nach Status filtern</span>
                        {vorgang_status.map((st) => (
                            <Row alignItems="center" gap={16} justifyContent="space-between" key={st.value}>
                                <CheckBox
                                    checked={statusFilter.includes(st.value)}
                                    label={st.label}
                                    onCheck={(an) => statusUmschalten(st.value, an)}
                                />
                                <span className="text-meta">{anzahl.get(st.value) ?? 0}</span>
                            </Row>
                        ))}
                        {statusFilter.length > 0 && (
                            <span
                                onClick={() => setStatusFilter([])}
                                style={{ color: 'var(--primary)', cursor: 'pointer', fontSize: 12 }}
                            >
                                Filter zurücksetzen
                            </span>
                        )}
                    </Column>
                </OverlayPanel>
                <InputText
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Titel, Beschreibung oder Mandant"
                    style={{ width: '100%' }}
                    type="search"
                    value={search}
                />
            </div>

            {/* Liste: scrollt */}
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
                {liste.length ? (
                    liste.map((v) => <div key={v.id}>{itemTemplate(v)}</div>)
                ) : (
                    <p className="text-meta" style={{ padding: 16 }}>
                        {search || statusFilter.length ? 'Keine Vorgänge gefunden.' : 'Noch keine Vorgänge.'}
                    </p>
                )}
            </div>
        </div>
    );
}
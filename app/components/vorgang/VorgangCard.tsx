import Link from "next/link";
import styles from "./Vorgang.module.css";
import { Vorgang } from "@/app/types/vorgang";
import StatusTag from "../status/StatusTag";
import { vorgang_status } from "@/app/constants/status/vorgaenge";
import { formatDate } from "@/app/utils/formats";

interface Props {
    level: 'admin' | 'agentur' | 'dashboard';
    vorgang: Vorgang;
}

// Vorher: alte Statusliste → bei „neu“/„in_bearbeitung“/„geschlossen“ wurde nichts angezeigt,
// und der Link zeigte auf /<bereich>/vorgang/… (gibt es nicht).
const STATUS_EXTRA: Record<string, string> = { wiedervorlage: 'Wiedervorlage' };

export default function VorgangCard({ level, vorgang }: Props) {
    const status = vorgang_status.find((s) => s.value == vorgang.status);
    const label = status?.label ?? STATUS_EXTRA[String(vorgang.status)] ?? String(vorgang.status ?? '–');

    return (
        <Link
            className={styles.vorgangCard}
            href={`/${level}/vorgaenge/${vorgang.id}`}
            style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 16, textDecoration: 'none', color: 'inherit' }}
        >
            <div style={{ alignItems: 'center', display: 'flex', gap: 12, justifyContent: 'space-between' }}>
                <h2 style={{ margin: 0 }}>{vorgang.titel || 'Ohne Titel'}</h2>
                <StatusTag
                    bg={status?.bg || 'var(--neutral-bg)'}
                    color={status?.color || 'var(--neutral-text)'}
                    label={label}
                />
            </div>
            {vorgang.beschreibung && (
                <span className="text-s" style={{ color: 'var(--text-tertiary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {vorgang.beschreibung}
                </span>
            )}
            <span className="text-meta">
                Erstellt am {formatDate(vorgang.created_at)}
                {vorgang.due_date ? ` · Frist ${formatDate(vorgang.due_date)}` : ''}
            </span>
        </Link>
    );
}

import { ticket_status } from "@/app/constants/Constants";
import { User } from "@/app/types/Database";
import { Vorgang } from "@/app/types/vorgang";
import { Column } from "primereact/column";
import { DataTable } from "primereact/datatable";
import Tag from "../tag/Tag";
import { useRouter } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import Row from "../layout/Row";
import { formatDate, parseDate } from '@/app/utils/formats';

interface Props {
    limit?: number;
    mode?: 'short' | 'detailed';
    role?: string;
    users: User[];
    vorgaenge: Vorgang[];
}

const WARN_DAYS = 7;

const formatDeadline = (date: Date) => {
    const sameYear = date.getFullYear() === new Date().getFullYear();
    return date
        .toLocaleDateString('de-DE', {
            day: '2-digit',
            month: 'short',
            ...(sameYear ? {} : { year: 'numeric' }),
        })
        .replace('.', '. ')
        .replace(/\.\s*$/, '')
        .replace(/\s+/g, ' ')
        .trim();
};

export default function VorgangTable({ limit, mode = 'detailed', role = 'agentur', users, vorgaenge }: Props) {
    const router = useRouter();

    const list = limit ? vorgaenge.slice(0, limit) : vorgaenge;

    // TEMPLATES
    const deadlineTemplate = (rowData: Vorgang) => {
        if (!rowData.due_date) return <span className="deadline deadline--empty">–</span>;

        const date = parseDate(rowData.due_date); // Kalendertag, nicht verschoben
        if (!date) return <span className="deadline deadline--empty">–</span>;

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const daysLeft = Math.ceil((date.getTime() - today.getTime()) / 86_400_000);
        const urgent = daysLeft <= WARN_DAYS;

        return (
            <span
                className={`deadline ${urgent ? 'deadline--urgent' : ''}`}
                title={formatDate(rowData.due_date)}
            >
                {formatDeadline(date)}
            </span>
        );
    };

    const statusTemplate = (rowData: Vorgang) => {
        const status = ticket_status.find((t) => t.value == rowData.status);
        if (!status) return null;
        return <Tag label={status.label} />;
    };

    const titleTemplate = (rowData: Vorgang) => {
        return <span style={{ textOverflow: 'ellipsis' }}>{rowData.titel || ''}</span>
    }

    const userTemplate = (rowData: Vorgang) => {
        const user = users.find((u) => u.id == rowData.user);
        if (!user) return <span>–</span>;
        return <span style={{ textOverflow: 'ellipsis' }}>{user.nachname}, {user.vorname}</span>;
    }

    const deadlineColumn = (
        <Column
            body={deadlineTemplate}
            field="deadline"
            header="Fällig bis"
            sortable
            align="right"
            alignHeader="right"
            style={{ width: 160 }}
        />
    );

    // ACTIONS
    const select = (v: Vorgang) => {
        router.push(`/${role}/vorgaenge/${v.id}`)
    }

    if (mode === 'short') return (
        <DataTable onRowClick={(v) => select(v.data as Vorgang)} rows={10} value={vorgaenge}>
            <Column body={titleTemplate} header="Vorgang" style={{ width: "20%" }} />
            <Column body={userTemplate} header="Mandant" style={{ width: "30%" }} />
            {deadlineColumn}
        </DataTable>
    );

    return (
        <DataTable onRowClick={(v) => select(v.data as Vorgang)} value={list}>
            <Column body={titleTemplate} header="Vorgang" style={{ width: "20%" }} />
            <Column body={userTemplate} header="Mandant" />
            <Column body={statusTemplate} field="status" header="Status" style={{ width: 80 }} />
            {deadlineColumn}
        </DataTable>
    );
}
import { Rechnung } from "@/app/types/rechnung/Rechnungen";
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { formatCurrency, formatDate } from "@/app/utils/formats";
import StatusTag from "../status/StatusTag";
import { useRouter } from "next/navigation";
import { useState } from "react";
import FloatingContainer from "../layout/FloatingContainer";
import Button from "../buttons/Button";
import DividerBlock from "../DividerBlock";
import { deleteInvoice, updateInvoice } from "@/app/actions/documents/rechnungen";
import { IconButton } from "../buttons/IconButton";
import { Pencil, Trash } from "lucide-react";
import Row from "../layout/Row";
import { Dialog } from "primereact/dialog";
import LayoutColumn from "../layout/Column";
import { rechnungsstatus } from "@/app/constants/status/invoices";
import { SelectLabel } from "../inputs/select/SelectLabel";

interface Props {
    emptyMessage?: string;
    onDelete?: () => void;
    onSuccess?: () => void;
    rechnungen: Rechnung[];
    role?: string;
}

export default function RechnungTable({ emptyMessage = "Keine Rechungen gefunden", onDelete, onSuccess, rechnungen, role = "agentur" }: Props) {
    const router = useRouter();

    // SELECTIONS
    const [selectedInvoice, setSelectedInvoice] = useState<Rechnung | null>(null);
    const [selectedInvoices, setSelectedInvoices] = useState<Rechnung[]>([]);
    const [selectedStatus, setSelectedStatus] = useState('open');

    // STATES
    const [deleting, setDeleting] = useState(false);
    const [visible, setVisible] = useState(false);

    // TEMPLATES
    const actionTemplate = (rowData: Rechnung) => {
        return (
            <Row gap={4}>
                <IconButton icon={Pencil} onClick={() => selectInvoice(rowData)} />
                <IconButton icon={Trash} onClick={() => markForDelete(rowData)} />
            </Row>
        )
    }

    const deadlineTemplate = (rowData: Rechnung) => {
        if (!rowData.bezahlziel) return <span>–</span>
        return (
            <span>{formatDate(rowData.bezahlziel)}</span>
        )
    }

    const statusTemplate = (rowData: Rechnung) => {
        const status = rechnungsstatus.find((i) => i.value == rowData.status);
        if (!status) return <span>–</span>
        return (
            <StatusTag bg={status.bg || 'blue'} color={status.color || 'white'} label={status?.label} />
        )
    }

    // ACTIONS
    const invoiceDelete = async () => {
        if (!selectedInvoice) return;
        setDeleting(true);
        await deleteInvoice(selectedInvoice.id);
        setDeleting(false);
        setVisible(false);
        onDelete!();
    }

    const markAsPaid = async () => {
        if (selectedInvoices.length == 0) return;
        // erst alle speichern, dann neu laden – sonst lädt die Liste den alten Stand
        await Promise.all(selectedInvoices.map((i) => updateInvoice({ status: selectedStatus }, i.id)));
        setSelectedInvoices([]);
        onSuccess?.();
    }

    const markForDelete = (i: Rechnung) => {
        setSelectedInvoice(i);
        setVisible(true);
    }

    const selectInvoice = (rowData: Rechnung) => {
        if (role == 'admin') router.push(`/admin/rechnungen/${rowData.id}`)
        if (role == 'client') router.push(`/dashboard/finanzen/einnahmen/${rowData.id}`);
    };

    return (
        <>
            <Dialog header="Rechnung löschen" onHide={() => setVisible(false)} style={{ maxWidth: 480 }} visible={visible}>
                <LayoutColumn gap={16}>
                    <span>Bist du sicher, dass du die Rechnung löschen möchtest? Das kann nicht rückgängig gemacht werden!</span>
                    <Button label="Löschen" onClick={invoiceDelete} />
                </LayoutColumn>
            </Dialog>
            {selectedInvoices.length >= 1 &&
                <FloatingContainer minWidth={250}>
                    <span className="text-meta">{selectedInvoices.length} Rechnung(en) ausgewählt</span>
                    <DividerBlock height={0.5} />
                    <Row alignItems="center" gap={4}>
                        <SelectLabel onChange={setSelectedStatus} options={rechnungsstatus} value={selectedStatus} />
                        <Button label="Aktualisieren" onClick={markAsPaid} size="small" />
                    </Row>
                </FloatingContainer>
            }
            <DataTable emptyMessage={emptyMessage} onSelectionChange={(e) => setSelectedInvoices(e.value as Rechnung[])} selection={selectedInvoices} selectionMode="checkbox" sortField="rechnungsdatum" sortOrder={-1} value={rechnungen} >
                <Column selectionMode="multiple" headerStyle={{ width: '3rem' }}></Column>
                <Column field="rechnungsnummer" header="#" sortable sortField="rechnungsnummer" style={{ width: 150 }} />
                <Column field="empfaenger" header="Empfänger" bodyStyle={{ fontWeight: 600 }} />
                <Column body={(rowData: Rechnung) => formatCurrency(rowData.betrag_gesamt)} header="Betrag" sortable sortField="betrag_gesamt" style={{ width: 120 }} />
                <Column body={(rowData: Rechnung) => formatDate(rowData.rechnungsdatum)} header="Datum" sortable sortField="rechnungsdatum" style={{ width: 120 }} />
                <Column body={deadlineTemplate} header="Zahlungsziel" sortable sortField="bezahlziel" style={{ width: 200 }} />
                <Column body={statusTemplate} header="Status" style={{ width: 120 }} />
                <Column body={actionTemplate} header="Aktionen" style={{ width: 120 }} />
            </DataTable>
        </>

    )
}
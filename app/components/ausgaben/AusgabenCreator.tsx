"use client"

import { Dialog } from "primereact/dialog";
import Row from "../layout/Row";
import { FileUploader } from "../forms/Uploaders";
import Grid from "../layout/Grid";
import { TextInputLabel } from "../forms/FormElements";
import { DatePicker } from "../forms/datepicker/DatePicker";
import { useState } from "react";
import Button from "../buttons/Button";
import { Plus } from "lucide-react";
import { SelectLabel } from "../inputs/select/SelectLabel";
import Column from "../layout/Column";
import NumberInputLabel from "../inputs/number/NumberInputLabel";
import { CurrencyInput } from "../forms/CurrencyInput";

const status_options = [
    {
        label: "Nicht bezahlt",
        value: "unpaid"
    },
    {
        label: "Bezahlt",
        value: "paid"
    }
]
export default function AusgabenCreator() {

    // INPUTS
    const [belegDatum, setBelegDatum] = useState<Date | null>(null);
    const [belegnr, setBelegnr] = useState('');
    const [beschreibung, setBeschreibung] = useState('');
    const [betragBrutto, setBetragBrutto] = useState(0);
    const [betragGesamt, setBetragGesamt] = useState(0);
    const [betragSteuern, setBetragSteuern] = useState(0);
    const [faelligkeit, setFaelligkeit] = useState<Date | null>(null);

    // SELECTIONS
    const [status, setStatus] = useState('unpaid')

    // STATES
    const [saving, setSaving] = useState(false);
    const [visible, setVisible] = useState(false);

    // CHECK
    const isValid = belegDatum && belegnr && betragBrutto && betragGesamt;

    // ACTIONS
    const saveAusgabe = async () => {
        if (!belegDatum) return;
        setSaving(true);
        try {
            const payload = {
                betrag_brutto: betragBrutto,
                betrag_gesamt: betragGesamt,
                betrag_steuern: betragSteuern,
                bezeichnung: beschreibung,
                datum: belegDatum,
            };
        } catch (err) {
            console.error(err);
        }
    }

    const uploadAusgabe = async () => { }

    return (
        <>
            <Dialog header="Neue Ausgabe erfassen" onHide={() => setVisible(false)} style={{ height: "90vh", width: "90vw" }} visible={visible}>
                <Row className="mobile-column" gap={32}>
                    <FileUploader label="Beleg hochladen oder hier ablegen" onUpload={uploadAusgabe} />
                    <Column gap={16} maxWidth={300}>
                        <TextInputLabel label="Beleg-Nr." onChange={setBelegnr} value={belegnr} />
                        <DatePicker label="Belegdatum" onChange={setBelegDatum} value={belegDatum} />
                        <DatePicker label="Fälligkeitsdatum" onChange={setFaelligkeit} value={faelligkeit} />
                        <TextInputLabel label="Beschreibung (optional)" onChange={setBeschreibung} value={beschreibung} />
                        <SelectLabel label="Status" onChange={setStatus} options={status_options} value={status} />
                        <CurrencyInput label="Betrag" onChange={setBetragGesamt} value={betragGesamt} />
                        <Button disabled={saving || !isValid} label="Beleg speichern" width="100%" />
                    </Column>
                </Row>
            </Dialog>
            <Button icon={Plus} label="Neuer Beleg" mode="secondary" onClick={() => setVisible(true)} size="small" />
        </>

    )
}
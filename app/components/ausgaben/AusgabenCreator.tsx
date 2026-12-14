"use client"

import { Dialog } from "primereact/dialog";
import { Toast } from "primereact/toast";
import { InputNumber } from "primereact/inputnumber";
import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, FileText, Plus, Upload, X } from "lucide-react";
import Row from "../layout/Row";
import Column from "../layout/Column";
import Button from "../buttons/Button";
import { TextInputLabel } from "../forms/FormElements";
import { DatePicker } from "../forms/datepicker/DatePicker";
import { SelectLabel } from "../inputs/select/SelectLabel";
import { CurrencyInput } from "../forms/CurrencyInput";
import { useAuth } from "@/app/context/AuthContext";
import { createClient } from "@/app/utils/supabase/client";
import { formatDate, toDateString } from "@/app/utils/formats";
import { ausgabeErstellen, wechselkursAbrufen } from "@/app/actions/ausgaben/erstellen";
import { WAEHRUNGEN } from "@/app/utils/ausgaben/waehrungen";
import { KONTO_OPTIONEN } from "@/app/constants/konten";
import { formatCurrency } from "@/app/utils/formats";
import { INTERVALL_OPTIONEN, Intervall, wiederholungsDatum } from "@/app/utils/ausgaben/wiederholung";

const BUCKET = 'uploads';
const MAX_MB = 20;

const STATUS_OPTIONEN = [
    { label: 'Offen', value: 'open' },
    { label: 'Bezahlt', value: 'paid' },
];

const STEUER_OPTIONEN = [
    { label: '19 % USt.', value: 0.19 },
    { label: '7 % USt.', value: 0.07 },
    { label: 'Ohne USt.', value: 0 },
];

const dateinameBereinigen = (name: string) =>
    name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9._-]/g, '_').slice(-120);

// Pfad im Bucket: Ordner = eigene Profil-ID (siehe Storage-RLS)
const belegPfadErzeugen = (profilId: number, datei: File) => {
    const name = datei.name || `foto-${Date.now()}.jpg`;
    return `${profilId}/ausgaben/${Date.now()}-${dateinameBereinigen(name)}`;
};

interface Props {
    onCreated?: () => void;
}

export default function AusgabenCreator({ onCreated }: Props) {
    const { userProfile } = useAuth();
    const toast = useRef<Toast | null>(null);
    const dateiRef = useRef<HTMLInputElement | null>(null);
    const kameraRef = useRef<HTMLInputElement | null>(null);

    // INPUTS
    const [belegDatum, setBelegDatum] = useState<Date | null>(new Date());
    const [belegnr, setBelegnr] = useState('');
    const [beschreibung, setBeschreibung] = useState('');
    const [betrag, setBetrag] = useState(0);
    const [datei, setDatei] = useState<File | null>(null);
    const [intervall, setIntervall] = useState<Intervall | ''>('');
    const [status, setStatus] = useState('open');
    const [steuersatz, setSteuersatz] = useState(0.19);
    const [waehrung, setWaehrung] = useState('EUR');
    const [konto, setKonto] = useState<string | null>(null);
    const [kursManuell, setKursManuell] = useState<number | null>(null);
    const [ezbKurs, setEzbKurs] = useState<{ kurs: number; datum: string } | null>(null);
    const [kursLaedt, setKursLaedt] = useState(false);

    // STATES
    const [fehler, setFehler] = useState('');
    const [mobil, setMobil] = useState(false);
    const [saving, setSaving] = useState(false);
    const [visible, setVisible] = useState(false);

    // Touch-Gerät → Kamera-Button anzeigen
    useEffect(() => {
        const mq = window.matchMedia('(pointer: coarse)');
        const pruefen = () => setMobil(mq.matches);
        pruefen();
        mq.addEventListener('change', pruefen);
        return () => mq.removeEventListener('change', pruefen);
    }, []);

    // Bildvorschau (URL wird beim Wechsel der Datei wieder freigegeben)
    const vorschau = useMemo(
        () => (datei && datei.type.startsWith('image/') ? URL.createObjectURL(datei) : null),
        [datei]
    );
    useEffect(() => () => {
        if (vorschau) URL.revokeObjectURL(vorschau);
    }, [vorschau]);

    // CHECK
    const datumText = toDateString(belegDatum);

    // EZB-Kurs laden, sobald Fremdwährung oder Datum sich ändern
    useEffect(() => {
        if (waehrung === 'EUR' || !datumText) return;
        let abgebrochen = false;
        const laden = async () => {
            setKursLaedt(true);
            const k = await wechselkursAbrufen(waehrung, datumText);
            if (abgebrochen) return;
            setEzbKurs(k);
            setKursLaedt(false);
        };
        laden();
        return () => {
            abgebrochen = true;
        };
    }, [waehrung, datumText]);

    const fremd = waehrung !== 'EUR';
    const kurs = fremd ? kursManuell ?? ezbKurs?.kurs ?? null : 1;
    const inEuro = kurs ? Math.round(betrag * kurs * 100) / 100 : null;
    const isValid = !!datumText && betrag > 0 && (!fremd || !!kurs);
    const naechste = intervall && datumText ? wiederholungsDatum(datumText, intervall, 1) : null;

    // ACTIONS
    const dateiWaehlen = (liste: FileList | null) => {
        const f = liste?.[0];
        if (!f) return;
        if (f.size > MAX_MB * 1024 * 1024) return setFehler(`Die Datei ist größer als ${MAX_MB} MB.`);
        if (!f.type.startsWith('image/') && f.type !== 'application/pdf') return setFehler('Bitte ein Foto oder eine PDF-Datei wählen.');
        setFehler('');
        setDatei(f);
    };

    const zuruecksetzen = () => {
        setBelegDatum(new Date());
        setBelegnr('');
        setBeschreibung('');
        setBetrag(0);
        setDatei(null);
        setFehler('');
        setIntervall('');
        setStatus('open');
        setSteuersatz(0.19);
        setWaehrung('EUR');
        setKonto(null);
        setKursManuell(null);
        setEzbKurs(null);
        if (dateiRef.current) dateiRef.current.value = '';
        if (kameraRef.current) kameraRef.current.value = '';
    };

    const schliessen = () => {
        setVisible(false);
        zuruecksetzen();
    };

    const saveAusgabe = async () => {
        if (!userProfile || !datumText) return;
        setSaving(true);
        setFehler('');

        // 1. Beleg direkt in den Storage laden (Ordner = eigene Profil-ID)
        let belegPfad: string | null = null;
        if (datei) {
            const pfad = belegPfadErzeugen(userProfile.id, datei);
            const { error } = await createClient().storage
                .from(BUCKET)
                .upload(pfad, datei, { contentType: datei.type || undefined });
            if (error) {
                console.error(error);
                setSaving(false);
                return setFehler('Der Beleg konnte nicht hochgeladen werden.');
            }
            belegPfad = pfad;
        }

        // 2. Ausgabe anlegen
        const res = await ausgabeErstellen({
            belegPfad,
            betragBrutto: betrag,
            bezeichnung: beschreibung,
            datum: datumText,
            intervall,
            konto,
            rechnungsnummer: belegnr,
            status,
            steuersatz,
            waehrung,
            wechselkurs: fremd ? kursManuell : null, // null → Server nimmt den EZB-Kurs
        });
        setSaving(false);

        if (res.error) return setFehler(res.error);

        toast.current?.show({
            severity: 'success',
            summary: 'Ausgabe gespeichert',
            detail: res.naechste ? `Wird automatisch wiederholt, nächste am ${formatDate(res.naechste)}.` : undefined,
            life: 4000,
        });
        schliessen();
        onCreated?.();
    };

    return (
        <>
            <Toast ref={toast} />
            <Dialog draggable={false} header="Neue Ausgabe erfassen" onHide={schliessen} style={{ maxWidth: 820, width: '95vw' }} visible={visible}>
                <Row className="mobile-column" gap={32}>
                    {/* BELEG */}
                    <div style={{ display: 'flex', flex: 1, flexDirection: 'column', gap: 12, minWidth: 0 }}>
                        <label>Beleg (optional)</label>
                        {datei ? (
                            <div style={{ border: '1px solid var(--border-color)', borderRadius: 8, padding: 12 }}>
                                {vorschau ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img alt="Vorschau des Belegs" src={vorschau} style={{ borderRadius: 6, maxHeight: 320, objectFit: 'contain', width: '100%' }} />
                                ) : (
                                    <Row alignItems="center" gap={8}>
                                        <FileText size={20} />
                                        <span style={{ overflowWrap: 'anywhere' }}>{datei.name}</span>
                                    </Row>
                                )}
                                <div style={{ marginTop: 8 }}>
                                    <Button icon={X} label="Entfernen" mode="tertiary" onClick={() => setDatei(null)} size="small" />
                                </div>
                            </div>
                        ) : (
                            <div
                                onClick={() => dateiRef.current?.click()}
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    dateiWaehlen(e.dataTransfer.files);
                                }}
                                style={{ alignItems: 'center', border: '2px dashed var(--border-color)', borderRadius: 12, cursor: 'pointer', display: 'flex', flexDirection: 'column', padding: 32, textAlign: 'center' }}
                            >
                                <Upload size={24} />
                                <p style={{ margin: '8px 0 4px' }}>{mobil ? 'Datei auswählen' : 'Beleg hierher ziehen oder klicken'}</p>
                                <span className="text-meta">Foto oder PDF · max. {MAX_MB} MB</span>
                            </div>
                        )}

                        {mobil && !datei && (
                            <Button icon={Camera} label="Foto aufnehmen" mode="secondary" onClick={() => kameraRef.current?.click()} width="100%" />
                        )}

                        <input accept="image/*,application/pdf" hidden onChange={(e) => dateiWaehlen(e.target.files)} ref={dateiRef} type="file" />
                        {/* capture="environment" öffnet auf Smartphones direkt die Rückkamera */}
                        <input accept="image/*" capture="environment" hidden onChange={(e) => dateiWaehlen(e.target.files)} ref={kameraRef} type="file" />
                    </div>

                    {/* ANGABEN */}
                    <div style={{ display: 'flex', flex: 1, flexDirection: 'column', gap: 16, maxWidth: mobil ? 'none' : 340, minWidth: 0 }}>
                        <TextInputLabel label="Beschreibung" onChange={setBeschreibung} value={beschreibung} />
                        <TextInputLabel label="Beleg-Nr. (optional)" onChange={setBelegnr} value={belegnr} />
                        <SelectLabel
                            filter
                            label="Kategorie (Konto)"
                            onChange={(v) => setKonto(v ?? null)}
                            options={KONTO_OPTIONEN}
                            placeholder="z. B. 0027 oder Software suchen"
                            value={konto}
                        />
                        <DatePicker label="Belegdatum" onChange={setBelegDatum} value={belegDatum} />
                        <Row gap={8}>
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <CurrencyInput currency={waehrung} label="Betrag (brutto)" onChange={setBetrag} value={betrag} />
                            </div>
                            <div style={{ width: 130 }}>
                                <SelectLabel
                                    filter
                                    label="Währung"
                                    onChange={(v) => {
                                        setWaehrung(v);
                                        setKursManuell(null);
                                        setEzbKurs(null);
                                    }}
                                    options={WAEHRUNGEN}
                                    value={waehrung}
                                />
                            </div>
                        </Row>
                        {fremd && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                <label>Wechselkurs (1 {waehrung} = … EUR)</label>
                                <InputNumber
                                    locale="de-DE"
                                    maxFractionDigits={6}
                                    minFractionDigits={4}
                                    onValueChange={(e) => setKursManuell(e.value ?? null)}
                                    placeholder={kursLaedt ? 'Wird geladen …' : 'Kurs eingeben'}
                                    value={kurs}
                                />
                                <span className="text-meta">
                                    {kursManuell != null
                                        ? 'Eigener Kurs (z. B. laut Kontoauszug).'
                                        : ezbKurs
                                          ? `EZB-Referenzkurs vom ${formatDate(ezbKurs.datum)}.`
                                          : kursLaedt
                                            ? 'EZB-Kurs wird geladen …'
                                            : 'Kein EZB-Kurs gefunden – bitte manuell eintragen.'}
                                    {inEuro != null && betrag > 0 && ` Entspricht ${formatCurrency(inEuro)}.`}
                                </span>
                            </div>
                        )}
                        <SelectLabel label="Umsatzsteuer" onChange={setSteuersatz} options={STEUER_OPTIONEN} value={steuersatz} />
                        <SelectLabel label="Status" onChange={setStatus} options={STATUS_OPTIONEN} value={status} />
                        <Column gap={4}>
                            <SelectLabel label="Wiederholung" onChange={(v) => setIntervall(v ?? '')} options={INTERVALL_OPTIONEN} value={intervall} />
                            {naechste && (
                                <span className="text-meta">Wird automatisch erneut angelegt, zuerst am {formatDate(naechste)}.</span>
                            )}
                        </Column>
                        {fehler && <span style={{ color: '#b42318' }}>{fehler}</span>}
                        <Button
                            disabled={saving || !isValid}
                            label={saving ? 'Wird gespeichert …' : 'Ausgabe speichern'}
                            onClick={saveAusgabe}
                            width="100%"
                        />
                    </div>
                </Row>
            </Dialog>
            <Button icon={Plus} label="Neue Ausgabe" mode="secondary" onClick={() => setVisible(true)} size="small" />
        </>
    );
}

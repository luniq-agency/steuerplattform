'use client';

import { useRouter } from 'next/navigation';
import { useAuth } from '@/app/context/AuthContext';
import { User } from '@/app/types/Database';
import DividerBlock from '@/app/components/DividerBlock';
import { Rechnung } from '@/app/types/rechnung/Rechnungen';
import Row from '@/app/components/layout/Row';
import Button from '@/app/components/buttons/Button';
import { IconButton } from '@/app/components/buttons/IconButton';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import Link from 'next/link';
import Grid from '@/app/components/layout/Grid';
import StatCard from '@/app/components/cards/StatCard';
import RechnungTable from '@/app/components/invoices/RechnungTable';
import SearchBox from '@/app/components/forms/SearchBox';
import { SelectLabel } from '@/app/components/inputs/select/SelectLabel';
import { Calendar } from 'primereact/calendar';
import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { invoice_status, job_categories } from '@/app/constants/Constants';
import { rechnungsKennzahlen } from '@/app/utils/rechnungen/chart';
import { vergleiche } from '@/app/utils/vergleich';
import { zielFuerRolle } from '@/app/utils/roles';
import { Toast } from 'primereact/toast';
import { invoicesLoadTeam } from '@/app/actions/invoice';
import { rechnungenMitStripeAbgleichen } from '@/app/actions/stripeAbgleich';
import FloatingContainer from '@/app/components/layout/FloatingContainer';
import { saveInvoice, type InvoiceInput } from '@/app/actions/rechnung';
import type { TempPosten } from '@/app/types/rechnung/Rechnungen';
import { toDateString } from '@/app/utils/formats';

const BERUF_OPTIONEN = [{ label: 'Alle Berufsstatus', value: '' }, ...job_categories];
const OHNE_ANGABE = 'Ohne Angabe';
const STATUS_OPTIONEN = [{ label: 'Alle Status', value: '' }, ...invoice_status];

const normalisieren = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');

// 'YYYY-MM' aus Date oder 'YYYY-MM-DD'
const monatKey = (d: Date | string) =>
  typeof d === 'string' ? d.slice(0, 7) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

const BEZAHLT = ['bezahlt', 'paid'];

// Team der ADVACT-Admins (Rechnungen werden darüber geladen)
const ADVACT_TEAM = 7;

// ---------- Testdaten (nur Entwicklung) ----------
const TEST_LEISTUNGEN = [
  { beschreibung: 'Erstellung Einkommensteuererklärung', einzelpreis: 249 },
  { beschreibung: 'Laufende Buchhaltung (Monat)', einzelpreis: 89 },
  { beschreibung: 'Beratungsgespräch (Stunde)', einzelpreis: 120 },
  { beschreibung: 'Prüfung Steuerbescheid', einzelpreis: 59 },
  { beschreibung: 'Lohnabrechnung pro Mitarbeiter', einzelpreis: 25 },
];

const zufall = <T,>(liste: T[]) => liste[Math.floor(Math.random() * liste.length)];
const runden = (n: number) => Math.round(n * 100) / 100;

interface Props {
  clients: User[];
  invoices?: Rechnung[];
}

export default function Rechnungen({ clients, invoices = [] }: Props) {
  const { userProfile } = useAuth();
  const router = useRouter();

  const isDev = process.env.NODE_ENV === 'development';

  // DATA
  const [rechnungen, setRechnungen] = useState<Rechnung[]>([]);

  // REFS
  const toast = useRef<Toast | null>(null);

  // FILTER
  const [berufFilter, setBerufFilter] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [monat, setMonat] = useState<Date | null>(new Date()); // null = alle Monate

  const monatVerschieben = (delta: number) =>
    setMonat((m) => {
      const basis = m ?? new Date();
      return new Date(basis.getFullYear(), basis.getMonth() + delta, 1);
    });

  // Kein Admin → in den eigenen Bereich
  useEffect(() => {
    if (userProfile && userProfile.rolle !== 'admin') router.replace(zielFuerRolle(userProfile.rolle));
  }, [userProfile, router]);

  const mandantMap = useMemo(() => new Map(clients.map((c) => [Number(c.id), c])), [clients]);
  const berufVon = useCallback(
    (r: Rechnung) => mandantMap.get(Number(r.mandant))?.berufsstatus || '',
    [mandantMap]
  );

  const data = rechnungen.length > 0 ? rechnungen : invoices;

  // 1. Monat
  const imMonat = useMemo(() => {
    if (!monat) return data;
    const key = monatKey(monat);
    return data.filter((r) => r.rechnungsdatum && monatKey(r.rechnungsdatum as Date | string) === key);
  }, [data, monat]);

  const imBeruf = useMemo(
    () => (berufFilter ? imMonat.filter((r) => berufVon(r) === berufFilter) : imMonat),
    [imMonat, berufFilter, berufVon]
  );

  // 2. Suche + Status
  const gefiltert = useMemo(() => {
    const begriff = normalisieren(search.trim());
    return imBeruf.filter((r) => {
      if (statusFilter && r.status !== statusFilter) return false;
      if (!begriff) return true;
      const m = mandantMap.get(Number(r.mandant));
      const text = normalisieren(
        [r.empfaenger, r.rechnungsnummer, m?.vorname, m?.nachname].filter(Boolean).join(' ')
      );
      return text.includes(begriff);
    });
  }, [imBeruf, search, statusFilter, mandantMap]);

  // STATISTIK (für den gewählten Monat bzw. alle)
  const stats = useMemo(() => {
    const summe = (liste: Rechnung[]) =>
      Math.round(liste.reduce((s, r) => s + (Number(r.betrag_gesamt) || 0), 0) * 100) / 100;
    const bezahlt = imBeruf.filter((r) => BEZAHLT.includes(String(r.status).toLowerCase()));
    const offen = imBeruf.filter((r) => !BEZAHLT.includes(String(r.status).toLowerCase()) && String(r.status) !== 'void');
    return {
      anzahl: imBeruf.length,
      gesamt: summe(imBeruf),
      bezahltAnzahl: bezahlt.length,
      bezahlt: summe(bezahlt),
      offenAnzahl: offen.length,
      offen: summe(offen),
    };
  }, [imBeruf]);

  const jeBerufsstatus = useMemo(() => {
    const label = (wert: string) => job_categories.find((j) => j.value === wert)?.label ?? OHNE_ANGABE;
    const gruppen = new Map<string, { wert: string; label: string; anzahl: number; summe: number; bezahlt: number }>();

    for (const r of imMonat) {
      const wert = berufVon(r);
      const g = gruppen.get(wert) ?? { wert, label: label(wert), anzahl: 0, summe: 0, bezahlt: 0 };
      const betrag = (Number(r.betrag_gesamt) || 0) * (r.kategorie === 'gutschrift' ? -1 : 1);
      g.anzahl++;
      g.summe += betrag;
      if (BEZAHLT.includes(String(r.status).toLowerCase())) g.bezahlt += betrag;
      gruppen.set(wert, g);
    }

    const gesamt = [...gruppen.values()].reduce((s, g) => s + g.summe, 0);
    return [...gruppen.values()]
      .map((g) => ({
        ...g,
        summe: Math.round(g.summe * 100) / 100,
        bezahlt: Math.round(g.bezahlt * 100) / 100,
        anteil: gesamt ? Math.round((g.summe / gesamt) * 1000) / 10 : 0, // in %
      }))
      .sort((a, b) => b.summe - a.summe);
  }, [imMonat, berufVon]);

  const jahr = (monat ?? new Date()).getFullYear();
  const jahresWerte = useMemo(
    () => rechnungsKennzahlen(berufFilter ? invoices.filter((r) => berufVon(r) === berufFilter) : invoices, jahr),
    [invoices, jahr, berufFilter, berufVon]
  );

  const filterAktiv = !!search || !!statusFilter || !!berufFilter;
  const resetFilter = () => {
    setSearch('');
    setStatusFilter('');
    setBerufFilter('');
  };

  // VERGLEICH: Vormonat (gleiche Berufsstatus-Filterung)
  const vormonat = useMemo(
    () => (monat ? new Date(monat.getFullYear(), monat.getMonth() - 1, 1) : null),
    [monat]
  );

  const statsVormonat = useMemo(() => {
    if (!vormonat) return null;
    const key = monatKey(vormonat);
    const liste = invoices.filter(
      (r) =>
        r.rechnungsdatum &&
        monatKey(r.rechnungsdatum as Date | string) === key &&
        (!berufFilter || berufVon(r) === berufFilter)
    );
    const summe = (l: Rechnung[]) =>
      Math.round(l.reduce((s, r) => s + (Number(r.betrag_gesamt) || 0), 0) * 100) / 100;
    return {
      gesamt: summe(liste),
      bezahlt: summe(liste.filter((r) => BEZAHLT.includes(String(r.status).toLowerCase()))),
      offen: summe(liste.filter((r) => !BEZAHLT.includes(String(r.status).toLowerCase()) && String(r.status) !== 'void')),
    };
  }, [invoices, berufFilter, berufVon, vormonat]);

  const vergleich = useMemo(() => {
    if (!statsVormonat || !vormonat) return null;
    const label = `vs. ${vormonat.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}`;
    return {
      gesamt: vergleiche(stats.gesamt, statsVormonat.gesamt, label),
      bezahlt: vergleiche(stats.bezahlt, statsVormonat.bezahlt, label),
      offen: vergleiche(stats.offen, statsVormonat.offen, label),
    };
  }, [stats, statsVormonat, vormonat]);

  // VERGLEICH
  const vergleichJahr = vergleiche(
    jahresWerte.umsatzJahr,
    jahresWerte.umsatzVorjahr,
    `vs. ${jahr - 1} (bis ${new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })})`
  );

  const zeitraum = monat ? monat.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }) : 'gesamt';

  // ACTIONS
  const [debugLaeuft, setDebugLaeuft] = useState(false);

  /** Legt eine Entwurfs-Rechnung mit zufälligen Posten im gewählten Monat an (nur Entwicklung). */
  const debugInvoice = async () => {
    if (!userProfile) return;
    setDebugLaeuft(true);
    try {
      // Mandant (falls vorhanden) mit Adresse als Empfänger
      const mandant = clients.length ? zufall(clients) : null;
      const empfaenger = mandant
        ? [mandant.vorname, mandant.nachname].filter(Boolean).join(' ') || mandant.firma || 'Testkunde'
        : 'Testkunde';

      // 1–3 zufällige Posten
      const anzahl = 1 + Math.floor(Math.random() * 3);
      const positions: TempPosten[] = Array.from({ length: anzahl }, (_, index) => {
        const leistung = zufall(TEST_LEISTUNGEN);
        const menge = 1 + Math.floor(Math.random() * 3);
        return {
          beschreibung: leistung.beschreibung,
          einzelpreis: leistung.einzelpreis,
          gesamtpreis: runden(leistung.einzelpreis * menge),
          id: crypto.randomUUID(),
          index,
          menge,
        };
      });

      const steuersatz = 0.19;
      const netto = runden(positions.reduce((s, p) => s + p.gesamtpreis, 0));
      const steuern = runden(netto * steuersatz);

      // Rechnungsdatum im gewählten Monat (heute, falls aktueller Monat)
      const heute = new Date();
      const basis = monat ?? heute;
      const gleicherMonat = basis.getFullYear() === heute.getFullYear() && basis.getMonth() === heute.getMonth();
      const rechnungsdatum = gleicherMonat ? heute : new Date(basis.getFullYear(), basis.getMonth(), 15);
      const bezahlziel = new Date(rechnungsdatum.getFullYear(), rechnungsdatum.getMonth(), rechnungsdatum.getDate() + 14);

      const stempel = `${toDateString(heute)?.replace(/-/g, '')}-${String(heute.getHours()).padStart(2, '0')}${String(heute.getMinutes()).padStart(2, '0')}${String(heute.getSeconds()).padStart(2, '0')}`;

      const invoice: InvoiceInput & { kategorie: string } = {
        betrag_gesamt: runden(netto + steuern),
        betrag_netto: netto,
        betrag_steuern: steuern,
        bezahlziel: toDateString(bezahlziel),
        created_by: userProfile.id,
        empfaenger,
        hausnummer: mandant?.hausnummer ?? '',
        kategorie: 'rechnung',
        kunde: null,
        land: 'Deutschland',
        mandant: mandant ? Number(mandant.id) : null,
        ort: mandant?.ort ?? '',
        plz: mandant?.plz ?? '',
        rechnungsdatum: toDateString(rechnungsdatum),
        rechnungsnummer: `TEST-${stempel}`,
        status: 'entwurf',
        steuersatz,
        strasse: mandant?.strasse ?? '',
        team: ADVACT_TEAM,
      };

      const res = await saveInvoice(invoice, positions);
      if (res.error) throw new Error(res.error);

      toast.current?.show({
        severity: 'success',
        summary: 'Testrechnung erstellt',
        detail: `${invoice.rechnungsnummer} · ${empfaenger} · ${invoice.betrag_gesamt.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' })}`,
      });
      setRechnungen(await invoicesLoadTeam(ADVACT_TEAM));
    } catch (err) {
      console.error('Testrechnung fehlgeschlagen:', err);
      toast.current?.show({
        severity: 'error',
        summary: 'Testrechnung nicht erstellt',
        detail: err instanceof Error ? err.message : 'Unbekannter Fehler',
      });
    } finally {
      setDebugLaeuft(false);
    }
  };

  const [abgleichLaeuft, setAbgleichLaeuft] = useState(false);

  /** Zahlungs- und Versandstatus aller Stripe-Rechnungen übernehmen */
  const stripeAbgleichen = async () => {
    setAbgleichLaeuft(true);
    try {
      const res = await rechnungenMitStripeAbgleichen();
      if (res.error) throw new Error(res.error);
      toast.current?.show({
        severity: 'success',
        summary: 'Mit Stripe abgeglichen',
        detail: `${res.importiert} neu importiert, ${res.geprueft} geprüft, ${res.aktualisiert} Zahlungsstatus und ${res.versendet} Versandstatus aktualisiert.`,
        life: 8000,
      });
      // Stripe-Rechnungen ohne passenden Mandanten: nicht raten, sondern anzeigen
      if (res.ohneMandant?.length) {
        toast.current?.show({
          severity: 'warn',
          summary: `${res.ohneMandant.length} Rechnung(en) ohne Mandant nicht importiert`,
          detail: res.ohneMandant.map((r) => `${r.nummer} (${r.kunde || r.email || 'unbekannt'})`).join(', ') +
            ' – bitte Mandant mit dieser E-Mail anlegen oder die Stripe-Kunden-ID beim Mandanten hinterlegen.',
          sticky: true,
        });
      }
      setRechnungen(await invoicesLoadTeam(ADVACT_TEAM));
    } catch (err) {
      toast.current?.show({ severity: 'error', summary: 'Abgleich fehlgeschlagen', detail: err instanceof Error ? err.message : 'Unbekannter Fehler' });
    } finally {
      setAbgleichLaeuft(false);
    }
  };

  const invoiceDeleted = async () => {
    toast.current?.show({
      severity: 'success',
      summary: 'Rechnungen aktualisiert',
      detail: 'Die Rechnungen wurde erfolgreich gelöscht.',
    });
    const invoiceRes = await invoicesLoadTeam(ADVACT_TEAM);
    setRechnungen(invoiceRes);
  }

  const successInvoices = async () => {
    toast.current?.show({
      severity: 'success',
      summary: 'Rechnungen aktualisiert',
      detail: 'Die Rechnungen wurden aktualisiert.',
    });
    const invoiceRes = await invoicesLoadTeam(ADVACT_TEAM);
    setRechnungen(invoiceRes);
  }

  if (!userProfile || userProfile.rolle !== 'admin') return null;

  return (
    <div className="page-content">
      <Toast ref={toast} />
      <Row alignItems="center" justifyContent="space-between">
        <h1>Einnahmen</h1>
        <Row alignItems="center" gap={8} width="fit-content">
          <IconButton icon={ChevronLeft} onClick={() => monatVerschieben(-1)} />
          <Calendar
            dateFormat="MM yy"
            locale="de"
            onChange={(e) => e.value && setMonat(e.value as Date)}
            placeholder="Alle Monate"
            value={monat}
            view="month"
          />
          <IconButton icon={ChevronRight} onClick={() => monatVerschieben(1)} />
          <Button
            label={monat ? 'Alle Monate' : 'Aktueller Monat'}
            mode="tertiary"
            onClick={() => setMonat(monat ? null : new Date())}
            size="small"
          />
          <Button
            disabled={abgleichLaeuft}
            label={abgleichLaeuft ? 'Wird abgeglichen …' : 'Mit Stripe abgleichen'}
            mode="tertiary"
            onClick={stripeAbgleichen}
            size="small"
          />
          <Link href="/admin/rechnungen/neu">
            <Button icon={Plus} label="Neue Rechnung" mode="secondary" size="small" />
          </Link>
        </Row>
      </Row>
      <DividerBlock height={1} />
      <Grid columns={4}>
        <StatCard header={`Einnahmen ${zeitraum} (${stats.anzahl})`} mode="currency" value={stats.gesamt} vergleich={vergleich?.gesamt} />
        <StatCard header={`Bezahlt (${stats.bezahltAnzahl})`} mode="currency" value={stats.bezahlt} vergleich={vergleich?.bezahlt} />
        <StatCard header={`Offen (${stats.offenAnzahl})`} mode="currency" umgekehrt value={stats.offen} vergleich={vergleich?.offen} />
        <StatCard header={`Einkommen ${jahr}`} mode="currency" value={jahresWerte.umsatzJahr} vergleich={vergleichJahr} />
      </Grid>
      <DividerBlock height={1} />
      <Row alignItems="end" gap={16}>
        <div style={{ flex: 1, maxWidth: 400 }}>
          <SearchBox maxWidth={400} onChange={setSearch} value={search} />
        </div>
        <div style={{ width: 240 }}>
          <SelectLabel onChange={setStatusFilter} options={STATUS_OPTIONEN} value={statusFilter} />
        </div>
        <div style={{ width: 240 }}>
          <SelectLabel onChange={setBerufFilter} options={BERUF_OPTIONEN} value={berufFilter} />
        </div>
        {filterAktiv && <Button label="Filter zurücksetzen" mode="tertiary" onClick={resetFilter} size="small" />}
      </Row>
      <DividerBlock height={1} />
      <RechnungTable onDelete={invoiceDeleted} onSuccess={successInvoices} rechnungen={gefiltert} role="admin" />
      {isDev &&
        <FloatingContainer>
          <Button
            disabled={debugLaeuft}
            label={debugLaeuft ? 'Wird erstellt …' : 'Testrechnung erstellen'}
            onClick={debugInvoice}
          />
        </FloatingContainer>
      }
    </div>
  );
}
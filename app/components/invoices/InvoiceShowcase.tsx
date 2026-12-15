// app/components/pdf/InvoicePDF.tsx
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';
import { Invoice, InvoiceItem, User } from '@/app/types/Database';
import { formatCurrency, formatDate } from '@/app/utils/formats';
import { Rechnung, Rechnungsposten, TempPosten } from '@/app/types/rechnung/Rechnungen';
import { Kunde } from '@/app/types/clients';
import { Team } from '@/app/types/teams';
import { getLandName, LAENDER_SORTIERT } from '@/app/constants/countries';

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 11, fontFamily: 'Helvetica' },
  header: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 32 },
  title: { fontSize: 32, fontWeight: 'bold', letterSpacing: -2 },
  section: { marginBottom: 16 },
  table: { marginTop: 16 },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
    borderColor: '#eee',
    paddingVertical: 6,
  },
  tableHeader: { backgroundColor: '#f4f7fe' },
  col1: { width: '5%' },
  col2: { width: '45%' },
  col3: { width: '15%' },
  col4: { width: '17%' },
  col5: { width: '18%', textAlign: 'right' },
  column: { display: 'flex', flexDirection: 'column' },
  divider: { height: 16 },
  paragraph: { marginBottom: 16 },
  paragraphNoSpacing: { marginBottom: 2 },
  paragraphNoSpacingBold: { fontWeight: 'bold' },
  row: { display: 'flex', flexDirection: 'row', gap: 2 },
  rowSpaceBetween: { display: 'flex', flexDirection: 'row', justifyContent: 'space-between', width: "100%" },
  textSection: { marginTop: 32 },
  totals: { marginTop: 16, alignItems: 'flex-end' },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: 220,
    paddingVertical: 3,
  },
  bold: { fontWeight: 'bold' },
});

// Text aus Teilen zusammensetzen, leere Teile weglassen (nie „undefined“ / „null“ im PDF)
const verbinden = (...teile: (string | number | null | undefined)[]) =>
  teile.filter((t) => t !== null && t !== undefined && String(t).trim() !== '').join(' ');

interface Props {
  // Partial: die Vorschau arbeitet mit noch nicht gespeicherten Formulardaten
  invoice: Partial<Rechnung>;
  items: Rechnungsposten[] | TempPosten[];
  kunde?: Kunde | null;
  mode: 'kunde' | 'user';
  net: number;
  tax: number;
  team?: Team;
  total: number;
  taxMultiplier?: number;
  user?: User;
}

export function InvoiceShowcase({
  invoice,
  items,
  kunde,
  mode,
  net,
  tax,
  team,
  total,
  taxMultiplier,
  user
}: Props) {
  // MODE
  const admin = mode == 'user';

  // RECHNUNGSEMPFÄNGER
  const anschrift = admin ? verbinden(user?.strasse, user?.hausnummer) : verbinden(kunde?.strasse, kunde?.hausnummer);
  const iban = (admin ? 'DE72100101238736048944' : team?.iban) || '–';
  const plz = admin ? verbinden(user?.plz, user?.ort) : verbinden(kunde?.plz, kunde?.ort);
  const name = (admin ? verbinden(user?.vorname, user?.nachname) || user?.firma : kunde?.name) || '';
  const ust = admin ? 'beantragt' : team?.ust || '';

  // RECHNUNGSSTELLER
  const adresse = admin ? 'Klaus-Groth-Straße 9' : verbinden(team?.anschrift_strasse, team?.anschrift_hausnummer);
  const email = (admin ? 'info@advact.de' : team?.team_email) || '';
  const firma = (admin ? 'ADVACT' : team?.team_name) || '';
  const kontoinhaber = (admin ? 'ADVACT' : team?.team_kontoinhaber || team?.team_name) || '–';
  const ort = admin ? 'Hannover' : verbinden(team?.anschrift_plz, team?.anschrift_ort);
  const telefon = (admin ? '' : team?.team_telefon) || '';
  const web = (admin ? 'https://advact.de' : team?.team_webseite) || '';

  // DATUM
  const date = invoice.rechnungsdatum ? formatDate(invoice.rechnungsdatum) : '–';

  // LAND
  const landCodeKunde = (admin ? 'de' : kunde?.land) || '';
  const landCodeSteller = (admin ? 'de' : team?.land ?? team?.land) || '';
  const showLand =
    !!landCodeKunde && !!landCodeSteller && landCodeKunde.toLowerCase() !== landCodeSteller.toLowerCase();
  const landKunde = getLandName(landCodeKunde);
  const landSteller = getLandName(landCodeSteller);

  // TAXES
  const satz = Number(invoice.steuersatz ?? taxMultiplier ?? 0) || 0;
  const prozent = Math.round(satz * 100);
  const taxLabel = satz > 0
    ? `Die Rechnung enthält die Umsatzsteuer in Höhe von ${prozent} %`
    : 'Die Rechnung enthält keine Umsatzsteuer (Steuerschuldnerschaft des Leistungsempfängers / Reverse-Charge-Verfahren)';
  const titel = invoice.kategorie === 'gutschrift' ? 'Gutschrift' : 'Rechnung';
  const liste = (items ?? []) as (Rechnungsposten | TempPosten)[];

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View style={{ alignItems: 'flex-start' }}>
            <Text style={styles.title}>{titel}</Text>
            <Text style={{ fontSize: 10, marginTop: 4 }}>{titel}snummer: {invoice.rechnungsnummer || '–'}</Text>
            <Text style={{ fontSize: 10 }}>{titel}sdatum: {date}</Text>
          </View>
        </View>

        {/* Recipient */}
        <View>
          <View style={styles.rowSpaceBetween}>
            <View style={{ width: "100%" }}>
              <Text style={{ fontSize: 9, color: '#888', marginBottom: 4 }}>RECHNUNGSEMPFÄNGER</Text>
              <Text style={styles.bold}>
                {name}
              </Text>
              <Text style={{ fontSize: 10 }}>{anschrift}</Text>
              <Text style={{ fontSize: 10 }}>{plz}</Text>
              {showLand && <Text style={{ fontSize: 10 }}>{landKunde}</Text>}
              {!!kunde?.ust && <Text style={{ fontSize: 10 }}>USt-IdNr.: {kunde.ust}</Text>}
            </View>
            <View style={{ alignItems: 'flex-end', width: "100%" }}>
              <Text style={{ fontSize: 9, color: '#888', marginBottom: 4 }}>RECHNUNGSSTELLER</Text>
              <Text style={styles.bold}>
                {firma}
              </Text>
              <Text style={{ fontSize: 10 }}>{adresse}</Text>
              <Text style={{ fontSize: 10 }}>{ort}</Text>
              {showLand && <Text style={{ fontSize: 10 }}>{landSteller}</Text>}
              {!!kunde && !!team?.ust && <Text style={{ fontSize: 10 }}>USt-IdNr.: {team.ust}</Text>}
            </View>
          </View>
        </View>

        <View style={{ height: 16 }} />

        {/* Table */}
        <View style={styles.table}>
          <View style={[styles.tableRow, styles.tableHeader]}>
            <Text style={styles.col1}>#</Text>
            <Text style={styles.col2}>Beschreibung</Text>
            <Text style={styles.col3}>Menge</Text>
            <Text style={styles.col4}>Einzelpreis</Text>
            <Text style={styles.col5}>Gesamt</Text>
          </View>
          {liste.map((item, i) => (
            <View key={String(item.id ?? i)} style={styles.tableRow}>
              <Text style={styles.col1}>{i + 1}</Text>
              <Text style={styles.col2}>{item.beschreibung || '–'}</Text>
              <Text style={styles.col3}>{String(item.menge ?? 0).replace('.', ',')}</Text>
              <Text style={styles.col4}>{formatCurrency(item.einzelpreis || 0)}</Text>
              <Text style={styles.col5}>{formatCurrency(item.gesamtpreis || 0)}</Text>
            </View>
          ))}
        </View>

        {/* Totals */}
        <View style={styles.totals}>
          <View style={styles.totalRow}>
            <Text>Netto</Text>
            <Text>{formatCurrency(net)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text>USt. ({prozent} %)</Text>
            <Text>{formatCurrency(tax)}</Text>
          </View>
          <View
            style={[
              styles.totalRow,
              { borderTopWidth: 1, borderColor: '#4b39ef', marginTop: 4, paddingTop: 4 },
            ]}
          >
            <Text style={styles.bold}>Gesamt</Text>
            <Text style={styles.bold}>{formatCurrency(total)}</Text>
          </View>
        </View>

        {/* Text */}
        <View style={styles.textSection}>
          <Text style={styles.paragraph}>
            {taxLabel}. Bitte überweisen Sie den
            Rechnungsbetrag bis zum {formatDate(invoice.bezahlziel)} an das untenstehende Konto.
          </Text>
          <View style={styles.row}>
            <Text style={styles.paragraphNoSpacingBold}>Kontoinhaber:</Text>
            <Text style={styles.paragraphNoSpacing}>{kontoinhaber}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.paragraphNoSpacingBold}>IBAN: </Text>
            <Text style={styles.paragraph}>{iban}</Text>
          </View>
          <Text style={styles.paragraph}>Mit freundlichen Grüßen</Text>
          <Text style={styles.paragraph}>{firma}</Text>
        </View>

        {/* FOOTER */}
        <View style={{ position: 'absolute', bottom: 40, left: 40, right: 40 }}>
          <View style={{ borderTopWidth: 0.5, borderColor: '#eee', paddingTop: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <View>
                <Text style={{ fontSize: 8, color: '#aaa' }}>{firma}</Text>
                <Text style={{ fontSize: 8, color: '#aaa' }}>{adresse}</Text>
                <Text style={{ fontSize: 8, color: '#aaa' }}>{ort}</Text>
              </View>
              <View style={{ alignItems: 'flex-start' }}>
                {!!telefon && <Text style={{ fontSize: 8, color: '#aaa' }}>Tel.: {telefon}</Text>}
                <Text style={{ fontSize: 8, color: '#aaa' }}>{email}</Text>
                <Text style={{ fontSize: 8, color: '#aaa' }}>{web}</Text>
              </View>
              <View style={{ alignItems: 'flex-start' }}>
                <Text style={{ fontSize: 8, color: '#aaa' }}>IBAN: {iban}</Text>
                {!!ust && <Text style={{ fontSize: 8, color: '#aaa' }}>USt-IdNr.: {ust}</Text>}
              </View>
            </View>
          </View>
        </View>
      </Page>
    </Document>
  );
}

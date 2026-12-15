// Einnahmen, Ausgaben und Gewinn vor Steuern (Einnahmen − Ausgaben) für einen Monat oder ein Jahr
import { Rechnung } from '@/app/types/rechnung/Rechnungen';
import { Beleg } from '@/app/utils/belege/types';

export type Ansicht = 'monat' | 'jahr';

export type FinanzKennzahlen = {
  einnahmen: number; // netto
  einnahmenAnzahl: number;
  ausgaben: number; // netto
  ausgabenAnzahl: number;
  gewinn: number; // Einnahmen − Ausgaben (vor Steuern)
};

type Series = { name: string; data: { x: string; y: number }[] };

// Entwürfe und stornierte Rechnungen zählen nicht
const IGNORIEREN = ['draft', 'entwurf', 'storniert', 'void'];

const runden = (n: number) => Math.round(n * 100) / 100;

// 'YYYY-MM-DD' aus Date oder String, ohne Zeitzonen-Verschiebung
const tag = (v: unknown): string | null => {
  if (!v) return null;
  if (v instanceof Date) {
    return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
  }
  const s = String(v).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
};

// Netto-Betrag; fehlt er, aus Brutto und Steuersatz zurückrechnen
const netto = (r: { betrag_netto?: number | null; betrag_gesamt?: number | null; betrag_brutto?: number | null; steuersatz?: number | null }) => {
  if (r.betrag_netto != null) return Number(r.betrag_netto) || 0;
  const brutto = Number(r.betrag_gesamt ?? r.betrag_brutto) || 0;
  return brutto / (1 + (Number(r.steuersatz) || 0));
};

const praefix = (ansicht: Ansicht, d: Date) =>
  ansicht === 'jahr' ? `${d.getFullYear()}` : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

function buchungen(rechnungen: Rechnung[], ausgaben: Beleg[]) {
  const ein = rechnungen
    .filter((r) => !IGNORIEREN.includes(String(r.status ?? '').toLowerCase()))
    .map((r) => ({
      datum: tag(r.rechnungsdatum),
      betrag: netto(r) * (r.kategorie === 'gutschrift' ? -1 : 1),
    }))
    .filter((b): b is { datum: string; betrag: number } => !!b.datum);

  const aus = ausgaben
    .map((a) => ({ datum: tag(a.datum), betrag: netto(a as Beleg & { steuersatz?: number }) }))
    .filter((b): b is { datum: string; betrag: number } => !!b.datum);

  return { ein, aus };
}

/** Summen für den Zeitraum, in dem `datum` liegt */
export function finanzKennzahlen(
  rechnungen: Rechnung[],
  ausgaben: Beleg[],
  ansicht: Ansicht,
  datum: Date
): FinanzKennzahlen {
  const p = praefix(ansicht, datum);
  const { ein, aus } = buchungen(rechnungen, ausgaben);
  const einImZeitraum = ein.filter((b) => b.datum.startsWith(p));
  const ausImZeitraum = aus.filter((b) => b.datum.startsWith(p));

  const einnahmen = runden(einImZeitraum.reduce((s, b) => s + b.betrag, 0));
  const ausgabenSumme = runden(ausImZeitraum.reduce((s, b) => s + b.betrag, 0));

  return {
    einnahmen,
    einnahmenAnzahl: einImZeitraum.length,
    ausgaben: ausgabenSumme,
    ausgabenAnzahl: ausImZeitraum.length,
    gewinn: runden(einnahmen - ausgabenSumme),
  };
}

/** Verlauf: im Monat pro Tag, im Jahr pro Monat */
export function finanzVerlauf(
  rechnungen: Rechnung[],
  ausgaben: Beleg[],
  ansicht: Ansicht,
  datum: Date
): Series[] {
  const jahr = datum.getFullYear();
  const monat = datum.getMonth();

  const punkte =
    ansicht === 'jahr'
      ? Array.from({ length: 12 }, (_, m) => ({
          key: `${jahr}-${String(m + 1).padStart(2, '0')}`,
          label: new Date(jahr, m, 1).toLocaleDateString('de-DE', { month: 'short' }),
        }))
      : Array.from({ length: new Date(jahr, monat + 1, 0).getDate() }, (_, i) => ({
          key: `${jahr}-${String(monat + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`,
          label: `${i + 1}.`,
        }));

  const index = new Map(punkte.map((p, i) => [p.key, i]));
  const ein = new Array(punkte.length).fill(0);
  const aus = new Array(punkte.length).fill(0);
  const laenge = ansicht === 'jahr' ? 7 : 10;

  const { ein: e, aus: a } = buchungen(rechnungen, ausgaben);
  for (const b of e) {
    const i = index.get(b.datum.slice(0, laenge));
    if (i !== undefined) ein[i] += b.betrag;
  }
  for (const b of a) {
    const i = index.get(b.datum.slice(0, laenge));
    if (i !== undefined) aus[i] += b.betrag;
  }

  const reihe = (name: string, werte: number[]): Series => ({
    name,
    data: punkte.map((p, i) => ({ x: p.label, y: runden(werte[i]) })),
  });

  return [
    reihe('Einnahmen', ein),
    reihe('Ausgaben', aus),
    reihe('Gewinn', ein.map((v, i) => v - aus[i])),
  ];
}

// ---------- Zeitzone: alle Anzeigen in deutscher Zeit ----------
export const ZEITZONE = 'Europe/Berlin';

const NUR_DATUM = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Kalendertag in deutscher Zeit als 'YYYY-MM-DD'.
 * - 'YYYY-MM-DD' (Datumsspalte) bleibt unverändert – ein Kalendertag hat keine Zeitzone
 * - Zeitstempel / Date werden in Europe/Berlin umgerechnet
 */
export function berlinTag(value?: string | Date | null): string | null {
  if (!value) return null;
  if (typeof value === 'string' && NUR_DATUM.test(value)) return value;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('sv-SE', { timeZone: ZEITZONE }).format(d); // sv-SE → YYYY-MM-DD
}

/** Heute in deutscher Zeit als 'YYYY-MM-DD' */
export const heuteBerlin = () => berlinTag(new Date())!;

/**
 * Wert als Kalendertag (lokales Date, 00:00) – für Datumsauswahl, Vergleiche und Fristen.
 * Ein reines Datum wird nie verschoben, ein Zeitstempel zählt zum deutschen Kalendertag.
 */
export const parseDate = (value?: string | Date | null): Date | null => {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const tag = berlinTag(value.length > 10 ? value : value.slice(0, 10));
  if (!tag) return null;
  const [y, m, d] = tag.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** Formatiert in deutscher Schreibweise und deutscher Zeit; reine Datumswerte werden nicht verschoben. */
function deutsch(value: string | Date | null | undefined, optionen: Intl.DateTimeFormatOptions) {
  if (!value) return '–';
  // Reines Datum: als Kalendertag behandeln (12:00 UTC, damit keine Zeitzone den Tag verschiebt)
  const d =
    typeof value === 'string' && NUR_DATUM.test(value)
      ? new Date(`${value}T12:00:00Z`)
      : value instanceof Date
        ? value
        : new Date(value);
  if (Number.isNaN(d.getTime())) return '–';
  const zone = typeof value === 'string' && NUR_DATUM.test(value) ? 'UTC' : ZEITZONE;
  return new Intl.DateTimeFormat('de-DE', { timeZone: zone, ...optionen }).format(d);
}

export function formatCurrency(number: number | null | undefined) {
  const formattedNumber = new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
  }).format(Number(number) || 0);

  return formattedNumber;
}

export function formatDate(str: string | Date | null | undefined) {
  return deutsch(str, { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function formatDateWithTime(str: string | Date | null | undefined) {
  if (!str) return '–';
  const tag = deutsch(str, { day: '2-digit', month: '2-digit', year: 'numeric' });
  if (tag === '–') return tag;
  // Reines Datum hat keine Uhrzeit
  if (typeof str === 'string' && NUR_DATUM.test(str)) return tag;
  return `${tag} | ${deutsch(str, { hour: '2-digit', minute: '2-digit' })}`;
}

/** Nur Uhrzeit in deutscher Zeit, z. B. „14:05“ */
export function formatTime(str: string | Date | null | undefined) {
  return deutsch(str, { hour: '2-digit', minute: '2-digit' });
}

export function formatDateMonthYear(str: string | Date | null | undefined) {
  return deutsch(str, { month: 'long', year: 'numeric' });
}

export function formatMonth(str: string | Date | null | undefined) {
  return deutsch(str, { month: 'long', year: 'numeric' });
}

export function formatYear(str: string | Date | null | undefined) {
  return deutsch(str, { year: 'numeric' });
}

export const monatKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export function stripHtml(html: string) {
  const formattedText = html?.replace(/<[^>]*>/g, '') ?? '';

  return formattedText;
}

/**
 * Für Datumsspalten in der Datenbank immer 'YYYY-MM-DD' speichern – nie ein Date-Objekt.
 * (Ein Date wird als UTC-Zeit gesendet: deutsche Mitternacht = 22/23 Uhr am Vortag → falscher Tag.)
 */
export const toDateString = (date?: Date | string | null): string | null => {
  const d = parseDate(date);
  if (!d) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

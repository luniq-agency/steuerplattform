// Gemeinsame Prüfungen für Mandanten (public.user) und Firmenkunden (public.kunde).
// Laufen im Browser (Meldung vor dem Speichern) UND auf dem Server (letzte Sicherung).
import { ibanFehler } from './iban';

const leer = (v: unknown) => v === null || v === undefined || String(v).trim() === '';

/** E-Mail-Adresse (bewusst pragmatisch: name@domain.tld, keine Leerzeichen) */
export function emailFehler(wert?: string | null): string | null {
  if (leer(wert)) return null;
  const v = String(wert).trim();
  if (v.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Die E-Mail-Adresse ist ungültig.';
  return null;
}

/**
 * Steuerliche Identifikationsnummer (Steuer-ID, 11 Ziffern).
 * Prüft Länge, erste Ziffer ≠ 0, Ziffernverteilung und Prüfziffer (ISO 7064 MOD 11,10).
 */
export function steuerIdFehler(wert?: string | null): string | null {
  if (leer(wert)) return null;
  const id = String(wert).replace(/\s+/g, '');
  if (!/^\d{11}$/.test(id)) return 'Die Steuer-ID besteht aus genau 11 Ziffern.';
  if (id[0] === '0') return 'Die Steuer-ID beginnt nicht mit 0.';

  // In den ersten 10 Ziffern kommt genau eine Ziffer doppelt oder dreifach vor
  const haeufigkeit = new Map<string, number>();
  for (const z of id.slice(0, 10)) haeufigkeit.set(z, (haeufigkeit.get(z) ?? 0) + 1);
  const mehrfach = [...haeufigkeit.values()].filter((n) => n > 1);
  if (mehrfach.length !== 1 || mehrfach[0] > 3) return 'Die Steuer-ID ist ungültig. Bitte auf Tippfehler prüfen.';

  let produkt = 10;
  for (const z of id.slice(0, 10)) {
    let summe = (Number(z) + produkt) % 10;
    if (summe === 0) summe = 10;
    produkt = (summe * 2) % 11;
  }
  let pruefziffer = 11 - produkt;
  if (pruefziffer === 10) pruefziffer = 0;
  if (pruefziffer !== Number(id[10])) return 'Die Steuer-ID ist ungültig (Prüfziffer stimmt nicht). Bitte auf Tippfehler prüfen.';
  return null;
}

/** Geburtsdatum: echtes Datum, nicht in der Zukunft, nicht vor 1900 */
export function geburtsdatumFehler(wert?: string | Date | null): string | null {
  if (leer(wert)) return null;
  const text = wert instanceof Date ? null : String(wert).slice(0, 10);
  const d = wert instanceof Date ? wert : /^\d{4}-\d{2}-\d{2}$/.test(text!) ? new Date(`${text}T12:00:00`) : new Date(String(wert));
  if (Number.isNaN(d.getTime())) return 'Das Geburtsdatum ist ungültig.';
  if (text) {
    const [j, m, t] = text.split('-').map(Number);
    if (d.getFullYear() !== j || d.getMonth() !== m - 1 || d.getDate() !== t) return 'Das Geburtsdatum ist ungültig.';
  }
  if (d > new Date()) return 'Das Geburtsdatum liegt in der Zukunft.';
  if (d.getFullYear() < 1900) return 'Das Geburtsdatum ist unplausibel.';
  return null;
}

type MandantDaten = {
  vorname?: unknown; nachname?: unknown; email?: unknown; steuer_id?: unknown;
  iban?: unknown; geburtsdatum?: unknown; kinder?: unknown;
};

/**
 * Prüft Mandanten-/Profildaten. Geprüft wird nur, was im Objekt steht (Teil-Updates bleiben möglich).
 * `neu`: beim Anlegen sind Vor- und Nachname Pflicht.
 */
export function mandantFehler(d: MandantDaten, { neu = false } = {}): string[] {
  const f: string[] = [];
  if ((neu || 'vorname' in d) && leer(d.vorname)) f.push('Vorname fehlt.');
  if ((neu || 'nachname' in d) && leer(d.nachname)) f.push('Nachname fehlt.');
  const e = emailFehler(d.email as string); if (e) f.push(e);
  const s = steuerIdFehler(d.steuer_id as string); if (s) f.push(s);
  const i = ibanFehler(d.iban as string); if (i) f.push(`IBAN: ${i}`);
  const g = geburtsdatumFehler(d.geburtsdatum as string); if (g) f.push(g);
  if ('kinder' in d && !leer(d.kinder) && (!Number.isInteger(Number(d.kinder)) || Number(d.kinder) < 0 || Number(d.kinder) > 30))
    f.push('Die Anzahl der Kinder ist ungültig.');
  return f;
}

/** Firmenkunde (für Rechnungen) */
export function kundeFehler(d: { name?: unknown; email?: unknown }, { neu = false } = {}): string[] {
  const f: string[] = [];
  if ((neu || 'name' in d) && leer(d.name)) f.push('Name des Kunden fehlt.');
  const e = emailFehler(d.email as string); if (e) f.push(e);
  return f;
}

/** Für den Server: wirft mit lesbarer Meldung */
export function pruefenOderWerfen(fehler: string[]) {
  if (fehler.length) throw new Error(`Bitte prüfen: ${fehler.join(' ')}`);
}

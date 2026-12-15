// IBAN-Prüfung nach ISO 13616: Länderlänge + Prüfziffer (Modulo 97).
// Läuft im Browser und auf dem Server.

// Länge je Land (SEPA-Raum und häufige weitere Länder)
const LAENGEN: Record<string, number> = {
  AD: 24, AE: 23, AL: 28, AT: 20, AZ: 28, BA: 20, BE: 16, BG: 22, BH: 22, BR: 29, BY: 28,
  CH: 21, CR: 22, CY: 28, CZ: 24, DE: 22, DK: 18, DO: 28, EE: 20, EG: 29, ES: 24, FI: 18,
  FO: 18, FR: 27, GB: 22, GE: 22, GI: 23, GL: 18, GR: 27, GT: 28, HR: 21, HU: 28, IE: 22,
  IL: 23, IQ: 23, IS: 26, IT: 27, JO: 30, KW: 30, KZ: 20, LB: 28, LC: 32, LI: 21, LT: 20,
  LU: 20, LV: 21, MC: 27, MD: 24, ME: 22, MK: 19, MR: 27, MT: 31, MU: 30, NL: 18, NO: 15,
  PK: 24, PL: 28, PS: 29, PT: 25, QA: 29, RO: 24, RS: 22, SA: 24, SC: 31, SE: 24, SI: 19,
  SK: 24, SM: 27, ST: 25, SV: 28, TL: 23, TN: 24, TR: 26, UA: 29, VA: 22, VG: 24, XK: 20,
};

/** Leerzeichen entfernen, Großbuchstaben */
export const ibanNormalisieren = (wert?: string | null) => (wert ?? '').replace(/\s+/g, '').toUpperCase();

/** "DE89370400440532013000" → "DE89 3704 0044 0532 0130 00" */
export const ibanFormatieren = (wert?: string | null) =>
  ibanNormalisieren(wert).replace(/(.{4})/g, '$1 ').trim();

/**
 * Gibt eine Fehlermeldung zurück oder null, wenn die IBAN gültig ist.
 * Ein leeres Feld gilt als gültig (IBAN ist überall optional).
 */
export function ibanFehler(wert?: string | null): string | null {
  const iban = ibanNormalisieren(wert);
  if (!iban) return null;

  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]+$/.test(iban))
    return 'Die IBAN beginnt mit dem Ländercode (z. B. DE) und zwei Prüfziffern und enthält nur Buchstaben und Ziffern.';

  const land = iban.slice(0, 2);
  const laenge = LAENGEN[land];
  if (!laenge) return `Unbekannter Ländercode „${land}“.`;
  if (iban.length !== laenge)
    return `Eine IBAN aus ${land} hat ${laenge} Zeichen, eingegeben wurden ${iban.length}.`;

  // Prüfziffer: Ländercode + Prüfziffern ans Ende, Buchstaben → Zahlen (A=10 … Z=35), Rest mod 97 muss 1 sein
  const umgestellt = iban.slice(4) + iban.slice(0, 4);
  let rest = 0;
  for (const zeichen of umgestellt) {
    const ziffern = /[A-Z]/.test(zeichen) ? String(zeichen.charCodeAt(0) - 55) : zeichen;
    for (const z of ziffern) rest = (rest * 10 + Number(z)) % 97;
  }
  if (rest !== 1) return 'Die IBAN ist ungültig (Prüfziffer stimmt nicht). Bitte auf Tippfehler prüfen.';

  return null;
}

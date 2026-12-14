// Wechselkurse der EZB (über die Frankfurter-API, ohne Schlüssel). Nur serverseitig.
import 'server-only';

export type Kurs = {
  kurs: number; // 1 Einheit Fremdwährung = kurs EUR
  datum: string; // Datum des EZB-Kurses (an Wochenenden/Feiertagen der letzte Werktag davor)
};

/** EZB-Referenzkurs der Fremdwährung in EUR zum angegebenen Tag ('YYYY-MM-DD') */
export async function kursZuEUR(waehrung: string, datum: string): Promise<Kurs | null> {
  if (waehrung === 'EUR') return { kurs: 1, datum };
  if (!/^[A-Z]{3}$/.test(waehrung) || !/^\d{4}-\d{2}-\d{2}$/.test(datum)) return null;

  // Zukünftige Daten gibt es noch nicht → letzter verfügbarer Kurs
  const heute = new Date().toISOString().slice(0, 10);
  const pfad = datum > heute ? 'latest' : datum;

  try {
    const res = await fetch(
      `https://api.frankfurter.dev/v1/${pfad}?base=${waehrung}&symbols=EUR`,
      { next: { revalidate: 60 * 60 * 24 } } // Kurse eines Tages ändern sich nicht
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { date?: string; rates?: { EUR?: number } };
    const kurs = json.rates?.EUR;
    if (!kurs || !json.date) return null;
    return { kurs, datum: json.date };
  } catch (err) {
    console.error('Wechselkurs konnte nicht geladen werden:', err);
    return null;
  }
}

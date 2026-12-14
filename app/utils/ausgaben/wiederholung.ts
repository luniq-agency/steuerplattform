// Wiederkehrende Ausgaben: Intervalle und Datumsberechnung (Client + Server)

export type Intervall = 'woechentlich' | 'monatlich' | 'quartalsweise' | 'jaehrlich';

export const INTERVALL_OPTIONEN: { label: string; value: Intervall | '' }[] = [
  { label: 'Einmalig', value: '' },
  { label: 'Wöchentlich', value: 'woechentlich' },
  { label: 'Monatlich', value: 'monatlich' },
  { label: 'Quartalsweise', value: 'quartalsweise' },
  { label: 'Jährlich', value: 'jaehrlich' },
];

const MONATE: Record<Exclude<Intervall, 'woechentlich'>, number> = {
  monatlich: 1,
  quartalsweise: 3,
  jaehrlich: 12,
};

const iso = (d: Date) =>
  `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;

/**
 * Datum der n-ten Wiederholung ab dem Startdatum ('YYYY-MM-DD').
 * Rechnet immer vom Start aus, damit sich nichts verschiebt:
 * Start 31.01. monatlich → 28./29.02., 31.03., 30.04., …
 */
export function wiederholungsDatum(start: string, intervall: Intervall, n: number): string {
  const [j, m, t] = start.slice(0, 10).split('-').map(Number);

  if (intervall === 'woechentlich') {
    return iso(new Date(Date.UTC(j, m - 1, t + 7 * n)));
  }

  const zielMonat = m - 1 + MONATE[intervall] * n;
  const letzterTag = new Date(Date.UTC(j, zielMonat + 1, 0)).getUTCDate();
  return iso(new Date(Date.UTC(j, zielMonat, Math.min(t, letzterTag))));
}

/** Heute in deutscher Zeit als 'YYYY-MM-DD' */
export const heuteBerlin = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());

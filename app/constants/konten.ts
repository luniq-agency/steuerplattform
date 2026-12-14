// Häufige Aufwands- und Anlagekonten nach DATEV-Kontenrahmen SKR03.
// Bitte mit eurem Steuerberater abgleichen (manche nutzen SKR04 mit anderen Nummern)
// und bei Bedarf ergänzen.

export type Konto = { nummer: string; name: string; gruppe: string };

export const KONTEN_SKR03: Konto[] = [
  // Anlagevermögen
  { nummer: '0027', name: 'EDV-Software', gruppe: 'Anlagen' },
  { nummer: '0410', name: 'Geschäftsausstattung', gruppe: 'Anlagen' },
  { nummer: '0420', name: 'Büroeinrichtung', gruppe: 'Anlagen' },
  { nummer: '0480', name: 'Geringwertige Wirtschaftsgüter (GWG)', gruppe: 'Anlagen' },

  // Waren & Fremdleistungen
  { nummer: '3100', name: 'Fremdleistungen', gruppe: 'Wareneinsatz' },
  { nummer: '3300', name: 'Wareneingang 7 % Vorsteuer', gruppe: 'Wareneinsatz' },
  { nummer: '3400', name: 'Wareneingang 19 % Vorsteuer', gruppe: 'Wareneinsatz' },

  // Raum
  { nummer: '4210', name: 'Miete', gruppe: 'Raumkosten' },
  { nummer: '4240', name: 'Gas, Strom, Wasser', gruppe: 'Raumkosten' },
  { nummer: '4250', name: 'Reinigung', gruppe: 'Raumkosten' },

  // Versicherungen & Beiträge
  { nummer: '4360', name: 'Versicherungen', gruppe: 'Versicherungen & Beiträge' },
  { nummer: '4380', name: 'Beiträge', gruppe: 'Versicherungen & Beiträge' },

  // Fahrzeug
  { nummer: '4520', name: 'Kfz-Versicherungen', gruppe: 'Fahrzeug' },
  { nummer: '4530', name: 'Laufende Kfz-Betriebskosten', gruppe: 'Fahrzeug' },
  { nummer: '4540', name: 'Kfz-Reparaturen', gruppe: 'Fahrzeug' },

  // Werbung & Reisen
  { nummer: '4600', name: 'Werbekosten', gruppe: 'Werbung & Reisen' },
  { nummer: '4650', name: 'Bewirtungskosten', gruppe: 'Werbung & Reisen' },
  { nummer: '4660', name: 'Reisekosten Arbeitnehmer', gruppe: 'Werbung & Reisen' },
  { nummer: '4670', name: 'Reisekosten Unternehmer', gruppe: 'Werbung & Reisen' },

  // Verwaltung
  { nummer: '4806', name: 'Wartungskosten für Hard- und Software', gruppe: 'Verwaltung' },
  { nummer: '4910', name: 'Porto', gruppe: 'Verwaltung' },
  { nummer: '4920', name: 'Telefon', gruppe: 'Verwaltung' },
  { nummer: '4925', name: 'Telefax und Internetkosten', gruppe: 'Verwaltung' },
  { nummer: '4930', name: 'Bürobedarf', gruppe: 'Verwaltung' },
  { nummer: '4940', name: 'Zeitschriften, Bücher', gruppe: 'Verwaltung' },
  { nummer: '4945', name: 'Fortbildungskosten', gruppe: 'Verwaltung' },
  { nummer: '4950', name: 'Rechts- und Beratungskosten', gruppe: 'Verwaltung' },
  { nummer: '4955', name: 'Buchführungskosten', gruppe: 'Verwaltung' },
  { nummer: '4964', name: 'Lizenzen und Konzessionen (zeitlich befristet, z. B. Software-Abos)', gruppe: 'Verwaltung' },
  { nummer: '4970', name: 'Nebenkosten des Geldverkehrs', gruppe: 'Verwaltung' },
  { nummer: '4985', name: 'Werkzeuge und Kleingeräte', gruppe: 'Verwaltung' },
  { nummer: '4900', name: 'Sonstige betriebliche Aufwendungen', gruppe: 'Sonstiges' },
];

/** Optionen für Dropdowns: "0027 – EDV-Software" */
export const KONTO_OPTIONEN = KONTEN_SKR03.map((k) => ({
  label: `${k.nummer} – ${k.name}`,
  value: k.nummer,
  gruppe: k.gruppe,
}));

/** Anzeige-Text zu einer Kontonummer (unbekannte Nummern werden unverändert angezeigt) */
export const kontoLabel = (nummer?: string | null) => {
  if (!nummer) return '';
  const k = KONTEN_SKR03.find((x) => x.nummer === nummer);
  return k ? `${k.nummer} – ${k.name}` : nummer;
};

// Von der EZB veröffentlichte Währungen (Auswahl), Basis für die Umrechnung in EUR
export const WAEHRUNGEN = [
  { label: 'EUR – Euro', value: 'EUR' },
  { label: 'USD – US-Dollar', value: 'USD' },
  { label: 'GBP – Britisches Pfund', value: 'GBP' },
  { label: 'CHF – Schweizer Franken', value: 'CHF' },
  { label: 'PLN – Polnischer Złoty', value: 'PLN' },
  { label: 'CZK – Tschechische Krone', value: 'CZK' },
  { label: 'DKK – Dänische Krone', value: 'DKK' },
  { label: 'SEK – Schwedische Krone', value: 'SEK' },
  { label: 'NOK – Norwegische Krone', value: 'NOK' },
  { label: 'HUF – Forint', value: 'HUF' },
  { label: 'RON – Rumänischer Leu', value: 'RON' },
  { label: 'TRY – Türkische Lira', value: 'TRY' },
  { label: 'CAD – Kanadischer Dollar', value: 'CAD' },
  { label: 'AUD – Australischer Dollar', value: 'AUD' },
  { label: 'JPY – Yen', value: 'JPY' },
  { label: 'CNY – Renminbi', value: 'CNY' },
];

export const WAEHRUNG_CODES = WAEHRUNGEN.map((w) => w.value);

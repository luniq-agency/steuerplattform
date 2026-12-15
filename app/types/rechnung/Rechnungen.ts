export type Rechnung = {
  created_at: Date;
  betrag_gesamt: number;
  betrag_netto: number;
  betrag_steuern: number;
  bezahlziel: Date;
  empfaenger: string | null;
  erinnerung_datum?: Date;
  erinnerung_gesendet?: boolean;
  hausnummer: string | null;
  id: string;
  kategorie: 'gutschrift' | 'rechnung';
  kunde: number | null;
  kundennummer: string | null;
  land: string | null;
  link: string | null;
  mandant: number;
  ort: string | null;
  plz: string | null;
  preise_inklusive: boolean;
  rechnungsdatum: Date;
  rechnungsnummer: string | null;
  sendedatum: Date;
  status: string;
  steuersatz: number;
  strasse: string | null;
  ust: string | null;
};

export type Rechnungsposten = {
  beschreibung: string | null;
  einzelpreis: number;
  gesamtpreis: number;
  id: string;
  index: number;
  menge: number;
  rechnung: string | null;
  steuern: number;
};

export type TempPosten = {
  beschreibung: string | null;
  einzelpreis: number;
  gesamtpreis: number;
  id: string;
  index: number;
  menge: number;
  rechnung?: string | null;
  steuern?: number;
};

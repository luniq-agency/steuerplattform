import { Id } from './common';

export type Vorgang = {
  bearbeiter: number;
  beschreibung: string | null;
  created_at: Date;
  created_by: number | null;
  dokumente: Id[] | null;
  due_date: string | Date | null; // Datenbank liefert "YYYY-MM-DD"
  id: number;
  kategorie: string | null;
  last_updated: Date;
  opened_advact: boolean;
  opened_client: boolean;
  status: string;
  titel: string | null;
  user: number;
};

export type Vorgangaufgabe = {
  erledigt: boolean;
  id: number;
  name: string | null;
  vorgang: number;
};

export type Vorgangupdate = {
  body: string | null;
  created_at: Date;
  created_by: number;
  dokumente: Id[] | null;
  id: number;
  vorgang: number;
};

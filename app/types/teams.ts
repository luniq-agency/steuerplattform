export type Team = {
  anschrift_hausnummer: string | null;
  anschrift_ort: string | null;
  anschrift_plz: string | null;
  anschrift_strasse: string | null;
  created_at: Date;
  created_by: string | number;
  einzelkonto: boolean;
  iban: string | null;
  id: number;
  land: string | null;
  team_email: string | null;
  team_kontoinhaber: string | null;
  team_logo: string | null;
  team_name: string | null;
  team_telefon: string | null;
  team_webseite: string | null;
  ust: string | null;
};

export type Teammitglied = {
  created_at: Date;
  id: number;
  rolle: 'Admin' | 'Manager' | 'Buchhaltung' | 'Mitglied';
  team: string | number;
  user: string | number;
};

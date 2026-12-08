export type Team = {
  anschrift_hausnummer: string;
  anschrift_ort: string;
  anschrift_plz: string;
  anschrift_strasse: string;
  created_at: Date;
  created_by: string | number;
  einzelkonto: boolean;
  iban: string;
  id: number;
  land: string;
  team_email: string;
  team_kontoinhaber: string;
  team_logo: string;
  team_name: string;
  team_telefon: string;
  team_webseite: string;
  ust: string;
};

export type Teammitglied = {
  created_at: Date;
  id: number;
  rolle: 'Admin' | 'Manager' | 'Buchhaltung' | 'Mitglied';
  team: string | number;
  user: string | number;
};

// E-Mail-Benachrichtigungen: Kategorien und Prüfung (Client + Server)

export type EmailKategorie = 'vorgang' | 'dokumente' | 'rechnungen' | 'zahlungserinnerung';

export type EmailEinstellungen = Partial<Record<EmailKategorie, boolean>>;

type Rolle = 'admin' | 'partner' | 'agency' | 'client';

export const EMAIL_KATEGORIEN: {
  key: EmailKategorie;
  label: string;
  beschreibung: string;
  rollen: Rolle[];
}[] = [
  {
    key: 'vorgang',
    label: 'Vorgänge',
    beschreibung: 'Neue Vorgänge, Antworten und Statusänderungen in Vorgängen, an denen du beteiligt bist.',
    rollen: ['admin', 'partner', 'agency', 'client'],
  },
  {
    key: 'dokumente',
    label: 'Neue Dokumente',
    beschreibung: 'Wenn Mandanten Dokumente hochladen, z. B. über einen Upload-Link.',
    rollen: ['admin', 'partner', 'agency'],
  },
  {
    key: 'rechnungen',
    label: 'Rechnungen',
    beschreibung: 'Wenn eine neue Rechnung für dich bereitsteht.',
    rollen: ['client'],
  },
  {
    key: 'zahlungserinnerung',
    label: 'Zahlungserinnerungen',
    beschreibung: 'Erinnerung, wenn eine Rechnung überfällig ist.',
    rollen: ['client'],
  },
];

/** Kategorien, die für diese Rolle angezeigt werden */
export const kategorienFuerRolle = (rolle?: string | null) =>
  EMAIL_KATEGORIEN.filter((k) => k.rollen.includes((rolle ?? 'client') as Rolle));

/** Zuordnung Benachrichtigungstyp → Kategorie */
export const kategorieFuerTyp = (typ?: string | null): EmailKategorie | null => {
  switch (typ) {
    case 'vorgang':
    case 'vorgang_update':
      return 'vorgang';
    case 'dokument':
    case 'upload':
      return 'dokumente';
    case 'rechnung':
      return 'rechnungen';
    case 'zahlungserinnerung':
      return 'zahlungserinnerung';
    default:
      return null;
  }
};

/**
 * Darf an diesen Nutzer eine E-Mail dieser Kategorie gehen?
 * Hauptschalter aus → nie. Nicht gesetzte Kategorien gelten als an.
 */
export function emailErlaubt(
  profil: { permission_notifications_email?: boolean | null; email_einstellungen?: EmailEinstellungen | null } | null | undefined,
  kategorie: EmailKategorie
) {
  if (!profil) return false;
  if (profil.permission_notifications_email === false) return false;
  return profil.email_einstellungen?.[kategorie] !== false;
}

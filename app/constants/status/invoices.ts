export const abo_status = [
  {
    label: 'Aktiv',
    level: 'success',
    value: 'aktiv',
  },
  {
    label: 'Beendet',
    level: 'error',
    value: 'beendet',
  },
];

export const rechnungsstatus = [
  {
    bg: '#ffe8e8',
    color: '#310707',
    label: 'Entwurf',
    value: 'draft',
  },
  {
    bg: 'var(--neutral-bg)',
    color: 'var(--neutral-text)',
    label: 'Offen',
    value: 'open',
  },
  {
    bg: '#EED7FC',
    color: '#50253F',
    label: 'Gesendet',
    value: 'sent',
  },
  {
    bg: '#d7f2fc',
    color: '#254e50',
    label: 'Ausstehend',
    value: 'pending',
  },
  {
    bg: 'var(--success-bg)',
    color: 'var(--neutral-text)',
    label: 'Bezahlt',
    value: 'paid',
  },
  {
    bg: '#fbf2f2',
    color: '#693131',
    label: 'Überfällig',
    value: 'overdue',
  },
  {
    bg: 'var(--neutral-bg)',
    color: 'var(--neutral-text)',
    label: 'Storniert',
    value: 'void',
  },
];

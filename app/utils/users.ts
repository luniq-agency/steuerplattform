import { family_options, job_categories } from '../constants/Constants';
import { User } from '../types/Database';

export const findFamilyStatus = (status: string | null | undefined) => {
  const family = family_options.find((j) => j.value == status);
  return family?.label || '';
};

export const findJobStatus = (status: string | null | undefined) => {
  const job = job_categories.find((j) => j.value == status);
  return job?.label || '';
};

export const findUser = (id: User['id'] | null | undefined, users: User[]) =>
  users.find((u) => u.id === id) ?? null;


type MitName = { nachname?: string | null; vorname?: string | null };

/** Sortierung nach Nachname, dann Vorname – sicher bei leeren Namen */
export const nachNachname = (a: MitName, b: MitName) =>
  (a.nachname ?? '').localeCompare(b.nachname ?? '', 'de') ||
  (a.vorname ?? '').localeCompare(b.vorname ?? '', 'de');

/** "Nachname, Vorname" ohne "null"/"undefined" */
export const nameListe = (u: MitName) =>
  [u.nachname, u.vorname].filter(Boolean).join(', ') || 'Ohne Namen';

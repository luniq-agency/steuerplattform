import { family_options, job_categories } from '../constants/Constants';
import { User } from '../types/Database';

export const findFamilyStatus = (status: string | undefined) => {
  const family = family_options.find((j) => j.value == status);
  return family?.label || '';
};

export const findJobStatus = (status: string | undefined) => {
  const job = job_categories.find((j) => j.value == status);
  return job?.label || '';
};

export const findUser = (id: User['id'] | null | undefined, users: User[]) =>
  users.find((u) => u.id === id) ?? null;

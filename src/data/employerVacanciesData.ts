import { EmployerVacancyItem } from '../types/employer.js';
import { RecommendedJobItem } from '../types/jobSeeker.js';
import { getUserScopedStorageKey } from './userScopedStorage.js';

export const EMPLOYER_VACANCIES_STORAGE_KEY =
  'talentbridge_employer_vacancies_v1';
export const SHARED_JOB_LISTINGS_STORAGE_KEY =
  'talentbridge_shared_job_listings_v1';

export const loadStoredEmployerVacancies = (userId?: string | number): EmployerVacancyItem[] => {
  try {
    const key = getUserScopedStorageKey(EMPLOYER_VACANCIES_STORAGE_KEY, userId);
    if (!key) return [];
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as EmployerVacancyItem[];
    }
  } catch {
    // Ignore storage read errors
  }
  return [];
};

export const saveStoredEmployerVacancies = (
  vacancies: EmployerVacancyItem[],
  userId?: string | number
) => {
  try {
    const key = getUserScopedStorageKey(EMPLOYER_VACANCIES_STORAGE_KEY, userId);
    if (!key) return;
    window.sessionStorage.setItem(
      key,
      JSON.stringify(vacancies)
    );
  } catch {
    // Ignore storage write errors
  }
};

export const loadStoredJobListings = (userId?: string | number): RecommendedJobItem[] => {
  try {
    const key = getUserScopedStorageKey(SHARED_JOB_LISTINGS_STORAGE_KEY, userId);
    if (!key) return [];
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as RecommendedJobItem[];
    }
  } catch {
    // Ignore storage read errors
  }
  return [];
};

export const saveStoredJobListings = (listings: RecommendedJobItem[], userId?: string | number) => {
  try {
    const key = getUserScopedStorageKey(SHARED_JOB_LISTINGS_STORAGE_KEY, userId);
    if (!key) return;
    window.sessionStorage.setItem(
      key,
      JSON.stringify(listings)
    );
  } catch {
    // Ignore storage write errors
  }
};

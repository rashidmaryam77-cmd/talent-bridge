import {
  JobEmploymentType,
  JobExperienceLevel,
  JobSearchFilters,
} from '../types/jobSeeker.js';
import { getUserScopedStorageKey } from './userScopedStorage.js';

export const SAVED_JOBS_STORAGE_KEY = 'talentbridge_saved_jobs_v1';
export const JOB_FILTERS_STORAGE_KEY = 'talentbridge_job_search_filters_v1';

export const DEFAULT_JOB_SEARCH_FILTERS: JobSearchFilters = {
  keyword: '',
  locationQuery: '',
  professionalField: 'All',
  locationFilter: 'All',
  jobTypes: [],
  experienceLevel: 'All',
  organization: 'All',
  minMatchScore: 0,
  sortBy: 'relevance',
  onlySaved: false,
};

export const JOB_TYPE_FILTER_OPTIONS: JobEmploymentType[] = [
  'Full-time',
  'Part-time',
  'Contract',
  'Internship',
];

export const EXPERIENCE_LEVEL_OPTIONS: JobExperienceLevel[] = [
  'Entry Level (0–1 yrs)',
  'Mid Level (2–4 yrs)',
  'Senior Level (5+ yrs)',
];

export const loadStoredSavedJobIds = (userId?: string | number): string[] => {
  try {
    const key = getUserScopedStorageKey(SAVED_JOBS_STORAGE_KEY, userId);
    if (!key) return [];
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.every((id) => typeof id === 'string')) {
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return [];
};

export const saveStoredSavedJobIds = (ids: string[], userId?: string | number) => {
  try {
    const key = getUserScopedStorageKey(SAVED_JOBS_STORAGE_KEY, userId);
    if (!key) return;
    window.sessionStorage.setItem(key, JSON.stringify(ids));
  } catch {
    // Ignore storage write errors
  }
};

export const loadStoredJobFilters = (userId?: string | number): JobSearchFilters => {
  try {
    const key = getUserScopedStorageKey(JOB_FILTERS_STORAGE_KEY, userId);
    if (!key) return DEFAULT_JOB_SEARCH_FILTERS;
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return DEFAULT_JOB_SEARCH_FILTERS;
    const parsed = JSON.parse(raw) as Partial<JobSearchFilters>;
    return {
      ...DEFAULT_JOB_SEARCH_FILTERS,
      ...parsed,
      jobTypes: Array.isArray(parsed.jobTypes) ? parsed.jobTypes : [],
    };
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_JOB_SEARCH_FILTERS;
};

export const saveStoredJobFilters = (filters: JobSearchFilters, userId?: string | number) => {
  try {
    const key = getUserScopedStorageKey(JOB_FILTERS_STORAGE_KEY, userId);
    if (!key) return;
    window.sessionStorage.setItem(
      key,
      JSON.stringify(filters)
    );
  } catch {
    // Ignore storage write errors
  }
};

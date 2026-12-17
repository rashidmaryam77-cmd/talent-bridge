import { ApplicationInterviewItem, JobMatchExplanation } from '../types/jobSeeker.js';
import { getUserScopedStorageKey } from './userScopedStorage.js';

export type SharedRecruitmentStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Shortlisted'
  | 'Interview Scheduled'
  | 'Offer Extended'
  | 'Hired'
  | 'Rejected'
  | 'Withdrawn';

export const SHARED_RECRUITMENT_STATUSES: SharedRecruitmentStatus[] = [
  'Submitted',
  'Under Review',
  'Shortlisted',
  'Interview Scheduled',
  'Offer Extended',
  'Hired',
  'Rejected',
];

export interface SharedOrganizationProfile {
  id: string;
  name: string;
  type: string;
  location: string;
  departments: string[];
  accreditation: string;
  primaryRecruiter: string;
  contactEmail: string;
}

export interface SharedApplicationRecord {
  id: string;
  jobId: string;
  vacancyTitle: string;
  organization: string;
  location: string;
  candidateName: string;
  candidateEmail: string;
  appliedDate: string;
  matchScore: number;
  eligibilityStatus?: JobMatchExplanation['eligibilityStatus'];
  isEligible?: boolean;
  failedMandatoryRequirements?: string[];
  matchExplanation?: JobMatchExplanation;
  status: SharedRecruitmentStatus;
  interviews?: ApplicationInterviewItem[];
}

export const SHARED_APPLICATIONS_STORAGE_KEY =
  'talentbridge_shared_applications_v1';

export const loadStoredSharedApplications = (userId?: string | number): SharedApplicationRecord[] => {
  try {
    const key = getUserScopedStorageKey(SHARED_APPLICATIONS_STORAGE_KEY, userId);
    if (!key) return [];
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as SharedApplicationRecord[];
    }
  } catch {
    // Ignore storage read errors
  }
  return [];
};

export const saveStoredSharedApplications = (
  apps: SharedApplicationRecord[],
  userId?: string | number
) => {
  try {
    const key = getUserScopedStorageKey(SHARED_APPLICATIONS_STORAGE_KEY, userId);
    if (!key) return;
    window.sessionStorage.setItem(
      key,
      JSON.stringify(apps)
    );
  } catch {
    // Ignore storage write errors
  }
};

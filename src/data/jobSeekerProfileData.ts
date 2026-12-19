import {
  JobSeekerProfile,
  ProfileCompletenessResult,
  UploadedCvSummary,
} from '../types/jobSeeker.js';
import { getUserScopedStorageKey } from './userScopedStorage.js';

export const SEEKER_PROFILE_STORAGE_KEY = 'talentbridge_seeker_profile_v1';
export const SEEKER_CV_STORAGE_KEY = 'talentbridge_seeker_cv_summary_v1';

export const INITIAL_JOB_SEEKER_PROFILE: JobSeekerProfile = {
  isDiscoverable: false,
  personal: {
    fullName: '',
    email: '',
    phone: '',
    location: '',
    headline: '',
    avatarDataUrl: null,
  },
  professional: {
    currentJobTitle: '',
    professionalField: '',
    yearsOfExperience: '',
    employmentStatus: 'Employed — Open to Opportunities',
    preferredJobType: '',
  },
  education: [], /* no profile records until loaded from the API */
  experience: [],
  skills: [],
  certifications: [],
  preferences: {
    preferredLocation: '',
    preferredField: '',
    preferredEmploymentType: '',
    expectedSalary: '',
  },
};

export const EMPLOYMENT_STATUS_OPTIONS = [
  'Actively Seeking',
  'Employed — Open to Opportunities',
  'Available Immediately',
  'Employed — Not Looking',
];

export const JOB_TYPE_OPTIONS = [
  'Full-time',
  'Part-time',
  'Contract',
  'Full-time • Rotational Shift',
];

export const SUGGESTED_SKILLS = [
  'Patient Care',
  'Clinical Assessment',
  'Emergency Nursing',
  'Medication Administration',
  'ICU Monitoring',
  'Triage & Trauma Care',
  'IV Therapy',
  'Electronic Health Records (EHR)',
  'Infection Control',
  'BLS / ACLS',
];

export const calculateProfileCompleteness = (
  profile: JobSeekerProfile
): ProfileCompletenessResult => {
  const checks: Array<{ label: string; done: boolean; missingText: string }> = [
    {
      label: 'Personal identity & contact',
      done: Boolean(
        profile.personal.fullName.trim() &&
          profile.personal.email.trim() &&
          profile.personal.phone.trim() &&
          profile.personal.location.trim()
      ),
      missingText: 'Complete personal contact & location details',
    },
    {
      label: 'Professional headline',
      done: Boolean(profile.personal.headline.trim()),
      missingText: 'Add a professional headline',
    },
    {
      label: 'Profile photo',
      done: Boolean(profile.personal.avatarDataUrl),
      missingText: 'Upload a profile picture / avatar',
    },
    {
      label: 'Professional background',
      done: Boolean(
        profile.professional.currentJobTitle.trim() &&
          profile.professional.professionalField.trim() &&
          profile.professional.yearsOfExperience.trim() &&
          profile.professional.employmentStatus.trim() &&
          profile.professional.preferredJobType.trim()
      ),
      missingText: 'Complete professional role & experience details',
    },
    {
      label: 'Education history',
      done: profile.education.length > 0,
      missingText: 'Add at least one education record',
    },
    {
      label: 'Work experience',
      done: profile.experience.length > 0,
      missingText: 'Add at least one work experience entry',
    },
    {
      label: 'Skills',
      done: profile.skills.length >= 3,
      missingText: 'Add at least 3 core professional skills',
    },
    {
      label: 'Certifications',
      done: profile.certifications.length >= 2,
      missingText: 'Add additional clinical certifications (e.g., BLS / ACLS)',
    },
    {
      label: 'Job preferences',
      done: Boolean(
        profile.preferences.preferredLocation.trim() &&
          profile.preferences.preferredField.trim() &&
          profile.preferences.preferredEmploymentType.trim()
      ),
      missingText: 'Set preferred location, field, and employment type',
    },
    {
      label: 'Expected salary range',
      done: Boolean(profile.preferences.expectedSalary.trim()),
      missingText: 'Add optional expected salary for better offer alignment',
    },
  ];

  const completedCount = checks.filter((c) => c.done).length;
  const totalCount = checks.length;
  const percentage = Math.round((completedCount / totalCount) * 100);
  const missingItems = checks.filter((c) => !c.done).map((c) => c.missingText);

  return {
    percentage,
    completedCount,
    totalCount,
    missingItems,
  };
};

export const loadStoredSeekerProfile = (userId?: string | number): JobSeekerProfile => {
  try {
    const key = getUserScopedStorageKey(SEEKER_PROFILE_STORAGE_KEY, userId);
    if (!key) return INITIAL_JOB_SEEKER_PROFILE;
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return INITIAL_JOB_SEEKER_PROFILE;
    const parsed = JSON.parse(raw) as JobSeekerProfile;
    if (
      parsed &&
      parsed.personal &&
      parsed.professional &&
      Array.isArray(parsed.education) &&
      Array.isArray(parsed.experience) &&
      Array.isArray(parsed.skills) &&
      Array.isArray(parsed.certifications) &&
      parsed.preferences
    ) {
      return { ...parsed, isDiscoverable: parsed.isDiscoverable === true };
    }
  } catch {
    // Ignore storage read errors
  }
  return INITIAL_JOB_SEEKER_PROFILE;
};

export const saveStoredSeekerProfile = (profile: JobSeekerProfile, userId?: string | number) => {
  try {
    const key = getUserScopedStorageKey(SEEKER_PROFILE_STORAGE_KEY, userId);
    if (!key) return;
    window.sessionStorage.setItem(
      key,
      JSON.stringify(profile)
    );
  } catch {
    // Ignore storage write errors
  }
};

export const loadStoredCvSummary = (userId?: string | number): UploadedCvSummary | null => {
  try {
    const key = getUserScopedStorageKey(SEEKER_CV_STORAGE_KEY, userId);
    if (!key) return null;
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UploadedCvSummary;
    if (parsed && typeof parsed.fileName === 'string') {
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
};

export const saveStoredCvSummary = (summary: UploadedCvSummary | null, userId?: string | number) => {
  try {
    const key = getUserScopedStorageKey(SEEKER_CV_STORAGE_KEY, userId);
    if (!key) return;
    if (summary === null) {
      window.sessionStorage.removeItem(key);
      return;
    }
    window.sessionStorage.setItem(key, JSON.stringify(summary));
  } catch {
    // Ignore storage write errors
  }
};

export const formatYearMonth = (value: string): string => {
  if (!value) return '';
  const trimmed = value.trim();
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];

  const fullMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (fullMatch) {
    const monthIdx = Number(fullMatch[2]) - 1;
    const day = Number(fullMatch[3]);
    if (monthIdx >= 0 && monthIdx <= 11 && day >= 1 && day <= 31) {
      return `${months[monthIdx]} ${day}, ${fullMatch[1]}`;
    }
  }

  const ymMatch = trimmed.match(/^(\d{4})-(\d{2})$/);
  if (ymMatch) {
    const monthIdx = Number(ymMatch[2]) - 1;
    if (monthIdx >= 0 && monthIdx <= 11) {
      return `${months[monthIdx]} ${ymMatch[1]}`;
    }
  }

  return trimmed;
};

export const getUserInitials = (fullName: string): string => {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SA';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

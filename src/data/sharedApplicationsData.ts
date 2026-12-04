import {
  EmployerCandidateItem,
} from '../types/employer';
import { JobSeekerProfile } from '../types/jobSeeker';

export type SharedRecruitmentStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Shortlisted'
  | 'Interview Scheduled'
  | 'Offer Extended';

export const SHARED_RECRUITMENT_STATUSES: SharedRecruitmentStatus[] = [
  'Submitted',
  'Under Review',
  'Shortlisted',
  'Interview Scheduled',
  'Offer Extended',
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
  status: SharedRecruitmentStatus;
}

export const SHARED_APPLICATIONS_STORAGE_KEY =
  'talentbridge_shared_applications_v1';

export const SHARED_ORGANIZATION_PROFILE: SharedOrganizationProfile = {
  id: 'org-st-jude',
  name: 'St. Jude Hospital',
  type: 'Hospital / Tertiary Care Medical Center',
  location: 'Islamabad, Pakistan',
  departments: [
    'Intensive Care Unit (ICU)',
    'Acute Medical Ward',
    'Emergency & Trauma',
    'Cardiac Care Unit',
    'Specialty Outpatient Clinics',
  ],
  accreditation: 'ISO 9001 Healthcare & National Nursing Standards',
  primaryRecruiter: 'David Chen (Talent Acquisition Lead)',
  contactEmail: 'david.chen@stjude.demo',
};

/**
 * Unified prototype applications shared between Job Seeker Dashboard / My Applications
 * and Employer Dashboard / Applicants / Recruitment Pipeline.
 */
export const INITIAL_SHARED_APPLICATIONS: SharedApplicationRecord[] = [
  {
    id: 'app-stjude-sarah',
    jobId: 'vac-rn-acute',
    vacancyTitle: 'Registered Nurse — Acute Medical Ward',
    organization: 'St. Jude Hospital',
    location: 'Islamabad, Pakistan',
    candidateName: 'Sarah Ahmed',
    candidateEmail: 'sarah.ahmed@talentbridge.demo',
    appliedDate: 'Dec 3, 2026',
    matchScore: 95,
    status: 'Shortlisted',
  },
  {
    id: 'app-medcare-sarah',
    jobId: 'job-cn-medcare',
    vacancyTitle: 'Clinical Nurse',
    organization: 'MedCare Hospital',
    location: 'Islamabad, Pakistan',
    candidateName: 'Sarah Ahmed',
    candidateEmail: 'sarah.ahmed@talentbridge.demo',
    appliedDate: 'Nov 29, 2026',
    matchScore: 89,
    status: 'Under Review',
  },
  {
    id: 'app-healthfirst-sarah',
    jobId: 'job-en-healthfirst',
    vacancyTitle: 'Emergency Nurse',
    organization: 'HealthFirst Medical Center',
    location: 'Islamabad, Pakistan',
    candidateName: 'Sarah Ahmed',
    candidateEmail: 'sarah.ahmed@talentbridge.demo',
    appliedDate: 'Nov 24, 2026',
    matchScore: 84,
    status: 'Interview Scheduled',
  },
  {
    id: 'app-stjude-amina',
    jobId: 'vac-rn-icu',
    vacancyTitle: 'Registered Nurse — ICU',
    organization: 'St. Jude Hospital',
    location: 'Islamabad, Pakistan',
    candidateName: 'Amina Tariq',
    candidateEmail: 'amina.tariq@talentbridge.demo',
    appliedDate: 'Dec 2, 2026',
    matchScore: 92,
    status: 'Interview Scheduled',
  },
  {
    id: 'app-stjude-hassan',
    jobId: 'vac-rn-emergency',
    vacancyTitle: 'Emergency Department Nurse',
    organization: 'St. Jude Hospital',
    location: 'Islamabad, Pakistan',
    candidateName: 'Hassan Raza',
    candidateEmail: 'hassan.raza@talentbridge.demo',
    appliedDate: 'Dec 1, 2026',
    matchScore: 88,
    status: 'Under Review',
  },
  {
    id: 'app-stjude-zainab',
    jobId: 'vac-rn-outpatient',
    vacancyTitle: 'Outpatient Clinical Nurse',
    organization: 'St. Jude Hospital',
    location: 'Rawalpindi, Pakistan',
    candidateName: 'Zainab Noor',
    candidateEmail: 'zainab.noor@talentbridge.demo',
    appliedDate: 'Nov 30, 2026',
    matchScore: 84,
    status: 'Submitted',
  },
];

export const loadStoredSharedApplications = (): SharedApplicationRecord[] => {
  try {
    const raw = window.sessionStorage.getItem(SHARED_APPLICATIONS_STORAGE_KEY);
    if (!raw) return INITIAL_SHARED_APPLICATIONS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as SharedApplicationRecord[];
    }
  } catch {
    // Ignore storage read errors
  }
  return INITIAL_SHARED_APPLICATIONS;
};

export const saveStoredSharedApplications = (
  apps: SharedApplicationRecord[]
) => {
  try {
    window.sessionStorage.setItem(
      SHARED_APPLICATIONS_STORAGE_KEY,
      JSON.stringify(apps)
    );
  } catch {
    // Ignore storage write errors
  }
};

/**
 * Shared recommended candidates list for Employers, reflecting Sarah Ahmed's
 * live edited JobSeekerProfile so CV / Profile edits propagate automatically.
 */
export const buildRecommendedCandidates = (
  seekerProfile: JobSeekerProfile
): EmployerCandidateItem[] => [
  {
    id: 'cand-sarah-ahmed',
    name: seekerProfile.personal.fullName || 'Sarah Ahmed',
    professionalTitle:
      seekerProfile.professional.currentJobTitle || 'Registered Nurse',
    experience: `${seekerProfile.professional.yearsOfExperience || '3'} years experience`,
    location: seekerProfile.personal.location || 'Islamabad, Pakistan',
    skills:
      seekerProfile.skills.length > 0
        ? seekerProfile.skills
        : [
            'Patient Care',
            'Clinical Assessment',
            'Emergency Nursing',
            'Medication Administration',
          ],
    matchScore: 95,
    availability:
      seekerProfile.professional.employmentStatus || 'Available in 2 weeks',
    verifiedCredentials: [
      seekerProfile.education[0]?.degree || 'BSN',
      ...seekerProfile.certifications.slice(0, 2).map((c) => c.name),
    ].join(' • '),
  },
  {
    id: 'cand-amina-tariq',
    name: 'Amina Tariq',
    professionalTitle: 'ICU Registered Nurse',
    experience: '5 years experience',
    location: 'Islamabad, Pakistan',
    skills: [
      'ICU Monitoring',
      'Ventilator Care',
      'ACLS Certified',
      'Patient Care',
    ],
    matchScore: 92,
    availability: 'Available in 1 month',
    verifiedCredentials: 'BSN • Critical Care Diploma • PNC Licensed',
  },
  {
    id: 'cand-hassan-raza',
    name: 'Hassan Raza',
    professionalTitle: 'Emergency & Trauma Nurse',
    experience: '4 years experience',
    location: 'Rawalpindi, Pakistan',
    skills: [
      'Emergency Nursing',
      'Triage & Trauma',
      'IV Therapy',
      'Clinical Assessment',
    ],
    matchScore: 88,
    availability: 'Available immediately',
    verifiedCredentials: 'BSN • ATLS & BLS • PNC Licensed',
  },
];

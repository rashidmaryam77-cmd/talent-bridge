import {
  JobSeekerProfile,
  ProfileCompletenessResult,
  SeekerNotification,
  UploadedCvSummary,
} from '../types/jobSeeker';

export const SEEKER_PROFILE_STORAGE_KEY = 'talentbridge_seeker_profile_v1';
export const SEEKER_CV_STORAGE_KEY = 'talentbridge_seeker_cv_summary_v1';

export const INITIAL_JOB_SEEKER_PROFILE: JobSeekerProfile = {
  personal: {
    fullName: 'Sarah Ahmed',
    email: 'sarah.ahmed@talentbridge.demo',
    phone: '+92 300 5128490',
    location: 'Islamabad, Pakistan',
    headline:
      'Registered Nurse specializing in Acute Patient Care, Clinical Assessment & Emergency Nursing',
    avatarDataUrl: null,
  },
  professional: {
    currentJobTitle: 'Registered Nurse',
    professionalField: 'Healthcare & Nursing',
    yearsOfExperience: '3',
    employmentStatus: 'Employed — Open to Opportunities',
    preferredJobType: 'Full-time',
  },
  education: [
    {
      id: 'edu-1',
      degree: 'Bachelor of Science in Nursing (BSN)',
      institution: 'Shifa College of Nursing, Islamabad',
      fieldOfStudy: 'Nursing & Clinical Sciences',
      graduationYear: '2023',
    },
  ],
  experience: [
    {
      id: 'exp-1',
      jobTitle: 'Registered Nurse',
      organization: 'Al-Shifa Specialty Hospital, Islamabad',
      startDate: '2023-06',
      endDate: '',
      isCurrent: true,
      responsibilities:
        'Provide direct acute inpatient care, conduct clinical assessments, administer prescribed IV and oral medications safely, and coordinate emergency ward triage with attending physicians.',
    },
  ],
  skills: [
    'Patient Care',
    'Clinical Assessment',
    'Emergency Nursing',
    'Medication Administration',
  ],
  certifications: [
    {
      id: 'cert-1',
      name: 'Registered Nurse License (PNC)',
      issuingOrganization: 'Pakistan Nursing & Midwifery Council',
      issueDate: '2023-07',
    },
  ],
  preferences: {
    preferredLocation: 'Islamabad, Pakistan',
    preferredField: 'Healthcare & Nursing',
    preferredEmploymentType: 'Full-time',
    expectedSalary: '',
  },
};

export const INITIAL_SEEKER_NOTIFICATIONS: SeekerNotification[] = [
  {
    id: 'notif-1',
    title: 'New 95% AI Job Match',
    message:
      'Registered Nurse at City General Hospital closely matches your Patient Care and Clinical Assessment experience.',
    timestamp: '20 mins ago',
    category: 'match',
    unread: true,
    targetRoute: 'recommended-jobs',
  },
  {
    id: 'notif-2',
    title: 'Application Under Review',
    message:
      'MedCare Hospital recruitment team is reviewing your application for Clinical Nurse.',
    timestamp: '3 hours ago',
    category: 'application',
    unread: true,
    targetRoute: 'applications',
  },
  {
    id: 'notif-3',
    title: 'Complete Your Profile Preferences',
    message:
      'Adding expected salary, a profile photo, and additional clinical certifications boosts AI match clarity.',
    timestamp: 'Yesterday',
    category: 'profile',
    unread: false,
    targetRoute: 'profile',
  },
];

export const PROFESSIONAL_FIELD_OPTIONS = [
  'Healthcare & Nursing',
  'Software & Technology',
  'Engineering',
  'Data & AI',
  'Business & Finance',
  'Education & Academia',
  'Other',
];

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

export const loadStoredSeekerProfile = (): JobSeekerProfile => {
  try {
    const raw = window.sessionStorage.getItem(SEEKER_PROFILE_STORAGE_KEY);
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
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return INITIAL_JOB_SEEKER_PROFILE;
};

export const saveStoredSeekerProfile = (profile: JobSeekerProfile) => {
  try {
    window.sessionStorage.setItem(
      SEEKER_PROFILE_STORAGE_KEY,
      JSON.stringify(profile)
    );
  } catch {
    // Ignore storage write errors
  }
};

export const loadStoredCvSummary = (): UploadedCvSummary | null => {
  try {
    const raw = window.sessionStorage.getItem(SEEKER_CV_STORAGE_KEY);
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

export const saveStoredCvSummary = (summary: UploadedCvSummary) => {
  try {
    window.sessionStorage.setItem(
      SEEKER_CV_STORAGE_KEY,
      JSON.stringify(summary)
    );
  } catch {
    // Ignore storage write errors
  }
};

export const formatYearMonth = (value: string): string => {
  if (!value) return '';
  const match = value.match(/^(\d{4})-(\d{2})$/);
  if (!match) return value;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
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
  if (monthIdx < 0 || monthIdx > 11) return value;
  return `${months[monthIdx]} ${year}`;
};

export const getUserInitials = (fullName: string): string => {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SA';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

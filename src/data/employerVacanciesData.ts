import { EmployerVacancyItem } from '../types/employer';
import {
  JobEmploymentType,
  JobExperienceLevel,
  JobSeekerProfile,
  RecommendedJobItem,
} from '../types/jobSeeker';
import { PROTOTYPE_JOB_LISTINGS } from './jobListingsData';

export const EMPLOYER_VACANCIES_STORAGE_KEY =
  'talentbridge_employer_vacancies_v1';
export const SHARED_JOB_LISTINGS_STORAGE_KEY =
  'talentbridge_shared_job_listings_v1';

export const INITIAL_EMPLOYER_VACANCIES: EmployerVacancyItem[] = [
  {
    id: 'vac-rn-icu',
    title: 'Registered Nurse — ICU',
    department: 'Intensive Care Unit',
    organization: 'St. Jude Hospital',
    professionalField: 'Healthcare & Nursing',
    location: 'Islamabad, Pakistan',
    employmentType: 'Full-time',
    openings: 3,
    salaryRange: 'PKR 130,000 – 165,000 / mo',
    experienceLevel: 'Mid Level (2–4 yrs)',
    applicationDeadline: '2026-12-28',
    applicantsCount: 14,
    status: 'Active',
    postedAgo: '2 days ago',
  },
  {
    id: 'vac-rn-acute',
    title: 'Registered Nurse — Acute Medical Ward',
    department: 'Inpatient Care',
    organization: 'St. Jude Hospital',
    professionalField: 'Healthcare & Nursing',
    location: 'Islamabad, Pakistan',
    employmentType: 'Full-time',
    openings: 2,
    salaryRange: 'PKR 110,000 – 140,000 / mo',
    experienceLevel: 'Mid Level (2–4 yrs)',
    applicationDeadline: '2026-12-30',
    applicantsCount: 11,
    status: 'Active',
    postedAgo: '4 days ago',
  },
  {
    id: 'vac-rn-emergency',
    title: 'Emergency Department Nurse',
    department: 'Emergency & Trauma',
    organization: 'St. Jude Hospital',
    professionalField: 'Healthcare & Nursing',
    location: 'Islamabad, Pakistan',
    employmentType: 'Full-time',
    openings: 2,
    salaryRange: 'PKR 115,000 – 150,000 / mo',
    experienceLevel: 'Mid Level (2–4 yrs)',
    applicationDeadline: '2027-01-05',
    applicantsCount: 8,
    status: 'Active',
    postedAgo: '5 days ago',
  },
  {
    id: 'vac-rn-outpatient',
    title: 'Outpatient Clinical Nurse',
    department: 'Specialty Clinics',
    organization: 'St. Jude Hospital',
    professionalField: 'Healthcare & Nursing',
    location: 'Rawalpindi, Pakistan',
    employmentType: 'Part-time',
    openings: 1,
    salaryRange: 'PKR 65,000 – 85,000 / mo',
    experienceLevel: 'Entry Level (0–1 yrs)',
    applicationDeadline: '2026-12-15',
    applicantsCount: 5,
    status: 'Closing Soon',
    postedAgo: '9 days ago',
  },
];

export const loadStoredEmployerVacancies = (): EmployerVacancyItem[] => {
  try {
    const raw = window.sessionStorage.getItem(EMPLOYER_VACANCIES_STORAGE_KEY);
    if (!raw) return INITIAL_EMPLOYER_VACANCIES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as EmployerVacancyItem[];
    }
  } catch {
    // Ignore storage read errors
  }
  return INITIAL_EMPLOYER_VACANCIES;
};

export const saveStoredEmployerVacancies = (
  vacancies: EmployerVacancyItem[]
) => {
  try {
    window.sessionStorage.setItem(
      EMPLOYER_VACANCIES_STORAGE_KEY,
      JSON.stringify(vacancies)
    );
  } catch {
    // Ignore storage write errors
  }
};

export const loadStoredJobListings = (): RecommendedJobItem[] => {
  try {
    const raw = window.sessionStorage.getItem(SHARED_JOB_LISTINGS_STORAGE_KEY);
    if (!raw) return PROTOTYPE_JOB_LISTINGS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as RecommendedJobItem[];
    }
  } catch {
    // Ignore storage read errors
  }
  return PROTOTYPE_JOB_LISTINGS;
};

export const saveStoredJobListings = (listings: RecommendedJobItem[]) => {
  try {
    window.sessionStorage.setItem(
      SHARED_JOB_LISTINGS_STORAGE_KEY,
      JSON.stringify(listings)
    );
  } catch {
    // Ignore storage write errors
  }
};

const getOrgCode = (orgName: string): string => {
  const words = orgName
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'ORG';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words
    .slice(0, 3)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
};

const normalizeEmploymentType = (raw: string): JobEmploymentType => {
  if (
    raw === 'Full-time' ||
    raw === 'Part-time' ||
    raw === 'Contract' ||
    raw === 'Internship'
  ) {
    return raw;
  }
  return 'Full-time';
};

const normalizeExperienceLevel = (raw?: string): JobExperienceLevel => {
  if (
    raw === 'Entry Level (0–1 yrs)' ||
    raw === 'Mid Level (2–4 yrs)' ||
    raw === 'Senior Level (5+ yrs)'
  ) {
    return raw;
  }
  return 'Mid Level (2–4 yrs)';
};

/**
 * Converts a newly published Employer vacancy into a RecommendedJobItem
 * with illustrative simulated match scoring against the active Job Seeker profile.
 */
export const convertVacancyToJobListing = (
  vacancy: EmployerVacancyItem,
  seekerProfile: JobSeekerProfile
): RecommendedJobItem => {
  const orgName = vacancy.organization || 'St. Jude Hospital';
  const field = vacancy.professionalField || 'Healthcare & Nursing';
  const empType = normalizeEmploymentType(vacancy.employmentType);
  const expLevel = normalizeExperienceLevel(vacancy.experienceLevel);

  const allSkills = vacancy.requirements?.skills ?? [];
  const seekerSkillLower = seekerProfile.skills.map((s) => s.toLowerCase());

  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  allSkills.forEach((skillItem) => {
    const lower = skillItem.text.toLowerCase();
    const isMatched = seekerSkillLower.some(
      (candidateSkill) =>
        candidateSkill.includes(lower) || lower.includes(candidateSkill)
    );
    if (isMatched) {
      matchedSkills.push(skillItem.text);
    } else {
      missingSkills.push(skillItem.text);
    }
  });

  // Compute realistic illustrative prototype match score
  const fieldMatchBonus =
    field.toLowerCase() ===
    seekerProfile.professional.professionalField.toLowerCase()
      ? 32
      : 10;
  const skillRatio =
    allSkills.length > 0 ? matchedSkills.length / allSkills.length : 0.7;
  const rawScore = Math.round(fieldMatchBonus + 24 + skillRatio * 40);
  const matchScore = Math.max(48, Math.min(97, rawScore));

  const expSummary =
    vacancy.requirements?.experience[0]?.text ||
    (expLevel === 'Entry Level (0–1 yrs)'
      ? '0–1 year clinical experience'
      : expLevel === 'Senior Level (5+ yrs)'
        ? '5+ years clinical experience'
        : '2–4 years clinical experience');

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const descriptionText =
    vacancy.description?.trim() ||
    `Join ${orgName} as a ${vacancy.title} supporting high-quality patient care and clinical teamwork.`;
  const shortDescription =
    descriptionText.length > 185
      ? `${descriptionText.slice(0, 182).trim()}...`
      : descriptionText;

  const eligibilityStatus =
    matchScore >= 85
      ? 'Strong Fit'
      : matchScore >= 70
        ? 'Eligible'
        : 'Partial Fit';

  const criteriaBreakdown: RecommendedJobItem['matchExplanation']['criteriaBreakdown'] =
    [
      ...(matchedSkills.length > 0
        ? [
            {
              label: `Matched Skills (${matchedSkills.join(', ')})`,
              status: 'matched' as const,
              evidence: `Verified against ${seekerProfile.personal.fullName}'s profile skills.`,
            },
          ]
        : []),
      ...(vacancy.requirements?.education[0]
        ? [
            {
              label: vacancy.requirements.education[0].text,
              status: 'matched' as const,
              evidence:
                'Aligned with candidate education background (illustrative match).',
            },
          ]
        : []),
      ...(missingSkills.length > 0
        ? [
            {
              label: `Additional / Preferred Skills (${missingSkills.join(', ')})`,
              status: 'missing' as const,
              evidence:
                'Not currently listed in your profile — consider adding relevant experience or certifications.',
            },
          ]
        : []),
    ];

  return {
    id: `job-${vacancy.id}`,
    title: vacancy.title,
    organization: orgName,
    organizationCode: getOrgCode(orgName),
    logoAccent: 'from-indigo-600 to-violet-600',
    professionalField: field,
    location: vacancy.location,
    jobType: empType,
    employmentType: empType,
    workModel: vacancy.location.toLowerCase().includes('remote')
      ? 'Remote'
      : 'On-site',
    experienceLevel: expLevel,
    experienceRequirement: expSummary,
    matchScore,
    salaryRange: vacancy.salaryRange || undefined,
    shortDescription,
    matchedSkills:
      matchedSkills.length > 0
        ? matchedSkills
        : ['Patient Care', 'Clinical Assessment'],
    missingSkills,
    postedDate: todayFormatted,
    postedAgo: 'Just now',
    postedDaysAgo: 0,
    matchExplanation: {
      eligibilityStatus,
      summary: `Newly published by ${orgName}. Illustrative prototype score computed from structured vacancy requirements and ${seekerProfile.personal.fullName}'s profile.`,
      criteriaBreakdown:
        criteriaBreakdown.length > 0
          ? criteriaBreakdown
          : [
              {
                label: 'Published Vacancy Match',
                status: 'matched',
                evidence:
                  'Aligned with candidate professional field and clinical background.',
              },
            ],
    },
  };
};

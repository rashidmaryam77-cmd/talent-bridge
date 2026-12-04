import {
  JobEmploymentType,
  JobExperienceLevel,
  JobSearchFilters,
  RecommendedJobItem,
} from '../types/jobSeeker';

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

/**
 * Illustrative prototype job listings with simulated AI match explanations.
 * Match percentages and criteria breakdowns are prototype sample records,
 * not predictions from a live AI model.
 */
export const PROTOTYPE_JOB_LISTINGS: RecommendedJobItem[] = [
  {
    id: 'job-rn-city-general',
    title: 'Registered Nurse',
    organization: 'City General Hospital',
    organizationCode: 'CGH',
    logoAccent: 'from-indigo-600 to-blue-600',
    professionalField: 'Healthcare & Nursing',
    location: 'Islamabad, Pakistan',
    jobType: 'Full-time',
    employmentType: 'Full-time',
    workModel: 'On-site',
    experienceLevel: 'Mid Level (2–4 yrs)',
    experienceRequirement: '2–4 years acute clinical nursing',
    matchScore: 95,
    salaryRange: 'PKR 110,000 – 140,000 / mo',
    shortDescription:
      'Deliver direct inpatient nursing care, perform clinical assessments, and coordinate safe medication administration across acute medical wards.',
    matchedSkills: [
      'Patient Care',
      'Clinical Assessment',
      'Medication Administration',
    ],
    missingSkills: ['ICU Experience'],
    postedDate: 'Dec 2, 2026',
    postedAgo: '2 days ago',
    postedDaysAgo: 2,
    matchExplanation: {
      eligibilityStatus: 'Strong Fit',
      summary:
        'Your BSN qualification, 3 years of acute inpatient nursing, and core clinical competencies closely align with City General Hospital’s requirements.',
      criteriaBreakdown: [
        {
          label: 'Patient Care & Clinical Assessment',
          status: 'matched',
          evidence:
            'Verified in profile skills and 3 years of Registered Nurse experience at Al-Shifa Specialty Hospital.',
        },
        {
          label: 'Medication Administration',
          status: 'matched',
          evidence:
            'Matched with core nursing competencies and IV/oral medication safety responsibilities.',
        },
        {
          label: 'BSN Degree & Active Registration',
          status: 'matched',
          evidence:
            'Bachelor of Science in Nursing (BSN) and clinical certifications meet mandatory eligibility.',
        },
        {
          label: 'ICU Experience (Preferred)',
          status: 'missing',
          evidence:
            'Listed as a preferred qualification — not required for eligibility. Adding critical care rotations can strengthen your application.',
        },
      ],
    },
  },
  {
    id: 'job-cn-medcare',
    title: 'Clinical Nurse',
    organization: 'MedCare Hospital',
    organizationCode: 'MCH',
    logoAccent: 'from-blue-600 to-cyan-600',
    professionalField: 'Healthcare & Nursing',
    location: 'Islamabad, Pakistan',
    jobType: 'Full-time',
    employmentType: 'Full-time',
    workModel: 'On-site',
    experienceLevel: 'Mid Level (2–4 yrs)',
    experienceRequirement: '2+ years hospital nursing experience',
    matchScore: 89,
    salaryRange: 'PKR 100,000 – 130,000 / mo',
    shortDescription:
      'Support multidisciplinary care teams with structured patient assessments, post-operative monitoring, and evidence-based care documentation.',
    matchedSkills: [
      'Clinical Assessment',
      'Patient Care',
      'Medication Administration',
    ],
    missingSkills: ['Electronic Health Records (EHR)'],
    postedDate: 'Nov 30, 2026',
    postedAgo: '4 days ago',
    postedDaysAgo: 4,
    matchExplanation: {
      eligibilityStatus: 'Strong Fit',
      summary:
        'Strong overlap across bedside clinical assessment, medication administration, and location preference in Islamabad.',
      criteriaBreakdown: [
        {
          label: 'Clinical Assessment & Patient Care',
          status: 'matched',
          evidence:
            'Directly supported by inpatient nursing workflow experience.',
        },
        {
          label: 'Location & Full-time Availability',
          status: 'matched',
          evidence: 'Matches preferred location (Islamabad) and Full-time type.',
        },
        {
          label: 'Electronic Health Records (EHR)',
          status: 'missing',
          evidence:
            'Preferred digital charting tool not yet listed under your profile skills.',
        },
      ],
    },
  },
  {
    id: 'job-en-healthfirst',
    title: 'Emergency Nurse',
    organization: 'HealthFirst Medical Center',
    organizationCode: 'HFM',
    logoAccent: 'from-violet-600 to-indigo-600',
    professionalField: 'Healthcare & Nursing',
    location: 'Islamabad, Pakistan',
    jobType: 'Full-time',
    employmentType: 'Full-time',
    workModel: 'On-site',
    experienceLevel: 'Mid Level (2–4 yrs)',
    experienceRequirement: '2–5 years emergency or acute care',
    matchScore: 84,
    salaryRange: 'PKR 115,000 – 145,000 / mo',
    shortDescription:
      'Manage high-acuity emergency triage, rapid clinical stabilization, and trauma nursing interventions in a 24/7 emergency department.',
    matchedSkills: ['Emergency Nursing', 'Clinical Assessment', 'Patient Care'],
    missingSkills: ['Trauma Life Support (ATLS)'],
    postedDate: 'Nov 29, 2026',
    postedAgo: '5 days ago',
    postedDaysAgo: 5,
    matchExplanation: {
      eligibilityStatus: 'Eligible',
      summary:
        'Strong alignment with emergency triage and acute patient stabilization skills; ATLS certification is an optional plus.',
      criteriaBreakdown: [
        {
          label: 'Emergency Nursing & Rapid Triage',
          status: 'matched',
          evidence:
            'Matched with Emergency Nursing skill and emergency ward coordination duties.',
        },
        {
          label: 'BLS / ACLS Readiness',
          status: 'matched',
          evidence: 'Aligned with acute emergency department protocols.',
        },
        {
          label: 'Trauma Life Support (ATLS)',
          status: 'missing',
          evidence:
            'Preferred advanced trauma credential not currently detected in profile.',
        },
      ],
    },
  },
  {
    id: 'job-outpatient-shifa',
    title: 'Outpatient Care Nurse',
    organization: 'Shifa International Hospital',
    organizationCode: 'SIH',
    logoAccent: 'from-emerald-600 to-teal-600',
    professionalField: 'Healthcare & Nursing',
    location: 'Islamabad, Pakistan',
    jobType: 'Part-time',
    employmentType: 'Part-time',
    workModel: 'On-site',
    experienceLevel: 'Entry Level (0–1 yrs)',
    experienceRequirement: '1–3 years clinical or outpatient nursing',
    matchScore: 81,
    salaryRange: 'PKR 65,000 – 85,000 / mo',
    shortDescription:
      'Assist specialty outpatient clinics with vitals screening, patient education, vaccination administration, and follow-up care scheduling.',
    matchedSkills: ['Patient Care', 'Medication Administration'],
    missingSkills: ['Pediatric Triage'],
    postedDate: 'Dec 3, 2026',
    postedAgo: '1 day ago',
    postedDaysAgo: 1,
    matchExplanation: {
      eligibilityStatus: 'Eligible',
      summary:
        'You exceed the minimum experience threshold and match core patient care and medication administration criteria.',
      criteriaBreakdown: [
        {
          label: 'Patient Care & Medication Safety',
          status: 'matched',
          evidence: 'Core skills verified in candidate profile.',
        },
        {
          label: 'Part-time Schedule Fit',
          status: 'partial',
          evidence:
            'Your profile lists Full-time preference; this role is Part-time.',
        },
        {
          label: 'Pediatric Triage (Preferred)',
          status: 'missing',
          evidence: 'Optional specialty experience for pediatric clinic shifts.',
        },
      ],
    },
  },
  {
    id: 'job-research-capital',
    title: 'Clinical Research Nurse Coordinator',
    organization: 'Capital Medical Complex',
    organizationCode: 'CMC',
    logoAccent: 'from-sky-600 to-blue-700',
    professionalField: 'Healthcare & Nursing',
    location: 'Rawalpindi, Pakistan',
    jobType: 'Contract',
    employmentType: 'Contract',
    workModel: 'Hybrid',
    experienceLevel: 'Mid Level (2–4 yrs)',
    experienceRequirement: '3+ years nursing or clinical research',
    matchScore: 76,
    salaryRange: 'PKR 125,000 – 155,000 / mo',
    shortDescription:
      'Coordinate clinical trial participant screening, informed consent workflows, protocol compliance, and clinical assessment documentation.',
    matchedSkills: ['Clinical Assessment', 'Patient Care'],
    missingSkills: ['GCP Clinical Trials Certification'],
    postedDate: 'Nov 26, 2026',
    postedAgo: '8 days ago',
    postedDaysAgo: 8,
    matchExplanation: {
      eligibilityStatus: 'Eligible',
      summary:
        'Your 3 years of clinical assessment background match core protocol monitoring duties; GCP certification is preferred.',
      criteriaBreakdown: [
        {
          label: '3+ Years Clinical Background',
          status: 'matched',
          evidence: 'Profile lists 3 years of Registered Nurse experience.',
        },
        {
          label: 'GCP Clinical Trials Certification',
          status: 'missing',
          evidence:
            'Preferred regulatory certification not yet listed on profile.',
        },
      ],
    },
  },
  {
    id: 'job-icu-supervisor-city',
    title: 'Senior ICU Nursing Supervisor',
    organization: 'City General Hospital',
    organizationCode: 'CGH',
    logoAccent: 'from-indigo-700 to-violet-700',
    professionalField: 'Healthcare & Nursing',
    location: 'Lahore, Pakistan',
    jobType: 'Full-time',
    employmentType: 'Full-time',
    workModel: 'On-site',
    experienceLevel: 'Senior Level (5+ yrs)',
    experienceRequirement: '5+ years ICU & ward leadership',
    matchScore: 72,
    salaryRange: 'PKR 165,000 – 210,000 / mo',
    shortDescription:
      'Lead critical care nursing teams, oversee ICU patient safety protocols, manage shift rosters, and mentor junior registered nurses.',
    matchedSkills: [
      'Patient Care',
      'Emergency Nursing',
      'Medication Administration',
    ],
    missingSkills: ['ICU Experience', 'Ward Team Supervision'],
    postedDate: 'Dec 1, 2026',
    postedAgo: '3 days ago',
    postedDaysAgo: 3,
    matchExplanation: {
      eligibilityStatus: 'Partial Fit',
      summary:
        'Strong clinical nursing foundations, though the role requests 5+ years of critical care supervision and is located in Lahore.',
      criteriaBreakdown: [
        {
          label: 'Acute & Emergency Nursing',
          status: 'matched',
          evidence: 'Core clinical skills match unit requirements.',
        },
        {
          label: '5+ Years Leadership Experience',
          status: 'partial',
          evidence: 'Profile currently indicates 3 years of experience.',
        },
        {
          label: 'ICU Experience & Supervision',
          status: 'missing',
          evidence:
            'ICU unit management experience is not currently documented.',
        },
      ],
    },
  },
  {
    id: 'job-quality-intern-medcare',
    title: 'Healthcare Quality & Nursing Intern',
    organization: 'MedCare Hospital',
    organizationCode: 'MCH',
    logoAccent: 'from-teal-600 to-emerald-600',
    professionalField: 'Healthcare & Nursing',
    location: 'Lahore, Pakistan',
    jobType: 'Internship',
    employmentType: 'Internship',
    workModel: 'On-site',
    experienceLevel: 'Entry Level (0–1 yrs)',
    experienceRequirement: '0–1 year / Recent BSN graduate',
    matchScore: 68,
    salaryRange: 'PKR 40,000 / mo stipend',
    shortDescription:
      'Support hospital accreditation audits, patient safety documentation, and clinical quality improvement projects alongside nursing directors.',
    matchedSkills: ['Patient Care', 'Clinical Assessment'],
    missingSkills: ['Hospital Quality Auditing'],
    postedDate: 'Dec 3, 2026',
    postedAgo: '1 day ago',
    postedDaysAgo: 1,
    matchExplanation: {
      eligibilityStatus: 'Eligible',
      summary:
        'Meets BSN and clinical assessment requirements; rated lower primarily because it is an entry-level internship in Lahore.',
      criteriaBreakdown: [
        {
          label: 'BSN Degree & Clinical Fundamentals',
          status: 'matched',
          evidence: 'Matches Bachelor of Science in Nursing degree.',
        },
        {
          label: 'Hospital Quality Auditing',
          status: 'missing',
          evidence: 'Preferred audit exposure not yet listed.',
        },
      ],
    },
  },
  {
    id: 'job-health-data-pulse',
    title: 'Health Informatics Analyst',
    organization: 'PulseHealth Analytics',
    organizationCode: 'PHA',
    logoAccent: 'from-purple-600 to-indigo-600',
    professionalField: 'Data & AI',
    location: 'Karachi, Pakistan',
    jobType: 'Contract',
    employmentType: 'Contract',
    workModel: 'Hybrid',
    experienceLevel: 'Mid Level (2–4 yrs)',
    experienceRequirement: '2+ years clinical or healthcare analytics',
    matchScore: 54,
    salaryRange: 'PKR 140,000 – 180,000 / mo',
    shortDescription:
      'Analyze hospital patient outcomes, triage wait times, and clinical workflow KPIs to guide healthcare operations decisions.',
    matchedSkills: ['Clinical Assessment'],
    missingSkills: ['SQL & Power BI', 'Healthcare Data Modeling'],
    postedDate: 'Nov 25, 2026',
    postedAgo: '9 days ago',
    postedDaysAgo: 9,
    matchExplanation: {
      eligibilityStatus: 'Partial Fit',
      summary:
        'Your clinical domain knowledge is valuable, but technical analytics skills (SQL, BI dashboards) are missing.',
      criteriaBreakdown: [
        {
          label: 'Clinical Domain Knowledge',
          status: 'matched',
          evidence: '3 years of hospital workflow experience.',
        },
        {
          label: 'SQL & Power BI',
          status: 'missing',
          evidence: 'Core data analysis tools not listed in profile.',
        },
      ],
    },
  },
  {
    id: 'job-clinical-saas-medisync',
    title: 'Clinical Software Implementation Specialist',
    organization: 'MediSync Technologies',
    organizationCode: 'MST',
    logoAccent: 'from-slate-700 to-indigo-700',
    professionalField: 'Software & Technology',
    location: 'Remote / Islamabad',
    jobType: 'Full-time',
    employmentType: 'Full-time',
    workModel: 'Remote',
    experienceLevel: 'Entry Level (0–1 yrs)',
    experienceRequirement: '1–3 years clinical or health-tech onboarding',
    matchScore: 49,
    salaryRange: undefined,
    shortDescription:
      'Train hospital nursing staff on digital EHR workflows, gather clinical requirements, and support smooth software rollouts.',
    matchedSkills: ['Clinical Assessment', 'Patient Care'],
    missingSkills: ['HL7 / FHIR Integration', 'SaaS Onboarding'],
    postedDate: 'Nov 27, 2026',
    postedAgo: '7 days ago',
    postedDaysAgo: 7,
    matchExplanation: {
      eligibilityStatus: 'Partial Fit',
      summary:
        'Clinical background helps with clinician training, though health-tech integration skills are required for higher match fit.',
      criteriaBreakdown: [
        {
          label: 'Hospital Nursing Workflow Familiarity',
          status: 'matched',
          evidence: 'Directly supported by Registered Nurse experience.',
        },
        {
          label: 'HL7 / FHIR Integration',
          status: 'missing',
          evidence: 'Technical healthcare interoperability standard not listed.',
        },
      ],
    },
  },
];

export const findJobById = (id: string): RecommendedJobItem | undefined =>
  PROTOTYPE_JOB_LISTINGS.find((job) => job.id === id);

export const loadStoredSavedJobIds = (): string[] => {
  try {
    const raw = window.sessionStorage.getItem(SAVED_JOBS_STORAGE_KEY);
    if (!raw) return ['job-rn-city-general'];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.every((id) => typeof id === 'string')) {
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return ['job-rn-city-general'];
};

export const saveStoredSavedJobIds = (ids: string[]) => {
  try {
    window.sessionStorage.setItem(SAVED_JOBS_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage write errors
  }
};

export const loadStoredJobFilters = (): JobSearchFilters => {
  try {
    const raw = window.sessionStorage.getItem(JOB_FILTERS_STORAGE_KEY);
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

export const saveStoredJobFilters = (filters: JobSearchFilters) => {
  try {
    window.sessionStorage.setItem(
      JOB_FILTERS_STORAGE_KEY,
      JSON.stringify(filters)
    );
  } catch {
    // Ignore storage write errors
  }
};

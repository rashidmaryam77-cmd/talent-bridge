export type JobEmploymentType =
  | 'Full-time'
  | 'Part-time'
  | 'Contract'
  | 'Internship';

export type JobExperienceLevel =
  | 'Entry Level (0–1 yrs)'
  | 'Mid Level (2–4 yrs)'
  | 'Senior Level (5+ yrs)';

export interface MatchCriterionExplanation {
  label: string;
  status: 'matched' | 'missing' | 'partial' | 'uncertain';
  evidence: string;
  mandatory?: boolean;
}

export interface JobMatchExplanation {
  eligibilityStatus: 'Strong Fit' | 'Eligible' | 'Partial Fit' | 'Not Eligible';
  isEligible?: boolean;
  failedMandatoryRequirements?: string[];
  summary: string;
  aiSummary?: string;
  criteriaBreakdown: MatchCriterionExplanation[];
}

export interface RecommendedJobItem {
  id: string;
  title: string;
  organization: string;
  organizationCode: string;
  logoAccent: string;
  professionalField: string;
  location: string;
  jobType: string;
  employmentType: JobEmploymentType;
  workModel: string;
  experienceLevel: JobExperienceLevel;
  experienceRequirement: string;
  matchScore: number;
  salaryRange?: string;
  shortDescription: string;
  matchedSkills: string[];
  missingSkills: string[];
  postedDate: string;
  postedAgo: string;
  postedDaysAgo: number;
  matchExplanation: JobMatchExplanation;
}

export interface JobSearchFilters {
  keyword: string;
  locationQuery: string;
  professionalField: string;
  locationFilter: string;
  jobTypes: JobEmploymentType[];
  experienceLevel: string;
  organization: string;
  minMatchScore: number;
  sortBy: 'relevance' | 'newest' | 'match_score';
  onlySaved: boolean;
}

export type ApplicationStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Shortlisted'
  | 'Interview Scheduled'
  | 'Offer Extended'
  | 'Hired'
  | 'Rejected'
  | 'Withdrawn';

export interface ApplicationInterviewItem {
  interviewId: number;
  roundNumber: number;
  scheduledAt: string | null;
  meetingLink: string | null;
  status: string;
  notes: string | null;
}

export interface JobApplicationItem {
  id: string;
  jobTitle: string;
  organization: string;
  location: string;
  appliedDate: string;
  status: ApplicationStatus;
  matchScore: number;
}

export interface SeekerNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  category: 'match' | 'application' | 'profile';
  unread: boolean;
  targetRoute: SeekerDestinationRoute;
}

export type SeekerDestinationRoute =
  | 'overview'
  | 'profile'
  | 'cv'
  | 'find-jobs'
  | 'recommended-jobs'
  | 'applications'
  | 'job-details'
  | 'settings';

export interface SeekerNavigationContext {
  selectedJob?: RecommendedJobItem;
  selectedApplication?: JobApplicationItem;
  searchQuery?: string;
}

export interface EducationEntry {
  id: string;
  degree: string;
  institution: string;
  fieldOfStudy: string;
  graduationYear: string;
}

export interface WorkExperienceEntry {
  id: string;
  jobTitle: string;
  organization: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  responsibilities: string;
}

export interface CertificationEntry {
  id: string;
  name: string;
  issuingOrganization: string;
  issueDate: string;
}

export interface JobSeekerProfile {
  isDiscoverable: boolean;
  personal: {
    fullName: string;
    email: string;
    phone: string;
    location: string;
    headline: string;
    avatarDataUrl: string | null;
  };
  professional: {
    currentJobTitle: string;
    professionalField: string;
    yearsOfExperience: string;
    employmentStatus: string;
    preferredJobType: string;
  };
  education: EducationEntry[];
  experience: WorkExperienceEntry[];
  skills: string[];
  certifications: CertificationEntry[];
  preferences: {
    preferredLocation: string;
    preferredField: string;
    preferredEmploymentType: string;
    expectedSalary: string;
  };
}

export interface ProfileCompletenessResult {
  percentage: number;
  completedCount: number;
  totalCount: number;
  missingItems: string[];
}

export interface UploadedCvSummary {
  fileName: string;
  fileSizeBytes: number;
  fileFormat: 'PDF' | 'DOCX';
  confirmedAt: string;
  extractedSkillsCount: number;
  certificationsCount: number;
  manuallyEditedCount: number;
}

export type EmployerDestinationRoute =
  | 'overview'
  | 'organization-profile'
  | 'create-vacancy'
  | 'manage-vacancies'
  | 'recommended-candidates'
  | 'applicants'
  | 'recruitment-pipeline'
  | 'settings';

export type EmployerVacancyStatus = 'Active' | 'Closing Soon' | 'Draft' | 'Closed';

export type RequirementPriority = 'mandatory' | 'preferred';

export interface VacancyRequirementItem {
  id: string;
  text: string;
  priority: RequirementPriority;
}

export interface ExtractedVacancyRequirements {
  education: VacancyRequirementItem[];
  experience: VacancyRequirementItem[];
  skills: VacancyRequirementItem[];
  certifications: VacancyRequirementItem[];
  responsibilities: string[];
  otherQualifications: VacancyRequirementItem[];
}

export interface EmployerVacancyItem {
  id: string;
  title: string;
  department: string;
  organization?: string;
  professionalField?: string;
  location: string;
  employmentType: string;
  openings?: number;
  salaryRange?: string;
  experienceLevel?: string;
  applicationDeadline?: string;
  description?: string;
  requirements?: ExtractedVacancyRequirements;
  applicantsCount: number;
  status: EmployerVacancyStatus;
  postedAgo: string;
}

export interface EmployerCandidateItem {
  id: string;
  name: string;
  professionalTitle: string;
  experience: string;
  location: string;
  skills: string[];
  matchScore: number;
  availability: string;
  verifiedCredentials: string;
}

export type EmployerApplicationStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Shortlisted'
  | 'Interview Scheduled'
  | 'Offer Extended'
  | 'New Application';

export interface EmployerApplicationItem {
  id: string;
  candidateName: string;
  vacancyTitle: string;
  appliedDate: string;
  matchScore: number;
  status: EmployerApplicationStatus;
}

export interface EmployerNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  unread: boolean;
  targetRoute: EmployerDestinationRoute;
}

export interface EmployerNavigationContext {
  selectedVacancy?: EmployerVacancyItem;
  selectedCandidate?: EmployerCandidateItem;
  selectedApplication?: EmployerApplicationItem;
  searchQuery?: string;
}

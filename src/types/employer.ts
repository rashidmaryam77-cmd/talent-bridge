import { JobMatchExplanation } from './jobSeeker.js';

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
  extractionSource?: 'gemini' | 'heuristic';
  education: VacancyRequirementItem[];
  experience: VacancyRequirementItem[];
  skills: VacancyRequirementItem[];
  certifications: VacancyRequirementItem[];
  responsibilities: string[];
  otherQualifications: VacancyRequirementItem[];
}

export interface EmployerRecruitmentPreferences {
  preferredExperienceLevel: string;
  preferredQualifications: string[];
  preferredSkills: string[];
  preferredEmploymentTypes: string[];
  preferredWorkArrangements: string[];
  preferredHiringLocations: string[];
}

export interface EmployerNotificationPreferences {
  newApplicantAlerts: boolean;
  newCandidateRecommendations: boolean;
  applicationStatusUpdates: boolean;
  interviewUpdates: boolean;
  emailNotifications: boolean;
}

export type OrganizationProfileVisibility = 'public' | 'applicants_only' | 'private';

export interface EmployerPrivacySettings {
  profileVisibility: OrganizationProfileVisibility;
  showRecruiterContact: boolean;
}

export interface EmployerOrganizationProfile {
  id: string;
  name: string;
  type: string;
  location: string;
  departments: string[];
  accreditation: string;
  primaryRecruiter: string;
  contactEmail: string;
  contactPhone?: string;
  website?: string;
  industry?: string;
  organizationSize?: string;
  summary: string;
  recruitmentPreferences?: EmployerRecruitmentPreferences;
  notificationPreferences?: EmployerNotificationPreferences;
  privacySettings?: EmployerPrivacySettings;
}

export interface ScheduledInterviewResult {
  interviewId: number;
  roundNumber: number;
  scheduledAt: string;
  meetingLink: string | null;
  status: string;
}

export interface EmployerVacancyItem {
  id: string;
  vacancyId?: number;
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

export interface EmployerCandidateVacancyMatch {
  vacancyId: string;
  vacancyTitle: string;
  matchScore: number;
  matchExplanation: JobMatchExplanation;
}

export interface EmployerCandidateItem {
  id: string;
  name: string;
  professionalTitle: string;
  experience: string;
  skills: string[];
  matchScore: number;
  bestVacancyId?: string;
  bestVacancyTitle?: string;
  matchExplanation?: JobMatchExplanation;
  vacancyMatches?: EmployerCandidateVacancyMatch[];
}

export type EmployerApplicationStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Shortlisted'
  | 'Interview Scheduled'
  | 'Offer Extended'
  | 'Hired'
  | 'Rejected'
  | 'Withdrawn'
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

import {
  SharedApplicationRecord,
  SharedRecruitmentStatus,
} from '../data/sharedApplicationsData.js';
import { AuthenticatedUser } from '../types/auth.js';
import {
  EmployerCandidateItem,
  EmployerOrganizationProfile,
  EmployerVacancyItem,
  EmployerVacancyStatus,
  ExtractedVacancyRequirements,
  ScheduledInterviewResult,
} from '../types/employer.js';
import { ApplicationInterviewItem, JobMatchExplanation } from '../types/jobSeeker.js';
import { apiRequest } from './api.js';
import { ensureCsrfToken } from './authService.js';

export interface EmployerOverviewResponse {
  status: string;
  organization: EmployerOrganizationProfile;
  vacancies: EmployerVacancyItem[];
  candidates: EmployerCandidateItem[];
  applications: SharedApplicationRecord[];
}

export interface EmployerOrganizationResponse {
  status: string;
  organization: EmployerOrganizationProfile;
  user?: AuthenticatedUser | null;
  message?: string;
}

export interface ExtractVacancyPayload {
  title: string;
  professionalField?: string;
  experienceLevel?: string;
  description: string;
}

export interface ExtractVacancyResponse {
  status: string;
  requirements: ExtractedVacancyRequirements;
}

export interface CreateVacancyPayload {
  title: string;
  department?: string;
  professionalField: string;
  location: string;
  employmentType: string;
  openings?: number;
  salaryRange?: string;
  experienceLevel?: string;
  applicationDeadline?: string;
  description: string;
  mode: 'draft' | 'publish';
  requirements?: ExtractedVacancyRequirements;
}

export interface EmployerVacancyResponse {
  status: string;
  message?: string;
  vacancy: EmployerVacancyItem;
}

export interface EmployerApplicationStatusResponse {
  status: string;
  message?: string;
  application: SharedApplicationRecord;
}

export interface ScheduleInterviewPayload {
  scheduledAt: string;
  meetingLink?: string;
  notes?: string;
}

export interface ScheduleInterviewResponse {
  status: string;
  message?: string;
  interview: ScheduledInterviewResult;
}

export interface UpdateOrganizationPayload {
  name: string;
  type?: string;
  location?: string;
  accreditation?: string;
  primaryRecruiter?: string;
  contactEmail: string;
  departments: string[];
  summary?: string;
}

export async function fetchEmployerOverview(): Promise<EmployerOverviewResponse> {
  return apiRequest<EmployerOverviewResponse>('/employer/overview', {
    method: 'GET',
  });
}

export async function fetchEmployerOrganization(): Promise<EmployerOrganizationProfile> {
  const response = await apiRequest<EmployerOrganizationResponse>(
    '/employer/organization',
    {
      method: 'GET',
    }
  );
  return response.organization;
}

export async function updateEmployerOrganizationApi(
  payload: UpdateOrganizationPayload
): Promise<EmployerOrganizationResponse> {
  await ensureCsrfToken();
  return apiRequest<EmployerOrganizationResponse>('/employer/organization', {
    method: 'PUT',
    body: payload,
  });
}

export async function extractVacancyRequirementsApi(
  payload: ExtractVacancyPayload
): Promise<ExtractedVacancyRequirements> {
  await ensureCsrfToken();
  const response = await apiRequest<ExtractVacancyResponse>(
    '/employer/vacancies/extract',
    {
      method: 'POST',
      body: payload,
    }
  );
  return response.requirements;
}

export interface EmployerApplicationDetailsResponse {
  status: string;
  application: SharedApplicationRecord & {
    matchExplanation?: JobMatchExplanation;
  };
  candidateProfile: {
    fullName: string;
    email: string;
    phone: string;
    location: string;
    professionalTitle: string;
    yearsOfExperience: string;
    skills: string[];
    education: Array<{
      degree: string;
      institution: string;
      fieldOfStudy: string;
    }>;
    experience: Array<{
      jobTitle: string;
      organization: string;
      startDate: string;
      endDate: string;
      isCurrent: boolean;
      responsibilities: string;
    }>;
    certifications: Array<{
      name: string;
      issuingOrganization: string;
      issueDate: string;
    }>;
    cvDocument: {
      fileName: string;
      fileType: string;
      extractionStatus: string;
      uploadedAt: string;
    } | null;
  };
  statusHistory: Array<{
    oldStatus: string | null;
    newStatus: string;
    changedBy: string;
    changedAt: string;
  }>;
  interviews: ApplicationInterviewItem[];
}

export async function createEmployerVacancyApi(
  payload: CreateVacancyPayload
): Promise<EmployerVacancyResponse> {
  await ensureCsrfToken();
  return apiRequest<EmployerVacancyResponse>('/employer/vacancies', {
    method: 'POST',
    body: payload,
  });
}

export async function updateEmployerVacancyApi(
  vacancyId: string,
  payload: CreateVacancyPayload
): Promise<EmployerVacancyResponse> {
  await ensureCsrfToken();
  return apiRequest<EmployerVacancyResponse>(
    `/employer/vacancies/${encodeURIComponent(vacancyId)}`,
    {
      method: 'PUT',
      body: payload,
    }
  );
}

export async function fetchEmployerApplicationDetails(
  applicationId: string
): Promise<EmployerApplicationDetailsResponse> {
  return apiRequest<EmployerApplicationDetailsResponse>(
    `/employer/applications/${encodeURIComponent(applicationId)}`,
    {
      method: 'GET',
    }
  );
}

export async function updateEmployerVacancyStatusApi(
  vacancyId: string,
  status: EmployerVacancyStatus
): Promise<EmployerVacancyResponse> {
  await ensureCsrfToken();
  return apiRequest<EmployerVacancyResponse>(
    `/employer/vacancies/${encodeURIComponent(vacancyId)}/status`,
    {
      method: 'PATCH',
      body: { status },
    }
  );
}

export async function updateEmployerApplicationStatusApi(
  applicationId: string,
  status: SharedRecruitmentStatus
): Promise<EmployerApplicationStatusResponse> {
  await ensureCsrfToken();
  return apiRequest<EmployerApplicationStatusResponse>(
    `/employer/applications/${encodeURIComponent(applicationId)}/status`,
    {
      method: 'PATCH',
      body: { status },
    }
  );
}

export async function scheduleEmployerInterviewApi(
  applicationId: string,
  payload: ScheduleInterviewPayload
): Promise<ScheduleInterviewResponse> {
  await ensureCsrfToken();
  return apiRequest<ScheduleInterviewResponse>(
    `/employer/applications/${encodeURIComponent(applicationId)}/interviews`,
    {
      method: 'POST',
      body: payload,
    }
  );
}

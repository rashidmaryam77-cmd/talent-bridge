import {
  SharedApplicationRecord,
  SharedRecruitmentStatus,
} from '../data/sharedApplicationsData.js';
import { AuthenticatedUser } from '../types/auth.js';
import {
  EmployerCandidateItem,
  EmployerNotificationPreferences,
  EmployerOrganizationProfile,
  EmployerPrivacySettings,
  EmployerRecruitmentPreferences,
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
  title?: string;
  professionalField?: string;
  experienceLevel?: string;
  description?: string;
  fileName?: string;
  fileSizeBytes?: number;
  fileContentBase64?: string;
}

export interface ExtractedVacancyFields {
  title?: string;
  description?: string;
  professionalField?: string;
  location?: string;
  workArrangement?: string;
  employmentType?: string;
  experienceLevel?: string;
  salaryRange?: string;
}

export interface ExtractVacancyResponse {
  status: string;
  requirements: ExtractedVacancyRequirements;
  extractedFields?: ExtractedVacancyFields;
  usedOcr?: boolean;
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
  contactPhone?: string;
  website?: string;
  industry?: string;
  organizationSize?: string;
  departments: string[];
  summary?: string;
}

export interface EmployerSettingsResponse {
  status: string;
  message?: string;
  organization: EmployerOrganizationProfile;
  recruitmentPreferences: EmployerRecruitmentPreferences;
  notificationPreferences: EmployerNotificationPreferences;
  privacySettings: EmployerPrivacySettings;
  user?: AuthenticatedUser | null;
}

export interface UpdateEmployerSettingsPayload {
  organization?: {
    name: string;
    contactEmail: string;
    primaryRecruiter: string;
    contactPhone?: string;
    website?: string;
    location?: string;
    industry?: string;
    organizationSize?: string;
    summary?: string;
  };
  recruitmentPreferences?: EmployerRecruitmentPreferences;
  notificationPreferences?: Partial<EmployerNotificationPreferences>;
  privacySettings?: Partial<EmployerPrivacySettings>;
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

export async function fetchEmployerSettings(): Promise<EmployerSettingsResponse> {
  return apiRequest<EmployerSettingsResponse>('/employer/settings', {
    method: 'GET',
  });
}

export async function updateEmployerSettingsApi(
  payload: UpdateEmployerSettingsPayload
): Promise<EmployerSettingsResponse> {
  await ensureCsrfToken();
  return apiRequest<EmployerSettingsResponse>('/employer/settings', {
    method: 'PUT',
    body: payload,
  });
}

export function readVacancyPdfAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read the selected PDF file.'));
      }
    };
    reader.onerror = () => {
      reject(new Error('Unable to read the selected PDF file.'));
    };
    reader.readAsDataURL(file);
  });
}

export async function extractVacancyRequirementsApi(
  payload: ExtractVacancyPayload
): Promise<{
  requirements: ExtractedVacancyRequirements;
  extractedFields: ExtractedVacancyFields;
  usedOcr: boolean;
}> {
  await ensureCsrfToken();
  const response = await apiRequest<ExtractVacancyResponse>(
    '/employer/vacancies/extract',
    {
      method: 'POST',
      body: payload,
    }
  );
  return {
    requirements: response.requirements,
    extractedFields: response.extractedFields ?? {},
    usedOcr: Boolean(response.usedOcr),
  };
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

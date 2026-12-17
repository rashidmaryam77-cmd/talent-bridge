import { SharedApplicationRecord } from '../data/sharedApplicationsData.js';
import { apiRequest } from './api.js';
import { ensureCsrfToken } from './authService.js';

export interface SeekerApplicationsListResponse {
  status: string;
  applications: SharedApplicationRecord[];
}

export interface CreateApplicationResponse {
  status: string;
  message?: string;
  application: SharedApplicationRecord;
  alreadyApplied: boolean;
}

export interface WithdrawApplicationResponse {
  status: string;
  message?: string;
  application: SharedApplicationRecord;
}

export async function fetchMyApplications(): Promise<SharedApplicationRecord[]> {
  const response = await apiRequest<SeekerApplicationsListResponse>(
    '/applications',
    {
      method: 'GET',
    }
  );
  return response.applications;
}

export async function applyToVacancyApi(
  vacancyId: string
): Promise<CreateApplicationResponse> {
  await ensureCsrfToken();
  return apiRequest<CreateApplicationResponse>('/applications', {
    method: 'POST',
    body: { vacancyId },
  });
}

export async function withdrawApplicationApi(
  applicationId: string
): Promise<WithdrawApplicationResponse> {
  await ensureCsrfToken();
  return apiRequest<WithdrawApplicationResponse>(
    `/applications/${encodeURIComponent(applicationId)}/withdraw`,
    {
      method: 'POST',
    }
  );
}

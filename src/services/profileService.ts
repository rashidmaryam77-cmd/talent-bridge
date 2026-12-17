import { AuthenticatedUser } from '../types/auth.js';
import { JobSeekerProfile } from '../types/jobSeeker.js';
import { apiRequest } from './api.js';
import { ensureCsrfToken } from './authService.js';

export interface ProfileApiResponse {
  status: string;
  message?: string;
  profile: JobSeekerProfile;
  updatedAt: string;
  user?: AuthenticatedUser | null;
}

export interface DiscoverabilityApiResponse {
  status: string;
  isDiscoverable: boolean;
}

export async function fetchMyProfile(): Promise<ProfileApiResponse> {
  return apiRequest<ProfileApiResponse>('/profile', {
    method: 'GET',
  });
}

export async function updateMyProfile(
  profile: JobSeekerProfile
): Promise<ProfileApiResponse> {
  await ensureCsrfToken();
  return apiRequest<ProfileApiResponse>('/profile', {
    method: 'PUT',
    body: profile,
  });
}

export async function updateMyDiscoverability(
  isDiscoverable: boolean
): Promise<DiscoverabilityApiResponse> {
  await ensureCsrfToken();
  return apiRequest<DiscoverabilityApiResponse>('/profile/discoverability', {
    method: 'PATCH',
    body: { isDiscoverable },
  });
}

export async function deleteMyProfile(): Promise<ProfileApiResponse> {
  await ensureCsrfToken();
  return apiRequest<ProfileApiResponse>('/profile', {
    method: 'DELETE',
  });
}

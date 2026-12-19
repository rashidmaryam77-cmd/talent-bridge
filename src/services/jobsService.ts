import { RecommendedJobItem } from '../types/jobSeeker.js';
import { apiRequest } from './api.js';
import { ensureCsrfToken } from './authService.js';

export interface SeekerJobsResponse {
  status: string;
  jobs: RecommendedJobItem[];
  ineligibleJobs?: RecommendedJobItem[];
  savedJobIds: string[];
}

export interface RecommendedCvSummary {
  fileName: string;
  fileFormat: 'PDF' | 'DOCX';
  fileSizeBytes: number;
  uploadedAt: string;
  extractionStatus: 'EXTRACTED' | 'CONFIRMED' | 'FAILED';
  extractedSkills: string[];
  professionalTitle?: string;
  educationCount: number;
  experienceCount: number;
  certificationsCount: number;
}

export interface SeekerRecommendedJobsResponse {
  status: string;
  hasUploadedCv: boolean;
  cvStatus: 'NONE' | 'EXTRACTED' | 'CONFIRMED' | 'EXTRACTION_FAILED';
  cvSummary: RecommendedCvSummary | null;
  jobs: RecommendedJobItem[];
  savedJobIds: string[];
  message?: string;
}

export interface SeekerJobDetailsResponse {
  status: string;
  job: RecommendedJobItem;
}

export interface ToggleSaveJobResponse {
  status: string;
  message?: string;
  saved: boolean;
  savedJobIds: string[];
}

export async function fetchSeekerJobs(): Promise<SeekerJobsResponse> {
  return apiRequest<SeekerJobsResponse>('/jobs', {
    method: 'GET',
  });
}

export async function fetchRecommendedJobs(): Promise<SeekerRecommendedJobsResponse> {
  return apiRequest<SeekerRecommendedJobsResponse>('/jobs/recommended', {
    method: 'GET',
  });
}

export async function fetchSeekerJobDetails(
  vacancyId: string
): Promise<RecommendedJobItem> {
  const response = await apiRequest<SeekerJobDetailsResponse>(
    `/jobs/${encodeURIComponent(vacancyId)}`,
    {
      method: 'GET',
    }
  );
  return response.job;
}

export async function toggleSaveJobApi(
  vacancyId: string
): Promise<ToggleSaveJobResponse> {
  await ensureCsrfToken();
  return apiRequest<ToggleSaveJobResponse>(
    `/jobs/${encodeURIComponent(vacancyId)}/save`,
    {
      method: 'POST',
    }
  );
}

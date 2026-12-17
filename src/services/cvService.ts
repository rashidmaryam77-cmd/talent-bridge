import { AuthenticatedUser } from '../types/auth.js';
import {
  CertificationEntry,
  EducationEntry,
  JobSeekerProfile,
  UploadedCvSummary,
  WorkExperienceEntry,
} from '../types/jobSeeker.js';
import { API_BASE_URL, apiRequest } from './api.js';
import { ensureCsrfToken } from './authService.js';

export interface ExtractedCvReviewPayload {
  personal: {
    fullName: string;
    professionalTitle: string;
    email: string;
    phone: string;
    location: string;
    yearsOfExperience: string;
  };
  education: EducationEntry[];
  experience: WorkExperienceEntry[];
  skills: Array<{ name: string; origin: 'extracted' | 'manual' }>;
  certifications: CertificationEntry[];
}

export interface UploadCvRequestPayload {
  fileName: string;
  fileFormat: 'PDF' | 'DOCX';
  fileSizeBytes: number;
  fileContentBase64?: string;
}

export interface UploadCvResponse {
  status: string;
  message?: string;
  cvId: number;
  extractedData: ExtractedCvReviewPayload;
  uncertainFields: Record<string, string>;
  extractionSource: 'gemini' | 'heuristic';
}

export interface GetSavedCvResponse {
  status: string;
  cvSummary: UploadedCvSummary | null;
}

export interface ConfirmCvResponse {
  status: string;
  message?: string;
  profile: JobSeekerProfile;
  cvSummary: UploadedCvSummary;
  updatedAt: string;
  user?: AuthenticatedUser | null;
}

export function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read selected CV file.'));
      }
    };
    reader.onerror = () => {
      reject(new Error('Unable to read the selected CV file.'));
    };
    reader.readAsDataURL(file);
  });
}

export async function fetchSavedCv(): Promise<UploadedCvSummary | null> {
  const response = await apiRequest<GetSavedCvResponse>('/cv', {
    method: 'GET',
  });
  return response.cvSummary;
}

export async function uploadAndExtractCv(
  payload: UploadCvRequestPayload
): Promise<UploadCvResponse> {
  await ensureCsrfToken();
  return apiRequest<UploadCvResponse>('/cv/upload', {
    method: 'POST',
    body: payload,
  });
}

export async function confirmCvProfile(
  profile: JobSeekerProfile,
  summary: {
    fileName: string;
    fileSizeBytes: number;
    fileFormat: 'PDF' | 'DOCX';
    manuallyEditedCount: number;
  }
): Promise<ConfirmCvResponse> {
  await ensureCsrfToken();
  return apiRequest<ConfirmCvResponse>('/cv/confirm', {
    method: 'POST',
    body: {
      profile,
      summary,
    },
  });
}

export function getCvDownloadUrl(): string {
  return `${API_BASE_URL}/cv/download`;
}

export async function deleteCvApi(): Promise<{ status: string; message: string }> {
  await ensureCsrfToken();
  return apiRequest<{ status: string; message: string }>('/cv', {
    method: 'DELETE',
  });
}

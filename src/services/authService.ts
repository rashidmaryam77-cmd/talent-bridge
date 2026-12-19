import { AuthenticatedUser } from '../types/auth.js';
import { ApiError, apiRequest } from './api.js';

export interface AuthResponse {
  status: string;
  message?: string;
  user: AuthenticatedUser;
}

export interface GoogleAuthResponse {
  status: string;
  message?: string;
  token: string;
  user: AuthenticatedUser;
  isNewUser: boolean;
  needsRoleDetails: boolean;
}

export interface GoogleOnboardingPayload {
  role: 'JOB_SEEKER' | 'EMPLOYER';
  jobSeeker?: {
    professionalField?: string;
    currentTitle?: string;
    yearsOfExperience?: string;
    location?: string;
  };
  employer?: {
    organizationName: string;
    organizationType?: string;
    organizationLocation?: string;
    recruiterTitle?: string;
  };
}

export interface RegisterRequestPayload {
  role: 'JOB_SEEKER' | 'EMPLOYER';
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  jobSeeker?: {
    professionalField?: string;
    currentTitle?: string;
    yearsOfExperience?: string;
    location?: string;
  };
  employer?: {
    organizationName: string;
    organizationType?: string;
    organizationLocation?: string;
    recruiterTitle?: string;
  };
}

export async function ensureCsrfToken(): Promise<void> {
  await apiRequest('/auth/csrf-token', {
    method: 'GET',
    suppressSessionExpiredEvent: true,
  });
}

export async function registerUser(
  payload: RegisterRequestPayload
): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/register', {
    method: 'POST',
    body: payload,
    suppressSessionExpiredEvent: true,
  });
}

export async function loginUser(
  email: string,
  password: string,
  rememberMe: boolean
): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/login', {
    method: 'POST',
    body: {
      email,
      password,
      rememberMe,
    },
    suppressSessionExpiredEvent: true,
  });
}

export async function loginWithGoogle(
  credential: string,
  intent: 'login' | 'signup',
  role?: 'JOB_SEEKER' | 'EMPLOYER',
  rememberMe = true
): Promise<GoogleAuthResponse> {
  return apiRequest<GoogleAuthResponse>('/auth/google', {
    method: 'POST',
    body: {
      credential,
      intent,
      ...(role ? { role } : {}),
      rememberMe,
    },
    suppressSessionExpiredEvent: true,
  });
}

export async function completeGoogleOnboardingApi(
  payload: GoogleOnboardingPayload
): Promise<AuthResponse> {
  await ensureCsrfToken();
  return apiRequest<AuthResponse>('/auth/google/onboarding', {
    method: 'POST',
    body: payload,
  });
}

export async function fetchCurrentUser(): Promise<AuthenticatedUser | null> {
  try {
    const response = await apiRequest<AuthResponse>('/auth/me', {
      method: 'GET',
      suppressSessionExpiredEvent: true,
    });
    return response.user;
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
      return null;
    }
    return null;
  }
}

export async function logoutUser(): Promise<void> {
  try {
    await ensureCsrfToken();
    await apiRequest('/auth/logout', {
      method: 'POST',
      suppressSessionExpiredEvent: true,
    });
  } catch {
    // Even if session already expired, allow local state to clear
  }
}

export async function changePasswordApi(
  currentPassword: string,
  newPassword: string,
  confirmNewPassword: string
): Promise<void> {
  await ensureCsrfToken();
  await apiRequest('/auth/password', {
    method: 'PATCH',
    body: {
      currentPassword,
      newPassword,
      confirmNewPassword,
    },
  });
}

export async function deleteAccountApi(
  confirmation: 'DELETE',
  currentPassword?: string
): Promise<void> {
  await ensureCsrfToken();
  await apiRequest('/auth/account', {
    method: 'DELETE',
    body: {
      confirmation,
      ...(currentPassword ? { currentPassword } : {}),
    },
    suppressSessionExpiredEvent: true,
  });
}

export interface PasswordResetRequestResponse {
  status: string;
  message: string;
}

export async function requestPasswordResetApi(
  email: string
): Promise<PasswordResetRequestResponse> {
  return apiRequest<PasswordResetRequestResponse>('/auth/forgot-password', {
    method: 'POST',
    body: { email },
    suppressSessionExpiredEvent: true,
  });
}

export async function verifyResetTokenApi(
  token: string
): Promise<{ status: string; valid: boolean }> {
  return apiRequest<{ status: string; valid: boolean }>(
    `/auth/reset-password/verify?token=${encodeURIComponent(token)}`,
    {
      method: 'GET',
      suppressSessionExpiredEvent: true,
    }
  );
}

export async function resetPasswordApi(
  token: string,
  newPassword: string,
  confirmNewPassword: string
): Promise<PasswordResetRequestResponse> {
  return apiRequest<PasswordResetRequestResponse>('/auth/reset-password', {
    method: 'POST',
    body: {
      token,
      newPassword,
      confirmNewPassword,
    },
    suppressSessionExpiredEvent: true,
  });
}

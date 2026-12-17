import {
  AdminAccountStatus,
  AdminAuditEventItem,
  AdminAuditPage,
  AdminCreateUserInput,
  AdminOrganizationInput,
  AdminOrganizationItem,
  AdminProfessionalFieldItem,
  AdminStatsSummary,
  AdminUserIdentityInput,
  AdminUserItem,
} from '../types/admin.js';
import { UserRole } from '../types/auth.js';
import { ApiError, apiRequest, SESSION_EXPIRED_EVENT } from './api.js';
import { ensureCsrfToken } from './authService.js';

export interface AdminOverviewResponse {
  status: string;
  stats: AdminStatsSummary;
  users: AdminUserItem[];
  organizations: AdminOrganizationItem[];
  fields: AdminProfessionalFieldItem[];
  auditLogs: AdminAuditEventItem[];
}

export interface AdminUserMutationResponse {
  status: string;
  message?: string;
  user: AdminUserItem;
}

export interface AdminOrganizationMutationResponse {
  status: string;
  message?: string;
  organization: AdminOrganizationItem;
}

export interface AdminFieldMutationResponse {
  status: string;
  message?: string;
  field: AdminProfessionalFieldItem;
}

export interface ProfessionalFieldPayload {
  name: string;
  description?: string;
  configuredRules?: string;
}

async function fetchProtectedAdminData<T>(path: string, signal?: AbortSignal): Promise<T> {
  try {
    return await apiRequest<T>(path, { signal });
  } catch (error) {
    // A forbidden read means an existing session can no longer display admin data.
    if (error instanceof ApiError && error.status === 403 && !signal?.aborted) {
      window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
    }
    throw error;
  }
}

export function fetchAdminOverview(): Promise<AdminOverviewResponse> {
  return fetchProtectedAdminData<AdminOverviewResponse>('/admin/overview');
}

export function fetchAdminAuditEvents(search: string, before?: number, signal?: AbortSignal) {
  const query = new URLSearchParams();
  if (search) query.set('q', search);
  if (before !== undefined) query.set('before', String(before));
  return fetchProtectedAdminData<AdminAuditPage>(`/admin/audit-events?${query}`, signal);
}

export async function createAdminUserApi(
  payload: AdminCreateUserInput
): Promise<AdminUserItem> {
  await ensureCsrfToken();
  const response = await apiRequest<AdminUserMutationResponse>('/admin/users', {
    method: 'POST',
    body: payload,
  });
  return response.user;
}

export async function updateAdminUserApi(
  userId: string,
  payload: AdminUserIdentityInput
): Promise<AdminUserItem> {
  await ensureCsrfToken();
  const response = await apiRequest<AdminUserMutationResponse>(
    `/admin/users/${encodeURIComponent(userId)}`,
    { method: 'PUT', body: payload }
  );
  return response.user;
}

export async function updateAdminUserStatusApi(
  userId: string,
  status: AdminAccountStatus
): Promise<AdminUserItem> {
  await ensureCsrfToken();
  const response = await apiRequest<AdminUserMutationResponse>(
    `/admin/users/${encodeURIComponent(userId)}/status`,
    {
      method: 'PATCH',
      body: { status },
    }
  );
  return response.user;
}

export async function updateAdminUserRoleApi(
  userId: string,
  role: UserRole
): Promise<AdminUserItem> {
  await ensureCsrfToken();
  const response = await apiRequest<AdminUserMutationResponse>(
    `/admin/users/${encodeURIComponent(userId)}/role`,
    {
      method: 'PATCH',
      body: { role },
    }
  );
  return response.user;
}

export async function updateAdminOrganizationApi(
  organizationId: string,
  payload: AdminOrganizationInput
): Promise<AdminOrganizationItem> {
  await ensureCsrfToken();
  const response = await apiRequest<AdminOrganizationMutationResponse>(
    `/admin/organizations/${encodeURIComponent(organizationId)}`,
    {
      method: 'PUT',
      body: payload,
    }
  );
  return response.organization;
}

export async function deactivateAdminOrganizationApi(
  organizationId: string
): Promise<AdminOrganizationItem> {
  await ensureCsrfToken();
  const response = await apiRequest<AdminOrganizationMutationResponse>(
    `/admin/organizations/${encodeURIComponent(organizationId)}/status`,
    { method: 'PATCH', body: { status: 'INACTIVE' } }
  );
  return response.organization;
}

export async function createAdminFieldApi(
  payload: ProfessionalFieldPayload
): Promise<AdminProfessionalFieldItem> {
  await ensureCsrfToken();
  const response = await apiRequest<AdminFieldMutationResponse>('/admin/fields', {
    method: 'POST',
    body: payload,
  });
  return response.field;
}

export async function updateAdminFieldApi(
  fieldId: string,
  payload: ProfessionalFieldPayload
): Promise<AdminProfessionalFieldItem> {
  await ensureCsrfToken();
  const response = await apiRequest<AdminFieldMutationResponse>(
    `/admin/fields/${encodeURIComponent(fieldId)}`,
    {
      method: 'PUT',
      body: payload,
    }
  );
  return response.field;
}

export async function deactivateAdminFieldApi(fieldId: string): Promise<AdminProfessionalFieldItem> {
  await ensureCsrfToken();
  const response = await apiRequest<AdminFieldMutationResponse>(
    `/admin/fields/${encodeURIComponent(fieldId)}/status`,
    { method: 'PATCH', body: { status: 'INACTIVE' } }
  );
  return response.field;
}

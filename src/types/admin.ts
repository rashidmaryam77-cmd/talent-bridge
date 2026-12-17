import { UserRole } from './auth.js';

export type AdminSectionTab =
  | 'overview'
  | 'users'
  | 'organizations'
  | 'fields'
  | 'audit-logs';

export type AdminAccountStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';

export interface AdminUserIdentityInput {
  fullName: string;
  email: string;
}

export type AdminCreateUserInput = AdminUserIdentityInput & {
  password: string;
  confirmPassword: string;
} & (
  | { role: 'JOB_SEEKER' }
  | {
      role: 'EMPLOYER';
      employer: {
        organizationName: string;
        organizationType?: string;
        organizationLocation?: string;
        organizationDescription?: string;
      };
    }
);

export interface AdminUserItem {
  id: string;
  userId: number;
  name: string;
  email: string;
  role: UserRole;
  status: string;
  contextLabel: string;
  createdAt: string;
}

export interface AdminOrganizationItem {
  id: string;
  organizationId: number;
  name: string;
  type: string | null;
  location: string | null;
  description: string;
  status: string;
  ownerName: string;
  ownerEmail: string;
  vacanciesCount: number;
  createdAt: string;
}

export interface AdminOrganizationInput {
  name: string;
  type?: string;
  location?: string;
  description?: string;
}

export interface AdminProfessionalFieldItem {
  id: string;
  fieldId: number;
  name: string;
  description: string;
  configuredRules: string;
  status: string;
  vacanciesCount: number;
  seekerPreferencesCount: number;
}

export interface AdminAuditEventItem {
  id: string;
  auditId: number;
  actorType: string;
  actorName: string | null;
  actorUserId: number | null;
  action: string;
  targetType: string;
  targetId: number | null;
  createdAt: string;
  transition: { previousStatus: string | null; newStatus: string } | null;
}

export interface AdminAuditPage {
  events: AdminAuditEventItem[];
  nextCursor: number | null;
}

export interface AdminStatsSummary {
  totalUsers: number;
  activeUsers: number;
  jobSeekersCount: number;
  employersCount: number;
  adminsCount: number;
  totalOrganizations: number;
  totalVacancies: number;
  openVacancies: number;
  totalApplications: number;
  totalFields: number;
  totalAuditEvents: number;
}

export type UserRole = 'JOB_SEEKER' | 'EMPLOYER' | 'ADMIN';

export interface AuthenticatedUser {
  id: string;
  userId?: number;
  fullName: string;
  email: string;
  role: UserRole;
  roleLabel: string;
  organizationOrField: string;
  targetDashboardFile: string;
  targetRoute: string;
  status?: string;
  createdAt?: string;
  hasPassword?: boolean;
}

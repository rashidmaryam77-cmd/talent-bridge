export type UserRole = 'job_seeker' | 'employer' | 'admin';

export interface AuthenticatedUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  roleLabel: string;
  organizationOrField: string;
  targetDashboardFile: string;
  targetRoute: string;
}

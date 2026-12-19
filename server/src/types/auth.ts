export const USER_ROLES = {
  JOB_SEEKER: 'JOB_SEEKER',
  EMPLOYER: 'EMPLOYER',
  ADMIN: 'ADMIN',
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export interface AuthJwtPayload {
  sub: string;
  role: UserRole;
  email: string;
}

export interface SafeUserResponse {
  id: string;
  userId: number;
  fullName: string;
  email: string;
  role: UserRole;
  roleLabel: string;
  status: string;
  organizationOrField: string;
  targetDashboardFile: string;
  targetRoute: string;
  createdAt: string;
  hasPassword?: boolean;
}

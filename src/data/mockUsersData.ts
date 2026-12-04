import { AuthenticatedUser } from '../types/auth';

export interface MockPrototypeAccount extends AuthenticatedUser {
  password: string;
  description: string;
  isDefaultDemo?: boolean;
}

export const REGISTERED_USERS_STORAGE_KEY =
  'talentbridge_registered_users_v1';

/**
 * PROTOTYPE ONLY — Default simulated accounts for frontend demonstration.
 * In production, authentication and role resolution must be performed
 * exclusively by a secure backend identity service.
 */
export const DEFAULT_PROTOTYPE_ACCOUNTS: MockPrototypeAccount[] = [
  {
    id: 'demo-seeker-01',
    fullName: 'Sarah Ahmed',
    email: 'sarah.ahmed@talentbridge.demo',
    password: 'Seeker@123',
    role: 'job_seeker',
    roleLabel: 'Job Seeker',
    organizationOrField: 'Registered Nurse • Islamabad, Pakistan',
    targetDashboardFile: 'JobSeekerDashboard.tsx',
    targetRoute: '#/dashboard/job-seeker',
    description: 'CV parsing, AI job recommendations & application tracking',
    isDefaultDemo: true,
  },
  {
    id: 'demo-employer-01',
    fullName: 'David Chen',
    email: 'david.chen@stjude.demo',
    password: 'Employer@123',
    role: 'employer',
    roleLabel: 'Employer',
    organizationOrField: 'St. Jude Hospital • Talent Acquisition Lead',
    targetDashboardFile: 'EmployerDashboard.tsx',
    targetRoute: '#/dashboard/employer',
    description: 'Vacancy creation, candidate matching & hiring pipeline',
    isDefaultDemo: true,
  },
  {
    id: 'demo-admin-01',
    fullName: 'Elena Vance',
    email: 'admin@talentbridge.demo',
    password: 'Admin@123',
    role: 'admin',
    roleLabel: 'Administrator',
    organizationOrField: 'TalentBridge AI Governance & Audit',
    targetDashboardFile: 'AdminDashboard.tsx',
    targetRoute: '#/dashboard/admin',
    description: 'User oversight, organizations, fields & audit logs',
    isDefaultDemo: true,
  },
];

export const loadAllPrototypeAccounts = (): MockPrototypeAccount[] => {
  try {
    const raw = window.sessionStorage.getItem(REGISTERED_USERS_STORAGE_KEY);
    if (!raw) return DEFAULT_PROTOTYPE_ACCOUNTS;
    const extra = JSON.parse(raw) as MockPrototypeAccount[];
    if (Array.isArray(extra)) {
      const defaultsByEmail = new Set(
        DEFAULT_PROTOTYPE_ACCOUNTS.map((a) => a.email.toLowerCase())
      );
      const uniqueExtra = extra.filter(
        (acc) =>
          acc &&
          typeof acc.email === 'string' &&
          !defaultsByEmail.has(acc.email.toLowerCase())
      );
      return [...DEFAULT_PROTOTYPE_ACCOUNTS, ...uniqueExtra];
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_PROTOTYPE_ACCOUNTS;
};

export const registerPrototypeAccount = (
  account: Omit<MockPrototypeAccount, 'isDefaultDemo'>
) => {
  try {
    const existingRaw = window.sessionStorage.getItem(
      REGISTERED_USERS_STORAGE_KEY
    );
    const existing: MockPrototypeAccount[] = existingRaw
      ? (JSON.parse(existingRaw) as MockPrototypeAccount[])
      : [];
    const filtered = existing.filter(
      (item) => item.email.toLowerCase() !== account.email.toLowerCase()
    );
    const next = [...filtered, { ...account, isDefaultDemo: false }];
    window.sessionStorage.setItem(
      REGISTERED_USERS_STORAGE_KEY,
      JSON.stringify(next)
    );
  } catch {
    // Ignore storage write errors
  }
};

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Edit3,
  HelpCircle,
  Loader2,
  LogOut,
  MapPin,
  PlusCircle,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { Footer } from './components/Footer';
import { PlaceholderModal } from './components/PlaceholderModal';
import { BrandLogo } from './components/BrandLogo';
import { EmployerShell } from './components/EmployerShell';
import { JobSeekerShell } from './components/JobSeekerShell';

import { HelpPage } from './pages/HelpPage';
import { JobSeekerHelpPage } from './pages/JobSeekerHelpPage';
import { EmployerHelpPage } from './pages/EmployerHelpPage';
import { RegistrationPage } from './pages/RegistrationPage';
import { GoogleOnboardingPage } from './pages/GoogleOnboardingPage';
import { LoginPage } from './pages/LoginPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { JobSeekerDashboard } from './pages/JobSeekerDashboard';
import { ProfilePage } from './pages/ProfilePage';
import { CVUploadPage } from './pages/CVUploadPage';
import { RecommendedJobsPage } from './pages/RecommendedJobsPage';
import { SettingsPage } from './pages/SettingsPage';
import { EmployerDashboard } from './pages/EmployerDashboard';
import { EmployerSettingsPage } from './pages/EmployerSettingsPage';
import { CreateVacancyPage } from './pages/CreateVacancyPage';
import { AdminDashboard } from './pages/AdminDashboard';

import {
  loadStoredEmployerVacancies,
  loadStoredJobListings,
  saveStoredEmployerVacancies,
  saveStoredJobListings,
} from './data/employerVacanciesData';

import {
  loadStoredSavedJobIds,
  saveStoredSavedJobIds,
} from './data/jobListingsData';

import {
  INITIAL_JOB_SEEKER_PROFILE,
  loadStoredCvSummary,
  loadStoredSeekerProfile,
  saveStoredCvSummary,
  saveStoredSeekerProfile,
} from './data/jobSeekerProfileData';

import {
  loadStoredSharedApplications,
  saveStoredSharedApplications,
  SHARED_RECRUITMENT_STATUSES,
  SharedApplicationRecord,
  SharedRecruitmentStatus,
} from './data/sharedApplicationsData';

import { AuthenticatedUser, UserRole } from './types/auth';

import {
  applyToVacancyApi,
  fetchMyApplications,
  withdrawApplicationApi,
} from './services/applicationsService';

import { SESSION_EXPIRED_EVENT } from './services/api';

import {
  changePasswordApi,
  deleteAccountApi,
  fetchCurrentUser,
  logoutUser,
} from './services/authService';

import {
  createAdminFieldApi,
  createAdminUserApi,
  deactivateAdminOrganizationApi,
  deactivateAdminFieldApi,
  fetchAdminOverview,
  updateAdminFieldApi,
  updateAdminOrganizationApi,
  updateAdminUserApi,
  updateAdminUserRoleApi,
  updateAdminUserStatusApi,
} from './services/adminService';

import {
  confirmCvProfile,
  deleteCvApi,
  fetchSavedCv,
} from './services/cvService';

import {
  createEmployerVacancyApi,
  EmployerApplicationDetailsResponse,
  fetchEmployerApplicationDetails,
  fetchEmployerOverview,
  scheduleEmployerInterviewApi,
  ScheduleInterviewPayload,
  updateEmployerApplicationStatusApi,
  updateEmployerOrganizationApi,
  updateEmployerVacancyApi,
  updateEmployerVacancyStatusApi,
  UpdateOrganizationPayload,
} from './services/employerService';

import {
  fetchRecommendedJobs,
  fetchSeekerJobs,
  RecommendedCvSummary,
  toggleSaveJobApi,
} from './services/jobsService';

import {
  deleteMyProfile,
  fetchMyProfile,
  updateMyDiscoverability,
  updateMyProfile,
} from './services/profileService';

import {
  AdminAccountStatus,
  AdminCreateUserInput,
  AdminOrganizationInput,
  AdminAuditEventItem,
  AdminOrganizationItem,
  AdminProfessionalFieldItem,
  AdminStatsSummary,
  AdminUserIdentityInput,
  AdminUserItem,
} from './types/admin';

import {
  EmployerCandidateItem,
  EmployerDestinationRoute,
  EmployerNavigationContext,
  EmployerOrganizationProfile,
  EmployerVacancyItem,
  EmployerVacancyStatus,
  ScheduledInterviewResult,
} from './types/employer';

import {
  JobSeekerProfile,
  RecommendedJobItem,
  SeekerDestinationRoute,
  SeekerNavigationContext,
  UploadedCvSummary,
} from './types/jobSeeker';

import { PlaceholderAction } from './types/landing';

type DashboardScreenRoute =
  | 'dashboard-job-seeker'
  | 'dashboard-employer'
  | 'dashboard-admin';

type SeekerPlaceholderScreenRoute =
  | 'seeker-profile'
  | 'seeker-cv'
  | 'seeker-find-jobs'
  | 'seeker-recommended-jobs'
  | 'seeker-applications'
  | 'seeker-job-details'
  | 'seeker-settings';

type EmployerPlaceholderScreenRoute =
  | 'employer-organization'
  | 'employer-create-vacancy'
  | 'employer-manage-vacancies'
  | 'employer-candidates'
  | 'employer-applicants'
  | 'employer-pipeline'
  | 'employer-settings';

type ScreenRoute =
  | 'landing'
  | 'help'
  | 'help-job-seeker'
  | 'help-employer'
  | 'register'
  | 'login'
  | 'forgot-password'
  | 'reset-password'
  | 'onboarding'
  | DashboardScreenRoute
  | SeekerPlaceholderScreenRoute
  | EmployerPlaceholderScreenRoute;

const ROLE_TO_DASHBOARD_ROUTE: Record<UserRole, DashboardScreenRoute> = {
  JOB_SEEKER: 'dashboard-job-seeker',
  EMPLOYER: 'dashboard-employer',
  ADMIN: 'dashboard-admin',
};

const DASHBOARD_ROUTE_TO_HASH: Record<DashboardScreenRoute, string> = {
  'dashboard-job-seeker': '#/dashboard/job-seeker',
  'dashboard-employer': '#/dashboard/employer',
  'dashboard-admin': '#/dashboard/admin',
};

const DASHBOARD_ROUTE_TO_ROLE: Record<DashboardScreenRoute, UserRole> = {
  'dashboard-job-seeker': 'JOB_SEEKER',
  'dashboard-employer': 'EMPLOYER',
  'dashboard-admin': 'ADMIN',
};

const SEEKER_PLACEHOLDER_META: Record<
  SeekerPlaceholderScreenRoute,
  {
    title: string;
    routeHash: string;
    description: string;
  }
> = {
  'seeker-profile': {
    title: 'My Profile',
    routeHash: '#/seeker/profile',
    description:
      'Candidate profile editing, nursing license verification, and shift/location preferences.',
  },
  'seeker-cv': {
    title: 'My CV & AI Parsing',
    routeHash: '#/seeker/cv',
    description:
      'PDF/DOCX CV upload, local heuristic extraction, and qualification review.',
  },
  'seeker-find-jobs': {
    title: 'Find Jobs',
    routeHash: '#/seeker/jobs',
    description:
      'Interactive job search, multi-criteria filters, and vacancy discovery.',
  },
  'seeker-recommended-jobs': {
    title: 'Recommended Jobs',
    routeHash: '#/seeker/recommended-jobs',
    description:
      'Job recommendations with explainable deterministic qualification matching.',
  },
  'seeker-applications': {
    title: 'My Applications',
    routeHash: '#/seeker/applications',
    description:
      'Track submitted applications and employer status updates here.',
  },
  'seeker-job-details': {
    title: 'Job Details & Match Explanation',
    routeHash: '#/seeker/jobs/details',
    description:
      'Review the selected vacancy criteria and submit an application.',
  },
  'seeker-settings': {
    title: 'Account Settings',
    routeHash: '#/seeker/settings',
    description:
      'Manage your account security and update your password in the database.',
  },
};

const EMPLOYER_PLACEHOLDER_META: Record<
  EmployerPlaceholderScreenRoute,
  {
    title: string;
    routeHash: string;
    description: string;
  }
> = {
  'employer-organization': {
    title: 'Organization Profile',
    routeHash: '#/employer/organization',
    description:
      'Organization profile used across published vacancies and candidate matching.',
  },
  'employer-create-vacancy': {
    title: 'Create Vacancy',
    routeHash: '#/employer/vacancies/new',
    description:
      'Vacancy authoring, AI-assisted requirement extraction, and publication review.',
  },
  'employer-manage-vacancies': {
    title: 'Manage Vacancies',
    routeHash: '#/employer/vacancies',
    description:
      'All active and draft vacancies are listed below.',
  },
  'employer-candidates': {
    title: 'Recommended Candidates',
    routeHash: '#/employer/candidates',
    description:
      'Browse AI-recommended candidates synced with live Job Seeker profile updates.',
  },
  'employer-applicants': {
    title: 'Applicants',
    routeHash: '#/employer/applicants',
    description:
      'Review incoming applications from the shared store and manually update recruitment statuses. Status changes sync immediately to the Job Seeker portal.',
  },
  'employer-pipeline': {
    title: 'Recruitment Pipeline',
    routeHash: '#/employer/pipeline',
    description:
      'Manually advance candidates across recruitment stages below. AI never auto-rejects or auto-hires — all status updates remain human-controlled and sync to Job Seekers.',
  },
  'employer-settings': {
    title: 'Employer Settings',
    routeHash: '#/employer/settings',
    description:
      'Manage your recruiter account security and update your password in the database.',
  },
};

const isDashboardRoute = (route: ScreenRoute): route is DashboardScreenRoute =>
  route === 'dashboard-job-seeker' ||
  route === 'dashboard-employer' ||
  route === 'dashboard-admin';

const isSeekerPlaceholderRoute = (
  route: ScreenRoute
): route is SeekerPlaceholderScreenRoute =>
  route === 'seeker-profile' ||
  route === 'seeker-cv' ||
  route === 'seeker-find-jobs' ||
  route === 'seeker-recommended-jobs' ||
  route === 'seeker-applications' ||
  route === 'seeker-job-details' ||
  route === 'seeker-settings';

const isEmployerPlaceholderRoute = (
  route: ScreenRoute
): route is EmployerPlaceholderScreenRoute =>
  route === 'employer-organization' ||
  route === 'employer-create-vacancy' ||
  route === 'employer-manage-vacancies' ||
  route === 'employer-candidates' ||
  route === 'employer-applicants' ||
  route === 'employer-pipeline' ||
  route === 'employer-settings';

const extractResetTokenFromLocation = (search: string, hash: string): string => {
  const searchParams = new URLSearchParams(search);
  const fromSearch = searchParams.get('token');
  if (fromSearch) return fromSearch.trim();
  const qIndex = hash.indexOf('?');
  if (qIndex >= 0) {
    const hashParams = new URLSearchParams(hash.slice(qIndex + 1));
    const fromHash = hashParams.get('token');
    if (fromHash) return fromHash.trim();
  }
  return '';
};

const setHashRoute = (hashRoute: string) => {
  if (window.location.pathname !== '/' || window.location.search) {
    window.history.pushState(null, '', `/${hashRoute}`);
  } else if (window.location.hash !== hashRoute) {
    window.location.hash = hashRoute;
  }
};

const parseScreenFromLocation = (pathname: string, hash: string): ScreenRoute => {
  const normalizedPath = pathname.replace(/\/+$/, '') || '/';
  const hashPath = hash.split('?')[0];

  if (hashPath === '#/forgot-password') return 'forgot-password';
  if (hashPath === '#/reset-password') return 'reset-password';
  if (hashPath === '#/help') return 'help';
  if (hashPath === '#/help/job-seeker') return 'help-job-seeker';
  if (hashPath === '#/help/employer') return 'help-employer';
  if (hashPath === '#/register') return 'register';
  if (hashPath === '#/login') return 'login';
  if (hashPath === '#/onboarding') return 'onboarding';
  if (hashPath === '#/dashboard/job-seeker') return 'dashboard-job-seeker';
  if (hashPath === '#/dashboard/employer') return 'dashboard-employer';
  if (hashPath === '#/dashboard/admin') return 'dashboard-admin';
  if (hashPath === '#/seeker/profile') return 'seeker-profile';
  if (hashPath === '#/seeker/cv') return 'seeker-cv';
  if (hashPath === '#/seeker/jobs') return 'seeker-find-jobs';
  if (hashPath.startsWith('#/seeker/jobs/')) return 'seeker-job-details';
  if (hashPath === '#/seeker/recommended-jobs') return 'seeker-recommended-jobs';
  if (
    hashPath === '#/seeker/applications' ||
    hashPath.startsWith('#/seeker/applications/')
  ) {
    return 'seeker-applications';
  }
  if (hashPath === '#/seeker/settings') return 'seeker-settings';
  if (hashPath === '#/employer/organization') return 'employer-organization';
  if (hashPath === '#/employer/vacancies/new') return 'employer-create-vacancy';
  if (
    hashPath === '#/employer/vacancies' ||
    hashPath.startsWith('#/employer/vacancies/')
  ) {
    return 'employer-manage-vacancies';
  }
  if (
    hashPath === '#/employer/candidates' ||
    hashPath.startsWith('#/employer/candidates/')
  ) {
    return 'employer-candidates';
  }
  if (
    hashPath === '#/employer/applicants' ||
    hashPath.startsWith('#/employer/applicants/')
  ) {
    return 'employer-applicants';
  }
  if (hashPath === '#/employer/pipeline') return 'employer-pipeline';
  if (hashPath === '#/employer/settings') return 'employer-settings';

  if (normalizedPath === '/forgot-password') return 'forgot-password';
  if (normalizedPath === '/reset-password') return 'reset-password';
  if (normalizedPath === '/login') return 'login';
  if (normalizedPath === '/register') return 'register';
  if (normalizedPath === '/help') return 'help';
  if (normalizedPath === '/help/job-seeker') return 'help-job-seeker';
  if (normalizedPath === '/help/employer') return 'help-employer';
  return 'landing';
};

const getSharedStatusBadgeClass = (status: SharedRecruitmentStatus): string => {
  switch (status) {
    case 'Offer Extended':
      return 'bg-emerald-100 text-emerald-800 ring-emerald-300';
    case 'Hired':
      return 'bg-emerald-600 text-white ring-emerald-700';
    case 'Rejected':
      return 'bg-rose-100 text-rose-800 ring-rose-300';
    case 'Interview Scheduled':
      return 'bg-emerald-50 text-emerald-700 ring-emerald-200';
    case 'Shortlisted':
      return 'bg-indigo-50 text-indigo-700 ring-indigo-200';
    case 'Under Review':
      return 'bg-blue-50 text-blue-700 ring-blue-200';
    case 'Submitted':
      return 'bg-slate-100 text-slate-700 ring-slate-200';
    case 'Withdrawn':
      return 'bg-rose-50 text-rose-700 ring-rose-200';
  }
};

const AccountPasswordSettingsCard: React.FC<{ user: AuthenticatedUser }> = ({
  user,
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError(null);
    setSuccess(null);

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('New passwords do not match.');
      return;
    }

    setSaving(true);
    try {
      await changePasswordApi(currentPassword, newPassword, confirmNewPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setSuccess('Password updated and audit logged.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update password.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs">
      <p className="font-display text-sm font-bold text-slate-900">
        Security &amp; Password ({user.email})
      </p>
      <p className="mt-0.5 text-slate-600">
        Change your account password. Changes are saved immediately with bcrypt
        hashing.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-medium text-rose-800"
        >
          {error}
        </div>
      )}
      {success && (
        <div
          role="status"
          className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 font-medium text-emerald-900"
        >
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-3 grid gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block font-semibold text-slate-700">
            Current Password *
          </label>
          <input placeholder="Enter your current password"
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block font-semibold text-slate-700">
            New Password *
          </label>
          <input placeholder="At least 8 characters"
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block font-semibold text-slate-700">
            Confirm New Password *
          </label>
          <div className="flex gap-2">
            <input placeholder="Re-enter your new password"
              type="password"
              required
              minLength={8}
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={saving}
              className="shrink-0 rounded-xl bg-indigo-600 px-3.5 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Update'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

interface TemporaryDashboardRouteViewProps {
  user: AuthenticatedUser;
  accessNotice: string | null;
  onBackToHome: () => void;
  onLogout: () => void;
}

const TemporaryDashboardRouteView: React.FC<
  TemporaryDashboardRouteViewProps
> = ({ user, accessNotice, onBackToHome, onLogout }) => {
  const RoleIcon =
    user.role === 'JOB_SEEKER'
      ? Briefcase
      : user.role === 'EMPLOYER'
        ? Building2
        : Shield;

  return (
    <div className="bg-hero-mesh relative flex min-h-screen flex-col">
      <div className="bg-subtle-grid pointer-events-none fixed inset-0 opacity-50" />

      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={onBackToHome}
            className="text-left focus:outline-none"
            aria-label="Return to TalentBridge AI Landing Page"
          >
            <BrandLogo />
          </button>

          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 sm:inline-flex">
              <RoleIcon className="h-3.5 w-3.5" />
              {user.roleLabel}
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-red-50 hover:text-red-700 sm:text-sm"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        {accessNotice && (
          <div
            role="status"
            className="mb-5 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs leading-relaxed text-amber-900 shadow-sm"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>{accessNotice}</span>
          </div>
        )}

        <section className="rounded-3xl border border-slate-200/90 bg-white p-7 shadow-elevated sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Role-Based Redirection Active
            </span>
          </div>

          <h1 className="mt-5 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {user.roleLabel} Dashboard
          </h1>

          <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
            Signed in as{' '}
            <span className="font-semibold text-slate-900">
              {user.fullName}
            </span>{' '}
            (<span className="font-mono text-xs text-slate-700">{user.email}</span>
            ).
          </p>

          <dl className="mt-6 grid gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 text-xs sm:grid-cols-2">
            <div>
              <dt className="font-medium text-slate-500">Authenticated Role</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">
                {user.roleLabel}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500">Profile Context</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">
                {user.organizationOrField}
              </dd>
            </div>
          </dl>

          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 py-3 text-xs text-indigo-900">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
            <span>
              Role-based route protection is enabled: this session can only view
              the <strong>{user.roleLabel}</strong> destination and cannot open
              other roles&apos; dashboards.
            </span>
          </div>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md"
            >
              <LogOut className="h-4 w-4" />
              Logout to Landing Page
            </button>
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Landing Page
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};

interface TemporarySeekerRouteViewProps {
  route: SeekerPlaceholderScreenRoute;
  user: AuthenticatedUser;
  profile: JobSeekerProfile;
  recommendedJobsCount?: number;
  jobListings: RecommendedJobItem[];
  ineligibleJobs?: RecommendedJobItem[];
  applications: SharedApplicationRecord[];
  context: SeekerNavigationContext | null;
  onNavigate: (
    route: SeekerDestinationRoute,
    context?: SeekerNavigationContext
  ) => void;
  onBackToRecommendedJobs: () => void;
  onApplyJob: (job: RecommendedJobItem) => Promise<void>;
  onWithdrawApplication: (applicationId: string) => Promise<void>;
  onDeleteProfileData?: () => Promise<void>;
  onBackToHome: () => void;
  onLogout: () => void;
}

const TemporarySeekerRouteView: React.FC<TemporarySeekerRouteViewProps> = ({
  route,
  user,
  profile,
  recommendedJobsCount = 0,
  jobListings,
  ineligibleJobs = [],
  applications,
  context,
  onNavigate,
  onBackToRecommendedJobs,
  onApplyJob,
  onWithdrawApplication,
  onDeleteProfileData,
  onBackToHome,
  onLogout,
}) => {
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const meta = SEEKER_PLACEHOLDER_META[route];
  const shellActiveRoute: SeekerDestinationRoute =
    route === 'seeker-applications'
      ? 'applications'
      : route === 'seeker-job-details'
        ? 'job-details'
        : route === 'seeker-settings'
          ? 'settings'
          : 'overview';
  const hashJobId =
    route === 'seeker-job-details' &&
    window.location.hash.startsWith('#/seeker/jobs/')
      ? window.location.hash.replace('#/seeker/jobs/', '')
      : '';
  const allAvailableJobs = [...jobListings, ...ineligibleJobs];
  const selectedJob =
    route === 'seeker-job-details'
      ? context?.selectedJob ||
        (hashJobId ? allAvailableJobs.find((j) => j.id === hashJobId) : undefined)
      : undefined;

  const hashAppId =
    route === 'seeker-applications' &&
    window.location.hash.startsWith('#/seeker/applications/')
      ? window.location.hash.replace('#/seeker/applications/', '')
      : '';
  const highlightedApplication =
    route === 'seeker-applications'
      ? applications.find(
          (a) =>
            a.id === (context?.selectedApplication?.id || hashAppId)
        )
      : undefined;

  const alreadyApplied = selectedJob
    ? applications.some(
        (app) =>
          app.status !== 'Withdrawn' &&
          (app.jobId === selectedJob.id ||
            (app.vacancyTitle.toLowerCase() === selectedJob.title.toLowerCase() &&
              app.organization.toLowerCase() ===
                selectedJob.organization.toLowerCase()))
      )
    : false;

  const handleApplyClick = async () => {
    if (!selectedJob || actionBusyId) return;
    setActionError(null);
    setActionBusyId(selectedJob.id);
    try {
      await onApplyJob(selectedJob);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Unable to submit application right now.'
      );
    } finally {
      setActionBusyId(null);
    }
  };

  const handleWithdrawClick = async (applicationId: string) => {
    if (actionBusyId) return;
    setActionError(null);
    setActionBusyId(applicationId);
    try {
      await onWithdrawApplication(applicationId);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Unable to withdraw application right now.'
      );
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <JobSeekerShell
      activeRoute={shellActiveRoute}
      user={user}
      profile={profile}
      headerTitle={selectedJob ? selectedJob.title : meta.title}
      headerSubtitle={meta.description}
      recommendedJobsCount={recommendedJobsCount}
      applicationsCount={applications.length}
      onNavigate={onNavigate}
      onNavigateToLanding={onBackToHome}
      onLogout={onLogout}
    >
      <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-elevated sm:p-8">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          {selectedJob ? selectedJob.title : meta.title}
        </h1>

        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          {meta.description}
        </p>

          {/* Selected Job Context (from View Details) */}
          {selectedJob && (() => {
            const isSelectedJobEligible =
              selectedJob.matchExplanation.isEligible ??
              selectedJob.matchExplanation.eligibilityStatus !== 'Not Eligible';
            const failedMandatoryItems =
              selectedJob.matchExplanation.criteriaBreakdown.filter(
                (item) => item.mandatory && item.status !== 'matched'
              );
            const fallbackFailedMandatory =
              selectedJob.matchExplanation.failedMandatoryRequirements ?? [];

            return (
              <div className="mt-5 space-y-4">
                <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-display text-base font-bold text-slate-900">
                        {selectedJob.title}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                          <Building2 className="h-3.5 w-3.5 text-slate-400" />
                          {selectedJob.organization}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {selectedJob.location}
                        </span>
                        <span>• {selectedJob.employmentType}</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${
                          isSelectedJobEligible
                            ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                            : 'bg-rose-50 text-rose-700 ring-rose-200'
                        }`}
                      >
                        {isSelectedJobEligible ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        )}
                        {isSelectedJobEligible
                          ? `Eligible (${selectedJob.matchExplanation.eligibilityStatus})`
                          : 'Not Eligible'}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-3 py-1 font-mono text-xs font-bold text-white">
                        <Sparkles className="h-3.5 w-3.5" />
                        {selectedJob.matchScore}% Match
                      </span>
                    </div>
                  </div>

                  {selectedJob.salaryRange && (
                    <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200/80">
                      <Banknote className="h-3.5 w-3.5 text-emerald-600" />
                      {selectedJob.salaryRange}
                    </p>
                  )}

                  <p className="mt-3 text-xs leading-relaxed text-slate-700">
                    {selectedJob.shortDescription}
                  </p>

                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {selectedJob.matchedSkills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200/80"
                      >
                        Matched: {skill}
                      </span>
                    ))}
                    {selectedJob.missingSkills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900 ring-1 ring-amber-200/80"
                      >
                        Missing: {skill}
                      </span>
                    ))}
                  </div>
                </div>

                {!isSelectedJobEligible && (
                  <div
                    role="alert"
                    className="rounded-2xl border border-amber-300 bg-amber-50/90 p-4 text-xs text-amber-950"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <div className="space-y-2">
                        <p className="font-bold text-amber-950">
                          Mandatory Requirements Not Fully Met
                        </p>
                        <p className="leading-relaxed">
                          You do not meet all the mandatory requirements for this position. However, you can still submit your application, and the employer may review your profile.
                        </p>
                        {(failedMandatoryItems.length > 0 ||
                          fallbackFailedMandatory.length > 0) && (
                          <div>
                            <p className="font-semibold text-rose-900">
                              Missing or unverified mandatory requirements:
                            </p>
                            <ul className="mt-1.5 space-y-1">
                              {failedMandatoryItems.length > 0
                                ? failedMandatoryItems.map((item) => (
                                    <li
                                      key={item.label}
                                      className="flex flex-wrap items-center gap-1.5"
                                    >
                                      <span
                                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                          item.status === 'uncertain'
                                            ? 'bg-violet-100 text-violet-800'
                                            : 'bg-rose-100 text-rose-800'
                                        }`}
                                      >
                                        {item.status === 'uncertain'
                                          ? 'Unverified'
                                          : 'Missing'}
                                      </span>
                                      <span className="font-semibold text-slate-900">
                                        {item.label}
                                      </span>
                                      <span className="text-slate-600">
                                        — {item.evidence}
                                      </span>
                                    </li>
                                  ))
                                : fallbackFailedMandatory.map((label) => (
                                    <li key={label} className="font-semibold text-rose-900">
                                      • {label}
                                    </li>
                                  ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 text-xs">
                  <p className="font-bold tracking-wider text-slate-500 uppercase">
                    Matching Explanation &amp; Criteria Breakdown
                  </p>
                  {selectedJob.matchExplanation.aiSummary && (
                    <p className="mt-1.5 text-[11px] font-semibold text-indigo-700">
                      Gemini explanation; deterministic rules govern eligibility and scores.
                    </p>
                  )}
                  <p className="mt-1.5 leading-relaxed text-slate-700">
                    {selectedJob.matchExplanation.aiSummary ||
                      selectedJob.matchExplanation.summary}
                  </p>
                  <ul className="mt-3 space-y-1.5">
                    {selectedJob.matchExplanation.criteriaBreakdown.map((item) => (
                      <li
                        key={item.label}
                        className="flex items-start gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2"
                      >
                        <span
                          className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            item.status === 'matched'
                              ? 'bg-emerald-100 text-emerald-800'
                              : item.status === 'uncertain'
                                ? 'bg-violet-100 text-violet-800'
                                : item.status === 'partial'
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {item.status === 'uncertain' ? 'Unverified' : item.status}
                        </span>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900">
                            {item.label}
                            {item.mandatory && (
                              <span className="ml-1.5 rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                                Mandatory
                              </span>
                            )}
                          </p>
                          <p className="text-slate-600">{item.evidence}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })()}

          {/* Live Shared Applications List on My Applications */}
          {route === 'seeker-applications' && (
            <div className="mt-5 space-y-3">
              {highlightedApplication && (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs font-semibold text-emerald-900"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    Showing application for{' '}
                    <strong>{highlightedApplication.vacancyTitle}</strong> at{' '}
                    {highlightedApplication.organization} — Current Status:{' '}
                    <strong>{highlightedApplication.status}</strong>.
                  </span>
                </div>
              )}

              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                    Your Submitted Applications ({applications.length})
                  </p>
                  <button
                    type="button"
                    onClick={onBackToRecommendedJobs}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                  >
                    Browse More Jobs →
                  </button>
                </div>

                {applications.length === 0 ? (
                  <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center">
                    <p className="font-display text-sm font-bold text-slate-900">
                      You have not submitted any applications yet
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Explore open vacancies or upload your CV to discover matched roles and apply.
                    </p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onNavigate('find-jobs')}
                        className="rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:from-indigo-700 hover:to-blue-700"
                      >
                        Find Jobs
                      </button>
                      <button
                        type="button"
                        onClick={onBackToRecommendedJobs}
                        className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        View Recommended Jobs
                      </button>
                    </div>
                  </div>
                ) : (
                <ul className="mt-3 space-y-2.5 text-xs">
                  {applications.map((app) => {
                    const isFocused = highlightedApplication?.id === app.id;
                    return (
                      <li
                        key={app.id}
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-4 py-3 ring-1 ${
                          isFocused
                            ? 'ring-2 ring-indigo-500'
                            : 'ring-slate-200/80'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-display text-sm font-bold text-slate-900">
                            {app.vacancyTitle}
                          </p>
                          <p className="mt-0.5 text-slate-600">
                            {app.organization} • {app.location} • Applied{' '}
                            {app.appliedDate}
                          </p>
                          {app.eligibilityStatus && (
                            <p className="mt-1 text-[11px] text-slate-600">
                              <span
                                className={`mr-1.5 inline-flex items-center rounded-full px-2 py-0.5 font-semibold ring-1 ${
                                  app.isEligible === false ||
                                  app.eligibilityStatus === 'Not Eligible'
                                    ? 'bg-rose-50 text-rose-700 ring-rose-200'
                                    : 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                                }`}
                              >
                                {app.isEligible === false ||
                                app.eligibilityStatus === 'Not Eligible'
                                  ? 'Not Eligible'
                                  : 'Eligible'}
                              </span>
                              {app.failedMandatoryRequirements &&
                              app.failedMandatoryRequirements.length > 0 ? (
                                <span className="text-amber-800">
                                  Missing/unverified mandatory:{' '}
                                  {app.failedMandatoryRequirements.join(', ')}
                                </span>
                              ) : (
                                app.matchExplanation?.summary
                              )}
                            </p>
                          )}
                          {app.interviews && app.interviews.length > 0 && (
                            <div className="mt-2 space-y-1">
                              {app.interviews.map((iv) => (
                                <p
                                  key={iv.interviewId}
                                  className="inline-flex flex-wrap items-center gap-2 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-900 ring-1 ring-emerald-200/80"
                                >
                                  <Calendar className="h-3 w-3 text-emerald-600" />
                                  <span>
                                    Round {iv.roundNumber}:{' '}
                                    {iv.scheduledAt
                                      ? new Date(iv.scheduledAt).toLocaleString()
                                      : 'Scheduled'}
                                  </span>
                                  {iv.meetingLink && (
                                    <a
                                      href={iv.meetingLink}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="font-semibold text-indigo-700 underline"
                                    >
                                      Join Meeting
                                    </a>
                                  )}
                                </p>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700">
                            {app.matchScore}% Fit
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${getSharedStatusBadgeClass(
                              app.status
                            )}`}
                          >
                            {app.status}
                          </span>
                          {app.status !== 'Withdrawn' &&
                            app.status !== 'Hired' &&
                            app.status !== 'Rejected' && (
                            <button
                              type="button"
                              disabled={actionBusyId === app.id}
                              onClick={() => handleWithdrawClick(app.id)}
                              className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50"
                            >
                              {actionBusyId === app.id
                                ? 'Withdrawing...'
                                : 'Withdraw'}
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
                )}
              </div>
            </div>
          )}

          {route === 'seeker-settings' && (
            <>
              <AccountPasswordSettingsCard user={user} />
              {onDeleteProfileData && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200/80 bg-rose-50/60 p-4 text-xs">
                  <div>
                    <p className="font-display text-sm font-bold text-rose-900">
                      Clear Profile Data
                    </p>
                    <p className="mt-0.5 text-rose-800/80">
                      Remove your saved skills, education, experience, certifications, and preferences from your profile.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={actionBusyId === 'delete-profile'}
                    onClick={async () => {
                      setActionError(null);
                      setActionBusyId('delete-profile');
                      try {
                        await onDeleteProfileData();
                      } catch (err) {
                        setActionError(
                          err instanceof Error
                            ? err.message
                            : 'Unable to clear profile data.'
                        );
                      } finally {
                        setActionBusyId(null);
                      }
                    }}
                    className="rounded-xl border border-rose-300 bg-white px-3.5 py-2 font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                  >
                    {actionBusyId === 'delete-profile'
                      ? 'Clearing...'
                      : 'Delete Profile Data'}
                  </button>
                </div>
              )}
            </>
          )}

          {actionError && (
            <div
              role="alert"
              className="mt-5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
            >
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{actionError}</span>
            </div>
          )}

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {selectedJob && (
              <button
                type="button"
                disabled={alreadyApplied || actionBusyId === selectedJob.id}
                onClick={handleApplyClick}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
              >
                {actionBusyId === selectedJob.id ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Submitting Application...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    {alreadyApplied ? 'Application Submitted' : 'Apply Now'}
                  </>
                )}
              </button>
            )}
            {route === 'seeker-job-details' && (
              <button
                type="button"
                onClick={onBackToRecommendedJobs}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-5 py-2.5 text-sm font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Recommended Jobs
              </button>
            )}
          </div>
      </section>
    </JobSeekerShell>
  );
};

interface TemporaryEmployerRouteViewProps {
  route: EmployerPlaceholderScreenRoute;
  user: AuthenticatedUser;
  organization: EmployerOrganizationProfile | null;
  vacancies: EmployerVacancyItem[];
  candidates: EmployerCandidateItem[];
  applications: SharedApplicationRecord[];
  context: EmployerNavigationContext | null;
  onUpdateOrganization: (payload: UpdateOrganizationPayload) => Promise<void>;
  onUpdateVacancyStatus: (
    vacancyId: string,
    status: EmployerVacancyStatus
  ) => Promise<void>;
  onUpdateApplicationStatus: (
    applicationId: string,
    status: SharedRecruitmentStatus
  ) => Promise<void>;
  onScheduleInterview: (
    applicationId: string,
    payload: ScheduleInterviewPayload
  ) => Promise<ScheduledInterviewResult>;
  onSelectCandidate: (candidate: EmployerCandidateItem) => void;
  onEditVacancy: (vacancy: EmployerVacancyItem) => void;
  onNavigate: (
    route: EmployerDestinationRoute,
    context?: EmployerNavigationContext
  ) => void;
  onCreateVacancy: () => void;
  onOpenPipeline: () => void;
  onBackToHome: () => void;
  onLogout: () => void;
}

const EMPLOYER_VACANCY_STATUSES: EmployerVacancyStatus[] = [
  'Active',
  'Closing Soon',
  'Draft',
  'Closed',
];

const TemporaryEmployerRouteView: React.FC<TemporaryEmployerRouteViewProps> = ({
  route,
  user,
  organization,
  vacancies,
  candidates,
  applications,
  context,
  onUpdateOrganization,
  onUpdateVacancyStatus,
  onUpdateApplicationStatus,
  onScheduleInterview,
  onSelectCandidate,
  onEditVacancy,
  onNavigate,
  onCreateVacancy,
  onOpenPipeline,
  onBackToHome,
  onLogout,
}) => {
  const meta = EMPLOYER_PLACEHOLDER_META[route];
  const shellActiveRoute: EmployerDestinationRoute =
    route === 'employer-organization'
      ? 'organization-profile'
      : route === 'employer-manage-vacancies'
        ? 'manage-vacancies'
        : route === 'employer-candidates'
          ? 'recommended-candidates'
          : route === 'employer-applicants'
            ? 'applicants'
            : route === 'employer-pipeline'
              ? 'recruitment-pipeline'
              : 'settings';
  const liveOrg: EmployerOrganizationProfile = organization || {
    id: '',
    name: '',
    type: '',
    location: '',
    departments: [],
    accreditation: '',
    primaryRecruiter: '',
    contactEmail: '',
    summary: '',
  };

  const [isEditingOrg, setIsEditingOrg] = useState(false);
  const [orgName, setOrgName] = useState(liveOrg.name);
  const [orgType, setOrgType] = useState(liveOrg.type);
  const [orgLocation, setOrgLocation] = useState(liveOrg.location);
  const [orgAccreditation, setOrgAccreditation] = useState(liveOrg.accreditation);
  const [orgRecruiter, setOrgRecruiter] = useState(liveOrg.primaryRecruiter);
  const [orgEmail, setOrgEmail] = useState(liveOrg.contactEmail);
  const [orgDepartments, setOrgDepartments] = useState(
    liveOrg.departments.join(', ')
  );
  const [orgSummary, setOrgSummary] = useState(liveOrg.summary);
  const [orgSaving, setOrgSaving] = useState(false);
  const [orgFeedback, setOrgFeedback] = useState<string | null>(null);

  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [interviewTargetId, setInterviewTargetId] = useState<string | null>(null);
  const [interviewScheduledAt, setInterviewScheduledAt] = useState(
    '2026-12-15T10:00'
  );
  const [interviewMeetingLink, setInterviewMeetingLink] = useState('');
  const [interviewNotes, setInterviewNotes] = useState('');
  const [interviewSaving, setInterviewSaving] = useState(false);

  const [reviewingAppId, setReviewingAppId] = useState<string | null>(null);
  const [reviewDetails, setReviewDetails] =
    useState<EmployerApplicationDetailsResponse | null>(null);
  const [reviewLoading, setReviewLoading] = useState(false);

  const loadApplicantReviewDetails = async (applicationId: string) => {
    setReviewingAppId(applicationId);
    setReviewDetails(null);
    setReviewLoading(true);
    setActionError(null);
    try {
      const details = await fetchEmployerApplicationDetails(applicationId);
      setReviewDetails(details);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Unable to load applicant CV and match explanation.'
      );
      setReviewingAppId(null);
    } finally {
      setReviewLoading(false);
    }
  };

  const handleToggleReviewApplicant = async (applicationId: string) => {
    if (reviewingAppId === applicationId) {
      setReviewingAppId(null);
      setReviewDetails(null);
      return;
    }
    await loadApplicantReviewDetails(applicationId);
  };

  useEffect(() => {
    setOrgName(liveOrg.name);
    setOrgType(liveOrg.type);
    setOrgLocation(liveOrg.location);
    setOrgAccreditation(liveOrg.accreditation);
    setOrgRecruiter(liveOrg.primaryRecruiter);
    setOrgEmail(liveOrg.contactEmail);
    setOrgDepartments(liveOrg.departments.join(', '));
    setOrgSummary(liveOrg.summary);
  }, [
    liveOrg.name,
    liveOrg.type,
    liveOrg.location,
    liveOrg.accreditation,
    liveOrg.primaryRecruiter,
    liveOrg.contactEmail,
    liveOrg.departments,
    liveOrg.summary,
  ]);

  const handleSaveOrgSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (orgSaving) return;
    setActionError(null);
    setOrgFeedback(null);
    setOrgSaving(true);
    try {
      await onUpdateOrganization({
        name: orgName.trim(),
        type: orgType.trim(),
        location: orgLocation.trim(),
        accreditation: orgAccreditation.trim(),
        primaryRecruiter: orgRecruiter.trim(),
        contactEmail: orgEmail.trim(),
        departments: orgDepartments
          .split(',')
          .map((d) => d.trim())
          .filter(Boolean),
        summary: orgSummary.trim(),
      });
      setIsEditingOrg(false);
      setOrgFeedback('Organization profile saved to database.');
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Unable to update organization profile.'
      );
    } finally {
      setOrgSaving(false);
    }
  };

  const handleVacancyStatusChange = async (
    vacancyId: string,
    nextStatus: EmployerVacancyStatus
  ) => {
    if (actionBusyId) return;
    setActionError(null);
    setActionNotice(null);
    setActionBusyId(vacancyId);
    try {
      await onUpdateVacancyStatus(vacancyId, nextStatus);
      setActionNotice(`Vacancy status updated to "${nextStatus}".`);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Unable to update vacancy status.'
      );
    } finally {
      setActionBusyId(null);
    }
  };

  const handleApplicantStatusChange = async (
    applicationId: string,
    nextStatus: SharedRecruitmentStatus
  ) => {
    if (actionBusyId) return;
    setActionError(null);
    setActionNotice(null);
    setActionBusyId(applicationId);
    try {
      await onUpdateApplicationStatus(applicationId, nextStatus);
      setActionNotice(`Applicant status updated to "${nextStatus}".`);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Unable to update applicant status.'
      );
    } finally {
      setActionBusyId(null);
    }
  };

  const handleScheduleInterviewSubmit = async (
    e: React.FormEvent,
    applicationId: string
  ) => {
    e.preventDefault();
    if (interviewSaving) return;
    setActionError(null);
    setActionNotice(null);
    setInterviewSaving(true);
    try {
      const result = await onScheduleInterview(applicationId, {
        scheduledAt: interviewScheduledAt,
        meetingLink: interviewMeetingLink.trim(),
        notes: interviewNotes.trim(),
      });
      setInterviewTargetId(null);
      setInterviewMeetingLink('');
      setInterviewNotes('');
      setActionNotice(
        `Round ${result.roundNumber} interview scheduled for ${new Date(
          result.scheduledAt
        ).toLocaleString()}.`
      );
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Unable to schedule interview right now.'
      );
    } finally {
      setInterviewSaving(false);
    }
  };

  const hashVacancyId =
    route === 'employer-manage-vacancies' &&
    window.location.hash.startsWith('#/employer/vacancies/')
      ? window.location.hash.replace('#/employer/vacancies/', '')
      : '';
  const selectedVacancy =
    route === 'employer-manage-vacancies'
      ? context?.selectedVacancy ||
        (hashVacancyId
          ? vacancies.find((v) => v.id === hashVacancyId)
          : undefined)
      : undefined;

  const hashCandidateId =
    route === 'employer-candidates' &&
    window.location.hash.startsWith('#/employer/candidates/')
      ? window.location.hash.replace('#/employer/candidates/', '')
      : '';
  const selectedCandidate =
    route === 'employer-candidates'
      ? context?.selectedCandidate ||
        (hashCandidateId
          ? candidates.find((c) => c.id === hashCandidateId)
          : undefined)
      : undefined;

  const hashApplicantId =
    route === 'employer-applicants' &&
    window.location.hash.startsWith('#/employer/applicants/')
      ? window.location.hash.replace('#/employer/applicants/', '')
      : '';
  const selectedApplication =
    route === 'employer-applicants'
      ? applications.find(
          (a) => a.id === (context?.selectedApplication?.id || hashApplicantId)
        )
      : undefined;

  useEffect(() => {
    if (route === 'employer-applicants' && selectedApplication?.id) {
      void loadApplicantReviewDetails(selectedApplication.id);
    }
  }, [route, selectedApplication?.id]);

  return (
    <EmployerShell
      activeRoute={shellActiveRoute}
      user={user}
      organizationName={liveOrg.name || `${user.fullName} Organization`}
      recruiterRole={liveOrg.primaryRecruiter || user.fullName || 'Recruiter'}
      headerTitle={
        selectedVacancy
          ? selectedVacancy.title
          : selectedCandidate
            ? selectedCandidate.name
            : meta.title
      }
      vacanciesCount={vacancies.length}
      applicantsCount={applications.length}
      recommendedCandidatesCount={candidates.length}
      onNavigate={onNavigate}
      onNavigateToLanding={onBackToHome}
      onLogout={onLogout}
    >
      <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-elevated sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200/80">
            <Building2 className="h-3.5 w-3.5" />
            Employer Portal • {user.fullName}
          </span>
        </div>

        <h1 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          {selectedVacancy
            ? selectedVacancy.title
            : selectedCandidate
              ? selectedCandidate.name
              : meta.title}
        </h1>

        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          {meta.description}
        </p>

          {actionError && (
            <div
              role="alert"
              className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
            >
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{actionError}</span>
            </div>
          )}

          {(actionNotice || orgFeedback) && (
            <div
              role="status"
              className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{orgFeedback || actionNotice}</span>
            </div>
          )}

          {/* Organization Profile Shared Summary & Editor */}
          {route === 'employer-organization' && (
            <div className="mt-5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs">
              {!isEditingOrg ? (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-display text-base font-bold text-slate-900">
                        {liveOrg.name}
                      </p>
                      <p className="mt-0.5 text-slate-600">
                        {liveOrg.type} • {liveOrg.location || 'Location flexible'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOrgFeedback(null);
                        setActionError(null);
                        setIsEditingOrg(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm hover:bg-indigo-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit Profile
                    </button>
                  </div>

                  {liveOrg.accreditation && (
                    <p className="mt-2.5 text-slate-600">
                      <strong>Accreditation:</strong> {liveOrg.accreditation}
                    </p>
                  )}
                  <p className="mt-1 text-slate-600">
                    <strong>Primary Recruiter:</strong>{' '}
                    {liveOrg.primaryRecruiter || user.fullName}
                  </p>
                  <p className="mt-1 text-slate-600">
                    <strong>Contact Email:</strong>{' '}
                    {liveOrg.contactEmail || user.email}
                  </p>
                  {liveOrg.contactPhone && (
                    <p className="mt-1 text-slate-600">
                      <strong>Contact Number:</strong> {liveOrg.contactPhone}
                    </p>
                  )}
                  {liveOrg.website && (
                    <p className="mt-1 text-slate-600">
                      <strong>Website:</strong> {liveOrg.website}
                    </p>
                  )}
                  {liveOrg.organizationSize && (
                    <p className="mt-1 text-slate-600">
                      <strong>Organization Size:</strong> {liveOrg.organizationSize}
                    </p>
                  )}
                  {liveOrg.summary && (
                    <p className="mt-2 leading-relaxed text-slate-700">
                      {liveOrg.summary}
                    </p>
                  )}
                  {liveOrg.departments.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {liveOrg.departments.map((dept) => (
                        <span
                          key={dept}
                          className="rounded-lg bg-white px-2.5 py-1 font-medium text-slate-700 ring-1 ring-slate-200/80"
                        >
                          {dept}
                        </span>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <form onSubmit={handleSaveOrgSubmit} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Organization Name *
                      </label>
                      <input placeholder="e.g., City Care Hospital"
                        type="text"
                        required
                        minLength={2}
                        value={orgName}
                        onChange={(e) => setOrgName(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Organization Type
                      </label>
                      <input placeholder="e.g., Hospital, Software Company"
                        type="text"
                        value={orgType}
                        onChange={(e) => setOrgType(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Location
                      </label>
                      <input placeholder="e.g., Islamabad, Pakistan"
                        type="text"
                        value={orgLocation}
                        onChange={(e) => setOrgLocation(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Contact Email *
                      </label>
                      <input placeholder="e.g., careers@organization.com"
                        type="email"
                        required
                        value={orgEmail}
                        onChange={(e) => setOrgEmail(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Primary Recruiter
                      </label>
                      <input placeholder="e.g., Ayesha Khan"
                        type="text"
                        value={orgRecruiter}
                        onChange={(e) => setOrgRecruiter(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">
                        Accreditation
                      </label>
                      <input placeholder="e.g., JCI Accredited, ISO 9001"
                        type="text"
                        value={orgAccreditation}
                        onChange={(e) => setOrgAccreditation(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      Departments (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={orgDepartments}
                      onChange={(e) => setOrgDepartments(e.target.value)}
                      placeholder="ICU, Emergency & Trauma, Outpatient Clinics"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      Organization Summary
                    </label>
                    <textarea placeholder="Briefly describe your organization, mission, and work culture..."
                      rows={2}
                      value={orgSummary}
                      onChange={(e) => setOrgSummary(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsEditingOrg(false)}
                      disabled={orgSaving}
                      className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={orgSaving}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {orgSaving ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        'Save Organization Profile'
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Manage Vacancies Live List */}
          {selectedVacancy && (
            <div className="mt-5 rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display text-sm font-bold text-slate-900">
                  {selectedVacancy.title} ({selectedVacancy.status})
                </p>
                {selectedVacancy.salaryRange && (
                  <span className="rounded-lg bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800 ring-1 ring-emerald-200">
                    {selectedVacancy.salaryRange}
                  </span>
                )}
              </div>
              <p className="mt-1 text-slate-600">
                {selectedVacancy.department} • {selectedVacancy.location} •{' '}
                {selectedVacancy.employmentType} •{' '}
                {selectedVacancy.applicantsCount} applicants
              </p>
              {selectedVacancy.description && (
                <p className="mt-2 leading-relaxed text-slate-700">
                  {selectedVacancy.description}
                </p>
              )}
            </div>
          )}

          {route === 'employer-manage-vacancies' && (
            <div className="mt-5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Organization Vacancies ({vacancies.length})
                </p>
                <button
                  type="button"
                  onClick={onCreateVacancy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  Create Vacancy
                </button>
              </div>
              {vacancies.length === 0 ? (
                <div className="mt-3 rounded-xl bg-white p-5 text-center text-xs text-slate-500 ring-1 ring-slate-200/70">
                  No vacancies created yet for {liveOrg.name}. Click{' '}
                  <button
                    type="button"
                    onClick={onCreateVacancy}
                    className="font-semibold text-indigo-600 underline"
                  >
                    Create Vacancy
                  </button>{' '}
                  to publish your first role.
                </div>
              ) : (
                <ul className="mt-3 space-y-2.5 text-xs">
                  {vacancies.map((vac) => (
                    <li
                      key={vac.id}
                      className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-white px-3.5 py-3 ring-1 ring-slate-200/70"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900">{vac.title}</p>
                        <p className="text-[11px] text-slate-500">
                          {vac.location} • {vac.employmentType} •{' '}
                          {vac.applicantsCount} applicants • {vac.postedAgo}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onEditVacancy(vac)}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          <Edit3 className="h-3 w-3" />
                          Edit
                        </button>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                            vac.status === 'Active'
                              ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                              : vac.status === 'Draft'
                                ? 'bg-slate-100 text-slate-700 ring-slate-200'
                                : vac.status === 'Closed'
                                  ? 'bg-rose-50 text-rose-700 ring-rose-200'
                                  : 'bg-amber-50 text-amber-800 ring-amber-200'
                          }`}
                        >
                          {vac.status}
                        </span>
                        <label htmlFor={`vac-status-${vac.id}`} className="sr-only">
                          Status for {vac.title}
                        </label>
                        <select
                          id={`vac-status-${vac.id}`}
                          value={vac.status}
                          disabled={actionBusyId === vac.id}
                          onChange={(e) =>
                            handleVacancyStatusChange(
                              vac.id,
                              e.target.value as EmployerVacancyStatus
                            )
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none disabled:opacity-60"
                        >
                          {EMPLOYER_VACANCY_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Recommended Candidates + Candidate Review */}
          {route === 'employer-candidates' && (
            <div className="mt-5 space-y-3">
              {selectedCandidate && (
                <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-display text-base font-bold text-slate-900">
                        {selectedCandidate.name} —{' '}
                        {selectedCandidate.professionalTitle}
                      </p>
                      <p className="mt-0.5 text-slate-600">
                        {selectedCandidate.experience}
                      </p>
                    </div>
                    <span className="rounded-full bg-indigo-600 px-3 py-1 font-mono font-bold text-white">
                      {selectedCandidate.matchScore}% Match
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {selectedCandidate.skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200/80"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                  {selectedCandidate.matchExplanation && (
                    <div className="mt-3 rounded-xl border border-indigo-200/80 bg-white p-3">
                      <p className="font-semibold text-slate-900">
                        Match Explanation
                        {selectedCandidate.bestVacancyTitle
                          ? ` (${selectedCandidate.bestVacancyTitle})`
                          : ''}
                        : {selectedCandidate.matchExplanation.eligibilityStatus}
                      </p>
                      {selectedCandidate.matchExplanation.aiSummary && (
                        <p className="mt-1 text-[10px] font-semibold text-indigo-700">
                          Gemini explanation; eligibility and score remain rule-based.
                        </p>
                      )}
                      <p className="mt-0.5 text-slate-600">
                        {selectedCandidate.matchExplanation.aiSummary || selectedCandidate.matchExplanation.summary}
                      </p>
                      <ul className="mt-2 space-y-1">
                        {selectedCandidate.matchExplanation.criteriaBreakdown.map(
                          (item) => (
                            <li key={item.label} className="text-[11px] text-slate-700">
                              <span className="font-semibold">[{item.status}]</span>{' '}
                              {item.label} — {item.evidence}
                            </li>
                          )
                        )}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
                <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Recommended Candidates ({candidates.length})
                </p>
                <ul className="mt-3 space-y-2 text-xs">
                  {candidates.map((cand) => (
                    <li
                      key={cand.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3.5 py-2.5 ring-1 ring-slate-200/70"
                    >
                      <div>
                        <p className="font-bold text-slate-900">
                          {cand.name} • {cand.professionalTitle}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {cand.experience} • {cand.skills.slice(0, 3).join(', ')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectCandidate(cand)}
                        className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1 font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        Review ({cand.matchScore}%)
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Live Applicants & Recruitment Pipeline Status Management */}
          {(route === 'employer-applicants' ||
            route === 'employer-pipeline') && (
            <div className="mt-5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Shared Applications &amp; Pipeline ({applications.length})
                </p>
                <span className="text-[11px] font-medium text-indigo-700">
                  Status changes sync live to Job Seeker portal
                </span>
              </div>

              {applications.length === 0 ? (
                <div className="mt-3 rounded-xl bg-white p-5 text-center text-xs text-slate-500 ring-1 ring-slate-200/70">
                  No applications received yet for {liveOrg.name}.
                </div>
              ) : (
                <ul className="mt-3 space-y-2.5 text-xs">
                  {applications.map((app) => {
                    const isFocused = selectedApplication?.id === app.id;
                    const isInterviewOpen = interviewTargetId === app.id;
                    const hasEligibility =
                      app.isEligible !== undefined ||
                      app.eligibilityStatus !== undefined;
                    const isAppEligible =
                      app.isEligible ?? app.eligibilityStatus !== 'Not Eligible';
                    const failedMandatoryCriteria =
                      app.matchExplanation?.criteriaBreakdown.filter(
                        (item) => item.mandatory && item.status !== 'matched'
                      ) ?? [];
                    const failedMandatoryLabels =
                      app.failedMandatoryRequirements ?? [];
                    const appSummary =
                      app.matchExplanation?.aiSummary ||
                      app.matchExplanation?.summary;

                    return (
                      <li
                        key={app.id}
                        className={`rounded-xl bg-white p-3.5 ring-1 ${
                          isFocused
                            ? 'ring-2 ring-indigo-500'
                            : 'ring-slate-200/80'
                        }`}
                      >
                        <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-start">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-display text-sm font-bold text-slate-900">
                                {app.candidateName}
                              </p>
                              <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700">
                                {app.matchScore}% Match
                              </span>
                              {hasEligibility && (
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                                    isAppEligible
                                      ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                                      : 'bg-rose-50 text-rose-700 ring-rose-200'
                                  }`}
                                >
                                  {isAppEligible ? (
                                    <CheckCircle2 className="h-3 w-3" />
                                  ) : (
                                    <AlertTriangle className="h-3 w-3" />
                                  )}
                                  {isAppEligible ? 'Eligible' : 'Not Eligible'}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-slate-600">
                              {app.vacancyTitle} • {app.organization} • Applied{' '}
                              {app.appliedDate}
                            </p>

                            {hasEligibility &&
                              !isAppEligible &&
                              (failedMandatoryCriteria.length > 0 ||
                                failedMandatoryLabels.length > 0) && (
                                <div className="mt-2 rounded-lg border border-rose-200/80 bg-rose-50/60 px-2.5 py-1.5 text-[11px] text-rose-900">
                                  <span className="font-semibold">
                                    Failed mandatory requirements:{' '}
                                  </span>
                                  {failedMandatoryCriteria.length > 0
                                    ? failedMandatoryCriteria
                                        .map(
                                          (item) =>
                                            `${item.label} (${
                                              item.status === 'uncertain'
                                                ? 'Unverified'
                                                : 'Missing'
                                            })`
                                        )
                                        .join(', ')
                                    : failedMandatoryLabels.join(', ')}
                                </div>
                              )}

                            {appSummary && (
                              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">
                                {appSummary}
                              </p>
                            )}
                          </div>

                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleReviewApplicant(app.id)}
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              {reviewingAppId === app.id
                                ? 'Hide CV & Match'
                                : 'Review CV & Match'}
                            </button>
                            {(app.status === 'Shortlisted' ||
                              app.status === 'Interview Scheduled') && (
                              <button
                                type="button"
                                onClick={() =>
                                  setInterviewTargetId(
                                    isInterviewOpen ? null : app.id
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50/70 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                              >
                                <Calendar className="h-3.5 w-3.5" />
                                {isInterviewOpen ? 'Cancel' : 'Schedule Interview'}
                              </button>
                            )}

                            <label
                              htmlFor={`status-${app.id}`}
                              className="sr-only"
                            >
                              Update status for {app.candidateName}
                            </label>
                            <select
                              id={`status-${app.id}`}
                              value={app.status}
                              disabled={actionBusyId === app.id}
                              onChange={(e) =>
                                handleApplicantStatusChange(
                                  app.id,
                                  e.target.value as SharedRecruitmentStatus
                                )
                              }
                              aria-label={`Recruitment status for ${app.candidateName} (${app.vacancyTitle})`}
                              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 disabled:opacity-60"
                            >
                              {SHARED_RECRUITMENT_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                              {app.status === 'Withdrawn' && (
                                <option value="Withdrawn">Withdrawn</option>
                              )}
                            </select>
                          </div>
                        </div>

                        {reviewingAppId === app.id && (
                          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-xs">
                            {reviewLoading && !reviewDetails ? (
                              <p className="text-slate-600">
                                Loading candidate CV, profile qualifications, and match explanation...
                              </p>
                            ) : reviewDetails ? (
                              <div className="space-y-3">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div>
                                    <p className="font-display text-sm font-bold text-slate-900">
                                      {reviewDetails.candidateProfile.fullName} —{' '}
                                      {reviewDetails.candidateProfile.professionalTitle}
                                    </p>
                                    <p className="text-slate-600">
                                      {reviewDetails.candidateProfile.email}
                                      {reviewDetails.candidateProfile.phone
                                        ? ` • ${reviewDetails.candidateProfile.phone}`
                                        : ''}
                                      {' • '}
                                      {reviewDetails.candidateProfile.location}
                                    </p>
                                  </div>
                                  {reviewDetails.candidateProfile.cvDocument && (
                                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                                      CV: {reviewDetails.candidateProfile.cvDocument.fileName} (
                                      {reviewDetails.candidateProfile.cvDocument.extractionStatus})
                                    </span>
                                  )}
                                </div>

                                <div>
                                  <p className="font-semibold text-slate-700">Skills</p>
                                  <div className="mt-1 flex flex-wrap gap-1">
                                    {reviewDetails.candidateProfile.skills.length > 0 ? (
                                      reviewDetails.candidateProfile.skills.map((skill) => (
                                        <span
                                          key={skill}
                                          className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-indigo-700 ring-1 ring-indigo-200"
                                        >
                                          {skill}
                                        </span>
                                      ))
                                    ) : (
                                      <span className="text-slate-500">No skills recorded.</span>
                                    )}
                                  </div>
                                </div>

                                {reviewDetails.candidateProfile.education.length > 0 && (
                                  <div>
                                    <p className="font-semibold text-slate-700">Education</p>
                                    <ul className="mt-0.5 list-inside list-disc text-slate-600">
                                      {reviewDetails.candidateProfile.education.map((ed, idx) => (
                                        <li key={idx}>
                                          {ed.degree} — {ed.institution}
                                          {ed.fieldOfStudy ? ` (${ed.fieldOfStudy})` : ''}
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}

                                {reviewDetails.candidateProfile.certifications.length > 0 && (
                                  <div>
                                    <p className="font-semibold text-slate-700">Certifications</p>
                                    <ul className="mt-0.5 list-inside list-disc text-slate-600">
                                      {reviewDetails.candidateProfile.certifications.map((cert, idx) => (
                                        <li key={idx}>
                                          {cert.name}
                                          {cert.issuingOrganization ? ` (${cert.issuingOrganization})` : ''}
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}

                                {reviewDetails.application.matchExplanation && (
                                  <div className="rounded-lg border border-indigo-200/80 bg-white p-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <p className="font-semibold text-indigo-900">
                                        Match Explanation
                                      </p>
                                      <span
                                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                                          reviewDetails.application.matchExplanation
                                            .isEligible === false ||
                                          reviewDetails.application.matchExplanation
                                            .eligibilityStatus === 'Not Eligible'
                                            ? 'bg-rose-50 text-rose-700 ring-rose-200'
                                            : 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                                        }`}
                                      >
                                        {reviewDetails.application.matchExplanation
                                          .isEligible === false ||
                                        reviewDetails.application.matchExplanation
                                          .eligibilityStatus === 'Not Eligible'
                                          ? 'Not Eligible'
                                          : `Eligible (${reviewDetails.application.matchExplanation.eligibilityStatus})`}
                                      </span>
                                    </div>
                                    {reviewDetails.application.matchExplanation.aiSummary && (
                                      <p className="mt-1 text-[10px] font-semibold text-indigo-700">
                                        Gemini explanation; eligibility and score remain rule-based.
                                      </p>
                                    )}
                                    <p className="mt-1 text-slate-600">
                                      {reviewDetails.application.matchExplanation.aiSummary ||
                                        reviewDetails.application.matchExplanation.summary}
                                    </p>
                                    {(reviewDetails.application.matchExplanation
                                      .failedMandatoryRequirements?.length ?? 0) > 0 && (
                                      <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 py-1.5 text-[11px] text-rose-900">
                                        <span className="font-semibold">
                                          Failed Mandatory Requirements:{' '}
                                        </span>
                                        {reviewDetails.application.matchExplanation.failedMandatoryRequirements?.join(
                                          ', '
                                        )}
                                      </div>
                                    )}
                                    <ul className="mt-2 space-y-1">
                                      {reviewDetails.application.matchExplanation.criteriaBreakdown.map(
                                        (item) => (
                                          <li key={item.label} className="text-[11px] text-slate-700">
                                            <span
                                              className={`mr-1.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                                                item.status === 'matched'
                                                  ? 'bg-emerald-100 text-emerald-800'
                                                  : item.status === 'uncertain'
                                                    ? 'bg-violet-100 text-violet-800'
                                                    : item.status === 'partial'
                                                      ? 'bg-blue-100 text-blue-800'
                                                      : 'bg-amber-100 text-amber-800'
                                              }`}
                                            >
                                              {item.status === 'uncertain'
                                                ? 'unverified'
                                                : item.status}
                                            </span>
                                            <span className="font-semibold">
                                              {item.label}
                                              {item.mandatory ? ' (Mandatory)' : ''}
                                            </span>
                                            : {item.evidence}
                                          </li>
                                        )
                                      )}
                                    </ul>
                                  </div>
                                )}
                              </div>
                            ) : null}
                          </div>
                        )}

                        {isInterviewOpen && (
                          <form
                            onSubmit={(e) =>
                              handleScheduleInterviewSubmit(e, app.id)
                            }
                            className="mt-3 grid gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3 sm:grid-cols-3"
                          >
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                                Date &amp; Time *
                              </label>
                              <input
                                type="datetime-local"
                                required
                                value={interviewScheduledAt}
                                onChange={(e) =>
                                  setInterviewScheduledAt(e.target.value)
                                }
                                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                                Meeting Link (optional)
                              </label>
                              <input
                                type="text"
                                value={interviewMeetingLink}
                                onChange={(e) =>
                                  setInterviewMeetingLink(e.target.value)
                                }
                                placeholder="https://meet.example.com/panel"
                                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                                Notes (optional)
                              </label>
                              <div className="flex gap-2">
                                <input
                                  type="text"
                                  value={interviewNotes}
                                  onChange={(e) =>
                                    setInterviewNotes(e.target.value)
                                  }
                                  placeholder="Panel interview notes"
                                  className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                                />
                                <button
                                  type="submit"
                                  disabled={interviewSaving}
                                  className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                                >
                                  {interviewSaving ? 'Saving...' : 'Confirm'}
                                </button>
                              </div>
                            </div>
                          </form>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {route === 'employer-settings' && (
            <AccountPasswordSettingsCard user={user} />
          )}

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {route === 'employer-organization' && (
              <button
                type="button"
                onClick={onCreateVacancy}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:from-indigo-700 hover:to-blue-700"
              >
                Create Vacancy
              </button>
            )}
            {route === 'employer-candidates' && (
              <button
                type="button"
                onClick={onOpenPipeline}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:from-indigo-700 hover:to-blue-700"
              >
                Open Recruitment Pipeline
              </button>
            )}
          </div>
      </section>
    </EmployerShell>
  );
};

export const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(
    null
  );
  const [onboardingPreferredRole, setOnboardingPreferredRole] = useState<
    'JOB_SEEKER' | 'EMPLOYER' | null
  >(null);
  const [registerPrefill, setRegisterPrefill] = useState<{
    fullName?: string;
    email?: string;
    notice?: string;
  } | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);
  const [seekerProfile, setSeekerProfile] = useState<JobSeekerProfile>(
    INITIAL_JOB_SEEKER_PROFILE
  );
  const [savedCv, setSavedCv] = useState<UploadedCvSummary | null>(
    null
  );
  const [savedJobIds, setSavedJobIds] = useState<string[]>([]);
  const [employerOrganization, setEmployerOrganization] =
    useState<EmployerOrganizationProfile | null>(null);
  const [employerCandidates, setEmployerCandidates] = useState<
    EmployerCandidateItem[] | null
  >(null);
  const [employerVacancies, setEmployerVacancies] = useState<
    EmployerVacancyItem[]
  >([]);
  const [adminStats, setAdminStats] = useState<AdminStatsSummary | null>(null);
  const [adminUsers, setAdminUsers] = useState<AdminUserItem[]>([]);
  const [adminOrganizations, setAdminOrganizations] = useState<
    AdminOrganizationItem[]
  >([]);
  const [adminFields, setAdminFields] = useState<AdminProfessionalFieldItem[]>(
    []
  );
  const [adminAuditLogs, setAdminAuditLogs] = useState<AdminAuditEventItem[]>(
    []
  );
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminLoadError, setAdminLoadError] = useState<string | null>(null);
  const [jobListings, setJobListings] = useState<RecommendedJobItem[]>(
    []
  );
  const [ineligibleJobs, setIneligibleJobs] = useState<RecommendedJobItem[]>([]);
  const [recommendedJobs, setRecommendedJobs] = useState<RecommendedJobItem[]>(
    []
  );
  const [hasUploadedCvForRecs, setHasUploadedCvForRecs] = useState(false);
  const [recommendedCvStatus, setRecommendedCvStatus] = useState<
    'NONE' | 'EXTRACTED' | 'CONFIRMED' | 'EXTRACTION_FAILED'
  >('NONE');
  const [recommendedCvSummary, setRecommendedCvSummary] =
    useState<RecommendedCvSummary | null>(null);
  const [recommendedJobsLoading, setRecommendedJobsLoading] = useState(false);
  const [recommendedJobsError, setRecommendedJobsError] = useState<
    string | null
  >(null);
  const [recommendedJobsMessage, setRecommendedJobsMessage] = useState<
    string | null
  >(null);
  const [sharedApplications, setSharedApplications] = useState<
    SharedApplicationRecord[]
  >([]);
  const [activeScreen, setActiveScreen] = useState<ScreenRoute>(() =>
    parseScreenFromLocation(window.location.pathname, window.location.hash)
  );
  const [resetPasswordToken, setResetPasswordToken] = useState<string>(() =>
    extractResetTokenFromLocation(window.location.search, window.location.hash)
  );
  const [placeholderAction, setPlaceholderAction] =
    useState<PlaceholderAction | null>(null);
  const [loginRedirectNotice, setLoginRedirectNotice] = useState<string | null>(
    null
  );
  const [loginSuccessNotice, setLoginSuccessNotice] = useState<string | null>(
    null
  );
  const [dashboardAccessNotice, setDashboardAccessNotice] = useState<
    string | null
  >(null);
  const [accountDataError, setAccountDataError] = useState<string | null>(null);
  const [accountDataLoading, setAccountDataLoading] = useState(false);
  const [seekerNavContext, setSeekerNavContext] =
    useState<SeekerNavigationContext | null>(null);
  const [employerNavContext, setEmployerNavContext] =
    useState<EmployerNavigationContext | null>(null);

  const recommendedCandidates = useMemo(() => {
    if (currentUser?.role === 'EMPLOYER') {
      return employerCandidates ?? [];
    }
    return [];
  }, [currentUser?.role, employerCandidates, seekerProfile]);

  // Applications belonging to the signed-in Job Seeker
  const seekerApplications = useMemo(() => {
    if (!currentUser) return [];
    const emailLower = (
      currentUser.email || seekerProfile.personal.email
    ).toLowerCase();
    return sharedApplications.filter(
      (app) => app.candidateEmail.toLowerCase() === emailLower
    );
  }, [sharedApplications, currentUser, seekerProfile]);

  useEffect(() => {
    const syncLocation = () => {
      setActiveScreen(
        parseScreenFromLocation(window.location.pathname, window.location.hash)
      );
      setResetPasswordToken(
        extractResetTokenFromLocation(window.location.search, window.location.hash)
      );
    };
    window.addEventListener('hashchange', syncLocation);
    window.addEventListener('popstate', syncLocation);
    return () => {
      window.removeEventListener('hashchange', syncLocation);
      window.removeEventListener('popstate', syncLocation);
    };
  }, []);

  // Verify active HTTP-only cookie session with GET /api/auth/me on startup
  useEffect(() => {
    let cancelled = false;
    fetchCurrentUser()
      .then((user) => {
        if (!cancelled) {
          setCurrentUser(user);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsAuthChecking(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Handle session expiration events dispatched by the centralized API client
  useEffect(() => {
    const handleSessionExpired = () => {
      setCurrentUser(null);
      setSeekerProfile(INITIAL_JOB_SEEKER_PROFILE);
      setSavedCv(null);
      setSavedJobIds([]);
      setJobListings([]);
      setIneligibleJobs([]);
      setEmployerOrganization(null);
      setEmployerCandidates(null);
      setEmployerVacancies([]);
      setSharedApplications([]);
      setAdminStats(null);
      setAdminUsers([]);
      setAdminOrganizations([]);
      setAdminFields([]);
      setAdminAuditLogs([]);
      setAccountDataError(null);
      setAccountDataLoading(false);
      setLoginRedirectNotice(
        'Your session has expired. Please sign in again to continue.'
      );
      setHashRoute('#/login');
      setActiveScreen('login');
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
    return () =>
      window.removeEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
  }, []);

  // Hydrate Job Seeker profile, CV, jobs, bookmarks & applications from backend API when signed in
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'JOB_SEEKER') {
      return;
    }

    let cancelled = false;

    setAccountDataError(null);
    setAccountDataLoading(true);
    setRecommendedJobsLoading(true);
    setRecommendedJobsError(null);
    setSeekerProfile(loadStoredSeekerProfile(currentUser.userId));
    setSavedCv(loadStoredCvSummary(currentUser.userId));
    setSavedJobIds(loadStoredSavedJobIds(currentUser.userId));
    setJobListings(loadStoredJobListings(currentUser.userId));
    setSharedApplications(loadStoredSharedApplications(currentUser.userId));

    Promise.allSettled([
      fetchMyProfile(),
      fetchSavedCv(),
      fetchSeekerJobs(),
      fetchMyApplications(),
      fetchRecommendedJobs(),
    ]).then(([profileResult, cvResult, jobsResult, appsResult, recsResult]) => {
      if (cancelled) return;

      if (profileResult.status === 'fulfilled') {
        setSeekerProfile(profileResult.value.profile);
        saveStoredSeekerProfile(profileResult.value.profile, currentUser?.userId);
      }
      if (cvResult.status === 'fulfilled') {
        setSavedCv(cvResult.value);
        saveStoredCvSummary(cvResult.value, currentUser?.userId);
      }
      if (jobsResult.status === 'fulfilled') {
        setJobListings(jobsResult.value.jobs);
        setIneligibleJobs(jobsResult.value.ineligibleJobs ?? []);
        saveStoredJobListings(jobsResult.value.jobs, currentUser?.userId);
        setSavedJobIds(jobsResult.value.savedJobIds);
        saveStoredSavedJobIds(jobsResult.value.savedJobIds, currentUser?.userId);
      }
      if (appsResult.status === 'fulfilled') {
        setSharedApplications(appsResult.value);
        saveStoredSharedApplications(appsResult.value, currentUser?.userId);
      }
      if (recsResult.status === 'fulfilled') {
        setHasUploadedCvForRecs(recsResult.value.hasUploadedCv);
        setRecommendedCvStatus(recsResult.value.cvStatus);
        setRecommendedCvSummary(recsResult.value.cvSummary);
        setRecommendedJobs(recsResult.value.jobs);
        setRecommendedJobsMessage(recsResult.value.message ?? null);
        setRecommendedJobsError(null);
      } else {
        setRecommendedJobsError(
          'Unable to load CV-based job recommendations right now.'
        );
      }
      if ([profileResult, cvResult, jobsResult, appsResult].some((result) => result.status === 'rejected')) {
        setAccountDataError(
          'Some account data could not be refreshed. Saved data for this account may be out of date.'
        );
      }
      setRecommendedJobsLoading(false);
      setAccountDataLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [currentUser?.userId, currentUser?.role]);

  // Hydrate Employer organization, vacancies, recommended candidates & applications from backend API when signed in
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'EMPLOYER') {
      return;
    }

    let cancelled = false;

    setAccountDataError(null);
    setAccountDataLoading(true);
    setEmployerVacancies(loadStoredEmployerVacancies(currentUser.userId));
    setSharedApplications(loadStoredSharedApplications(currentUser.userId));

    fetchEmployerOverview()
      .then((overview) => {
        if (cancelled) return;
        setEmployerOrganization(overview.organization);
        setEmployerVacancies(overview.vacancies);
        saveStoredEmployerVacancies(overview.vacancies, currentUser?.userId);
        setEmployerCandidates(overview.candidates);
        setSharedApplications(overview.applications);
        saveStoredSharedApplications(overview.applications, currentUser?.userId);
      })
      .catch(() => {
        if (!cancelled) {
          setAccountDataError(
            'Employer data could not be refreshed. Saved data for this account may be out of date.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setAccountDataLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentUser?.userId, currentUser?.role]);

  // Hydrate Admin governance overview when signed in as ADMIN
  const refreshAdminOverview = async () => {
    setAdminLoading(true);
    setAdminLoadError(null);
    try {
      const overview = await fetchAdminOverview();
      setAdminStats(overview.stats);
      setAdminUsers(overview.users);
      setAdminOrganizations(overview.organizations);
      setAdminFields(overview.fields);
      setAdminAuditLogs(overview.auditLogs);
    } catch (error) {
      setAdminLoadError(error instanceof Error ? error.message : 'Unable to load admin data.');
      throw error;
    } finally {
      setAdminLoading(false);
    }
  };

  useEffect(() => {
    if (!currentUser || currentUser.role !== 'ADMIN') {
      return;
    }

    let cancelled = false;
    setAdminLoading(true);
    setAdminLoadError(null);
    fetchAdminOverview()
      .then((overview) => {
        if (cancelled) return;
        setAdminStats(overview.stats);
        setAdminUsers(overview.users);
        setAdminOrganizations(overview.organizations);
        setAdminFields(overview.fields);
        setAdminAuditLogs(overview.auditLogs);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setAdminLoadError(
            error instanceof Error ? error.message : 'Unable to load admin data.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setAdminLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentUser?.userId, currentUser?.role]);

  // Enforce role-based route protection once startup authentication check completes
  useEffect(() => {
    if (isAuthChecking) return;

    const requiresDashboardAuth = isDashboardRoute(activeScreen);
    const requiresSeekerAuth = isSeekerPlaceholderRoute(activeScreen);
    const requiresEmployerAuth = isEmployerPlaceholderRoute(activeScreen);

    if (
      !requiresDashboardAuth &&
      !requiresSeekerAuth &&
      !requiresEmployerAuth
    ) {
      return;
    }

    if (!currentUser) {
      setLoginRedirectNotice(
        'Please sign in with your account to access a role-specific dashboard.'
      );
      if (window.location.hash !== '#/login') {
        window.location.hash = '#/login';
      }
      setActiveScreen('login');
      return;
    }

    const requiredRole: UserRole = requiresSeekerAuth
      ? 'JOB_SEEKER'
      : requiresEmployerAuth
        ? 'EMPLOYER'
        : DASHBOARD_ROUTE_TO_ROLE[activeScreen as DashboardScreenRoute];

    if (currentUser.role !== requiredRole) {
      const allowedRoute = ROLE_TO_DASHBOARD_ROUTE[currentUser.role];
      const allowedHash = DASHBOARD_ROUTE_TO_HASH[allowedRoute];
      setDashboardAccessNotice(
        `Access restricted: your account is signed in as ${currentUser.roleLabel}, so you were redirected to ${currentUser.targetDashboardFile}.`
      );
      if (window.location.hash !== allowedHash) {
        window.location.hash = allowedHash;
      }
      setActiveScreen(allowedRoute);
    }
  }, [activeScreen, currentUser, isAuthChecking]);

  const navigateToRegister = () => {
    setLoginRedirectNotice(null);
    setLoginSuccessNotice(null);
    setDashboardAccessNotice(null);
    setHashRoute('#/register');
    setActiveScreen('register');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToLogin = (notice?: string, successNotice?: string) => {
    setLoginRedirectNotice(notice ?? null);
    setLoginSuccessNotice(successNotice ?? null);
    setDashboardAccessNotice(null);
    setHashRoute('#/login');
    setActiveScreen('login');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToForgotPassword = () => {
    setLoginRedirectNotice(null);
    setLoginSuccessNotice(null);
    setDashboardAccessNotice(null);
    if (
      window.location.pathname !== '/forgot-password' ||
      window.location.search ||
      window.location.hash
    ) {
      window.history.pushState(null, '', '/forgot-password');
    }
    setActiveScreen('forgot-password');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToLanding = () => {
    setLoginRedirectNotice(null);
    setLoginSuccessNotice(null);
    setDashboardAccessNotice(null);
    if (
      window.location.pathname !== '/' ||
      window.location.search ||
      window.location.hash.startsWith('#/')
    ) {
      window.history.pushState(null, '', '/');
    }
    setActiveScreen('landing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToHelp = () => {
    setLoginRedirectNotice(null);
    setDashboardAccessNotice(null);
    setHashRoute('#/help');
    setActiveScreen('help');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToJobSeekerHelp = () => {
    setLoginRedirectNotice(null);
    setDashboardAccessNotice(null);
    setHashRoute('#/help/job-seeker');
    setActiveScreen('help-job-seeker');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToEmployerHelp = () => {
    setLoginRedirectNotice(null);
    setDashboardAccessNotice(null);
    setHashRoute('#/help/employer');
    setActiveScreen('help-employer');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLandingPortalIntent = (targetRole: UserRole) => {
    if (currentUser?.role === targetRole) {
      const route = ROLE_TO_DASHBOARD_ROUTE[targetRole];
      window.location.hash = DASHBOARD_ROUTE_TO_HASH[route];
      setActiveScreen(route);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const roleLabel =
      targetRole === 'JOB_SEEKER'
        ? 'Job Seeker'
        : targetRole === 'EMPLOYER'
          ? 'Employer'
          : 'Administrator';
    navigateToLogin(
      `Sign in with a ${roleLabel} account to open the ${roleLabel} portal.`
    );
  };

  const handleGoogleOnboarding = (
    user: AuthenticatedUser,
    preferredRole?: 'JOB_SEEKER' | 'EMPLOYER' | null
  ) => {
    setCurrentUser(user);
    setOnboardingPreferredRole(preferredRole ?? null);
    setLoginRedirectNotice(null);
    window.location.hash = '#/onboarding';
    setActiveScreen('onboarding');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoginSuccess = (
    user: AuthenticatedUser,
    _rememberMe: boolean
  ) => {
    if (currentUser?.userId !== user.userId || currentUser?.role !== user.role) {
      setSeekerProfile(INITIAL_JOB_SEEKER_PROFILE);
      setSavedCv(null);
      setSavedJobIds([]);
      setJobListings([]);
      setIneligibleJobs([]);
      setRecommendedJobs([]);
      setHasUploadedCvForRecs(false);
      setRecommendedCvStatus('NONE');
      setRecommendedCvSummary(null);
      setRecommendedJobsLoading(false);
      setRecommendedJobsError(null);
      setRecommendedJobsMessage(null);
      setSharedApplications([]);
      setEmployerVacancies([]);
      setEmployerOrganization(null);
      setEmployerCandidates(null);
      setAccountDataError(null);
      setAccountDataLoading(false);
    }
    setCurrentUser(user);
    setLoginRedirectNotice(null);
    setDashboardAccessNotice(null);
    setSeekerNavContext(null);
    setEmployerNavContext(null);
    const targetRoute = ROLE_TO_DASHBOARD_ROUTE[user.role];
    setHashRoute(DASHBOARD_ROUTE_TO_HASH[targetRoute]);
    setActiveScreen(targetRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const clearClientSessionState = () => {
    setCurrentUser(null);
    setSeekerProfile(INITIAL_JOB_SEEKER_PROFILE);
    setSavedCv(null);
    setSavedJobIds([]);
    setJobListings([]);
    setIneligibleJobs([]);
    setRecommendedJobs([]);
    setHasUploadedCvForRecs(false);
    setRecommendedCvStatus('NONE');
    setRecommendedCvSummary(null);
    setRecommendedJobsLoading(false);
    setRecommendedJobsError(null);
    setRecommendedJobsMessage(null);
    setEmployerOrganization(null);
    setEmployerCandidates(null);
    setEmployerVacancies([]);
    setSharedApplications([]);
    setAdminStats(null);
    setAdminUsers([]);
    setAdminOrganizations([]);
    setAdminFields([]);
    setAdminAuditLogs([]);
    setDashboardAccessNotice(null);
    setAccountDataError(null);
    setAccountDataLoading(false);
    setLoginRedirectNotice(null);
    setSeekerNavContext(null);
    setEmployerNavContext(null);
  };

  const handleLogoutToLanding = async () => {
    await logoutUser();
    clearClientSessionState();
    navigateToLanding();
  };

  const handleLogoutToLogin = async (notice?: string) => {
    await logoutUser();
    clearClientSessionState();
    navigateToLogin(
      notice || 'You have been logged out. Please sign in to continue.'
    );
  };

  const handleDeleteAccount = async (
    confirmation: 'DELETE',
    currentPassword?: string
  ) => {
    const deletedUserId = currentUser?.userId;
    await deleteAccountApi(confirmation, currentPassword);
    if (deletedUserId) {
      saveStoredSeekerProfile(INITIAL_JOB_SEEKER_PROFILE, deletedUserId);
      saveStoredCvSummary(null, deletedUserId);
      saveStoredJobListings([], deletedUserId);
      saveStoredSavedJobIds([], deletedUserId);
      saveStoredSharedApplications([], deletedUserId);
    }
    clearClientSessionState();
    navigateToLogin(
      'Your account and associated personal data have been permanently deleted.'
    );
  };

  const refreshRecommendedJobsFromApi = () => {
    if (currentUser?.role !== 'JOB_SEEKER') return;
    setRecommendedJobsLoading(true);
    setRecommendedJobsError(null);
    fetchRecommendedJobs()
      .then((res) => {
        setHasUploadedCvForRecs(res.hasUploadedCv);
        setRecommendedCvStatus(res.cvStatus);
        setRecommendedCvSummary(res.cvSummary);
        setRecommendedJobs(res.jobs);
        setRecommendedJobsMessage(res.message ?? null);
        setSavedJobIds(res.savedJobIds);
        saveStoredSavedJobIds(res.savedJobIds, currentUser?.userId);
      })
      .catch((error: unknown) => {
        setRecommendedJobsError(
          error instanceof Error
            ? error.message
            : 'Unable to load CV-based job recommendations right now.'
        );
      })
      .finally(() => {
        setRecommendedJobsLoading(false);
      });
  };

  useEffect(() => {
    if (
      activeScreen === 'seeker-recommended-jobs' &&
      currentUser?.role === 'JOB_SEEKER'
    ) {
      refreshRecommendedJobsFromApi();
    }
  }, [activeScreen, currentUser?.userId, currentUser?.role]);

  const refreshSeekerJobsFromApi = () => {
    if (currentUser?.role !== 'JOB_SEEKER') return;
    fetchSeekerJobs()
      .then((res) => {
        setJobListings(res.jobs);
        setIneligibleJobs(res.ineligibleJobs ?? []);
        saveStoredJobListings(res.jobs, currentUser?.userId);
        setSavedJobIds(res.savedJobIds);
        saveStoredSavedJobIds(res.savedJobIds, currentUser?.userId);
      })
      .catch(() => {
        setAccountDataError(
          'Job listings could not be refreshed. Saved data for this account may be out of date.'
        );
      });
    refreshRecommendedJobsFromApi();
  };

  const handleUpdateSeekerProfile = async (nextProfile: JobSeekerProfile) => {
    const response = await updateMyProfile(nextProfile);
    setSeekerProfile(response.profile);
    saveStoredSeekerProfile(response.profile, currentUser?.userId);

    if (response.user) {
      setCurrentUser(response.user);
    } else if (currentUser?.role === 'JOB_SEEKER') {
      const updatedUser: AuthenticatedUser = {
        ...currentUser,
        fullName: response.profile.personal.fullName || currentUser.fullName,
        email: response.profile.personal.email || currentUser.email,
        organizationOrField: `${response.profile.professional.currentJobTitle} • ${response.profile.personal.location}`,
      };
      setCurrentUser(updatedUser);
    }

    refreshSeekerJobsFromApi();
  };

  const handleUpdateSeekerDiscoverability = async (isDiscoverable: boolean) => {
    const response = await updateMyDiscoverability(isDiscoverable);
    const updated = { ...seekerProfile, isDiscoverable: response.isDiscoverable };
    setSeekerProfile(updated);
    saveStoredSeekerProfile(updated, currentUser?.userId);
  };

  const handleConfirmCvData = async (
    updatedProfile: JobSeekerProfile,
    cvSummary: UploadedCvSummary
  ) => {
    const response = await confirmCvProfile(updatedProfile, {
      fileName: cvSummary.fileName,
      fileSizeBytes: cvSummary.fileSizeBytes,
      fileFormat: cvSummary.fileFormat,
      manuallyEditedCount: cvSummary.manuallyEditedCount,
    });

    setSeekerProfile(response.profile);
    saveStoredSeekerProfile(response.profile, currentUser?.userId);
    setSavedCv(response.cvSummary);
    saveStoredCvSummary(response.cvSummary, currentUser?.userId);

    if (response.user) {
      setCurrentUser(response.user);
    }

    refreshSeekerJobsFromApi();
  };

  const handleDeleteCv = async () => {
    await deleteCvApi();
    setSavedCv(null);
    saveStoredCvSummary(null, currentUser?.userId);
    setHasUploadedCvForRecs(false);
    setRecommendedCvStatus('NONE');
    setRecommendedCvSummary(null);
    setRecommendedJobs([]);
    setRecommendedJobsMessage(null);
    refreshRecommendedJobsFromApi();
  };

  const handleDeleteSeekerProfileData = async () => {
    const response = await deleteMyProfile();
    setSeekerProfile(response.profile);
    saveStoredSeekerProfile(response.profile, currentUser?.userId);
    if (response.user) {
      setCurrentUser(response.user);
    }
    refreshSeekerJobsFromApi();
  };

  const handleToggleSaveJob = async (job: RecommendedJobItem) => {
    const wasSaved = savedJobIds.includes(job.id);
    const optimisticNext = wasSaved
      ? savedJobIds.filter((id) => id !== job.id)
      : [...savedJobIds, job.id];
    setSavedJobIds(optimisticNext);

    try {
      const res = await toggleSaveJobApi(job.id);
      setSavedJobIds(res.savedJobIds);
      saveStoredSavedJobIds(res.savedJobIds, currentUser?.userId);
    } catch {
      setSavedJobIds(savedJobIds);
    }
  };

  const handleSaveEmployerVacancy = async (
    vacancy: EmployerVacancyItem,
    mode: 'draft' | 'publish'
  ): Promise<EmployerVacancyItem> => {
    const payload = {
      title: vacancy.title,
      department: vacancy.department,
      professionalField: vacancy.professionalField ?? '',
      location: vacancy.location,
      employmentType: vacancy.employmentType,
      openings: vacancy.openings,
      salaryRange: vacancy.salaryRange,
      experienceLevel: vacancy.experienceLevel,
      applicationDeadline: vacancy.applicationDeadline,
      description:
        vacancy.description ||
        `${vacancy.title} role in ${vacancy.location}.`,
      mode,
      requirements: vacancy.requirements,
    };

    const response = vacancy.vacancyId
      ? await updateEmployerVacancyApi(vacancy.id, payload)
      : await createEmployerVacancyApi(payload);

    const savedVacancy = response.vacancy;

    setEmployerVacancies((prev) => {
      const filtered = prev.filter((item) => item.id !== savedVacancy.id);
      const next = [savedVacancy, ...filtered];
      saveStoredEmployerVacancies(next, currentUser?.userId);
      return next;
    });



    fetchEmployerOverview()
      .then((overview) => {
        setEmployerOrganization(overview.organization);
        setEmployerVacancies(overview.vacancies);
        saveStoredEmployerVacancies(overview.vacancies, currentUser?.userId);
        setEmployerCandidates(overview.candidates);
        setSharedApplications(overview.applications);
        saveStoredSharedApplications(overview.applications, currentUser?.userId);
      })
      .catch(() => {
        // Ignore background refresh error
      });

    return savedVacancy;
  };

  const handleUpdateEmployerVacancyStatus = async (
    vacancyId: string,
    nextStatus: EmployerVacancyStatus
  ) => {
    const response = await updateEmployerVacancyStatusApi(vacancyId, nextStatus);
    const updated = response.vacancy;
    setEmployerVacancies((prev) => {
      const next = prev.map((vac) => (vac.id === updated.id ? updated : vac));
      saveStoredEmployerVacancies(next, currentUser?.userId);
      return next;
    });
  };

  const handleUpdateOrganizationProfile = async (
    payload: UpdateOrganizationPayload
  ) => {
    const response = await updateEmployerOrganizationApi(payload);
    setEmployerOrganization(response.organization);
    if (response.user) {
      setCurrentUser(response.user);
    }
  };

  const handleScheduleInterview = async (
    applicationId: string,
    payload: ScheduleInterviewPayload
  ): Promise<ScheduledInterviewResult> => {
    const response = await scheduleEmployerInterviewApi(applicationId, payload);
    setSharedApplications((prev) => {
      const next = prev.map((app) =>
        app.id === applicationId
          ? { ...app, status: 'Interview Scheduled' as SharedRecruitmentStatus }
          : app
      );
      saveStoredSharedApplications(next, currentUser?.userId);
      return next;
    });
    return response.interview;
  };

  const handleAdminCreateUser = async (payload: AdminCreateUserInput) => {
    const created = await createAdminUserApi(payload);
    setAdminUsers((users) => [created, ...users]);
  };

  const handleAdminUpdateUser = async (
    userId: string,
    payload: AdminUserIdentityInput
  ) => {
    const updated = await updateAdminUserApi(userId, payload);
    setAdminUsers((users) => users.map((user) => user.id === updated.id ? updated : user));
    setCurrentUser((user) =>
      user?.id === updated.id
        ? { ...user, fullName: updated.name, email: updated.email }
        : user
    );
  };

  const handleAdminUpdateUserStatus = async (
    userId: string,
    status: AdminAccountStatus
  ) => {
    const updated = await updateAdminUserStatusApi(userId, status);
    setAdminUsers((users) => users.map((user) => user.id === updated.id ? updated : user));
  };

  const handleAdminUpdateUserRole = async (userId: string, role: UserRole) => {
    await updateAdminUserRoleApi(userId, role);
    await refreshAdminOverview();
  };

  const handleAdminUpdateOrganization = async (
    organizationId: string,
    payload: AdminOrganizationInput
  ) => {
    const updated = await updateAdminOrganizationApi(organizationId, payload);
    setAdminOrganizations((organizations) =>
      organizations.map((org) => org.id === updated.id ? updated : org)
    );
  };

  const handleAdminDeactivateOrganization = async (organizationId: string) => {
    const updated = await deactivateAdminOrganizationApi(organizationId);
    setAdminOrganizations((organizations) =>
      organizations.map((org) => org.id === updated.id ? updated : org)
    );
  };

  const handleAdminCreateField = async (payload: {
    name: string;
    description?: string;
    configuredRules?: string;
  }) => {
    const created = await createAdminFieldApi(payload);
    setAdminFields((fields) => [...fields, created]);
  };

  const handleAdminUpdateField = async (
    fieldId: string,
    payload: { name: string; description?: string; configuredRules?: string }
  ) => {
    const updated = await updateAdminFieldApi(fieldId, payload);
    setAdminFields((fields) => fields.map((field) => field.id === updated.id ? updated : field));
  };

  const handleAdminDeactivateField = async (fieldId: string) => {
    const updated = await deactivateAdminFieldApi(fieldId);
    setAdminFields((fields) => fields.map((field) => field.id === updated.id ? updated : field));
  };

  const handleApplyToJob = async (job: RecommendedJobItem) => {
    const response = await applyToVacancyApi(job.id);
    const savedApp = response.application;

    setSharedApplications((prev) => {
      const filtered = prev.filter((item) => item.id !== savedApp.id);
      const next = [savedApp, ...filtered];
      saveStoredSharedApplications(next, currentUser?.userId);
      return next;
    });

    handleJobSeekerNavigate('applications', {
      selectedApplication: {
        id: savedApp.id,
        jobTitle: savedApp.vacancyTitle,
        organization: savedApp.organization,
        location: savedApp.location,
        appliedDate: savedApp.appliedDate,
        status: savedApp.status,
        matchScore: savedApp.matchScore,
      },
    });
  };

  const handleWithdrawApplication = async (applicationId: string) => {
    const response = await withdrawApplicationApi(applicationId);
    const updated = response.application;

    setSharedApplications((prev) => {
      const next = prev.map((app) =>
        app.id === updated.id ? updated : app
      );
      saveStoredSharedApplications(next, currentUser?.userId);
      return next;
    });
  };

  const handleUpdateApplicationStatus = async (
    applicationId: string,
    nextStatus: SharedRecruitmentStatus
  ) => {
    const response = await updateEmployerApplicationStatusApi(
      applicationId,
      nextStatus
    );
    const updated = response.application;
    setSharedApplications((prev) => {
      const next = prev.map((app) => (app.id === updated.id ? updated : app));
      saveStoredSharedApplications(next, currentUser?.userId);
      return next;
    });
  };

  const handleJobSeekerNavigate = (
    destination: SeekerDestinationRoute,
    context?: SeekerNavigationContext
  ) => {
    setDashboardAccessNotice(null);
    setSeekerNavContext(context ?? null);

    let nextRoute: ScreenRoute = 'dashboard-job-seeker';
    let nextHash = '#/dashboard/job-seeker';

    switch (destination) {
      case 'overview':
        nextRoute = 'dashboard-job-seeker';
        nextHash = '#/dashboard/job-seeker';
        break;
      case 'profile':
        nextRoute = 'seeker-profile';
        nextHash = '#/seeker/profile';
        break;
      case 'cv':
        nextRoute = 'seeker-cv';
        nextHash = '#/seeker/cv';
        break;
      case 'find-jobs':
        nextRoute = 'seeker-find-jobs';
        nextHash = '#/seeker/jobs';
        break;
      case 'recommended-jobs':
        nextRoute = 'seeker-recommended-jobs';
        nextHash = '#/seeker/recommended-jobs';
        break;
      case 'applications':
        nextRoute = 'seeker-applications';
        nextHash = context?.selectedApplication
          ? `#/seeker/applications/${context.selectedApplication.id}`
          : '#/seeker/applications';
        break;
      case 'job-details':
        nextRoute = 'seeker-job-details';
        nextHash = context?.selectedJob
          ? `#/seeker/jobs/${context.selectedJob.id}`
          : '#/seeker/jobs/details';
        break;
      case 'settings':
        nextRoute = 'seeker-settings';
        nextHash = '#/seeker/settings';
        break;
    }

    window.location.hash = nextHash;
    setActiveScreen(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEmployerNavigate = (
    destination: EmployerDestinationRoute,
    context?: EmployerNavigationContext
  ) => {
    setDashboardAccessNotice(null);
    setEmployerNavContext(context ?? null);

    let nextRoute: ScreenRoute = 'dashboard-employer';
    let nextHash = '#/dashboard/employer';

    switch (destination) {
      case 'overview':
        nextRoute = 'dashboard-employer';
        nextHash = '#/dashboard/employer';
        break;
      case 'organization-profile':
        nextRoute = 'employer-organization';
        nextHash = '#/employer/organization';
        break;
      case 'create-vacancy':
        nextRoute = 'employer-create-vacancy';
        nextHash = '#/employer/vacancies/new';
        break;
      case 'manage-vacancies':
        nextRoute = 'employer-manage-vacancies';
        nextHash = context?.selectedVacancy
          ? `#/employer/vacancies/${context.selectedVacancy.id}`
          : '#/employer/vacancies';
        break;
      case 'recommended-candidates':
        nextRoute = 'employer-candidates';
        nextHash = context?.selectedCandidate
          ? `#/employer/candidates/${context.selectedCandidate.id}`
          : '#/employer/candidates';
        break;
      case 'applicants':
        nextRoute = 'employer-applicants';
        nextHash = context?.selectedApplication
          ? `#/employer/applicants/${context.selectedApplication.id}`
          : '#/employer/applicants';
        break;
      case 'recruitment-pipeline':
        nextRoute = 'employer-pipeline';
        nextHash = '#/employer/pipeline';
        break;
      case 'settings':
        nextRoute = 'employer-settings';
        nextHash = '#/employer/settings';
        break;
    }

    window.location.hash = nextHash;
    setActiveScreen(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderScreen = () => {
    const isProtectedRoute =
      isDashboardRoute(activeScreen) ||
      isSeekerPlaceholderRoute(activeScreen) ||
      isEmployerPlaceholderRoute(activeScreen);

    if (isAuthChecking && isProtectedRoute) {
      return (
        <div className="bg-hero-mesh flex min-h-screen flex-col items-center justify-center px-4 text-center">
          <div className="rounded-3xl border border-slate-200/90 bg-white px-8 py-8 shadow-elevated">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
            <p className="mt-4 font-display text-base font-bold text-slate-900">
              Verifying your session...
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Checking authentication with TalentBridge AI
            </p>
          </div>
        </div>
      );
    }

    if (isProtectedRoute && !currentUser) {
      return null;
    }

    if (activeScreen === 'onboarding' && currentUser) {
      return (
        <GoogleOnboardingPage
          user={currentUser}
          initialRole={onboardingPreferredRole}
          onComplete={(updatedUser) => {
            setOnboardingPreferredRole(null);
            handleLoginSuccess(updatedUser, true);
          }}
          onLogout={handleLogoutToLanding}
        />
      );
    }

    if (activeScreen === 'register') {
      return (
        <RegistrationPage
          onBackToHome={navigateToLanding}
          onNavigateToLogin={(notice) => {
            setRegisterPrefill(null);
            navigateToLogin(notice);
          }}
          onLoginSuccess={handleLoginSuccess}
          onGoogleOnboarding={handleGoogleOnboarding}
          initialPrefill={registerPrefill}
        />
      );
    }

    if (activeScreen === 'forgot-password') {
      return (
        <ForgotPasswordPage
          onBackToHome={navigateToLanding}
          onBackToLogin={() => navigateToLogin()}
        />
      );
    }

    if (activeScreen === 'reset-password') {
      return (
        <ResetPasswordPage
          token={resetPasswordToken}
          onBackToHome={navigateToLanding}
          onBackToLogin={(successNotice) =>
            navigateToLogin(undefined, successNotice)
          }
          onRequestNewLink={navigateToForgotPassword}
        />
      );
    }

    if (activeScreen === 'login') {
      return (
        <LoginPage
          onBackToHome={navigateToLanding}
          onNavigateToRegister={(prefill) => {
            setRegisterPrefill(prefill ?? null);
            navigateToRegister();
          }}
          onNavigateToForgotPassword={navigateToForgotPassword}
          onLoginSuccess={handleLoginSuccess}
          onGoogleOnboarding={(user) => handleGoogleOnboarding(user, null)}
          redirectNotice={loginRedirectNotice}
          successNotice={loginSuccessNotice}
        />
      );
    }

    if (
      activeScreen === 'dashboard-job-seeker' &&
      currentUser?.role === 'JOB_SEEKER'
    ) {
      return (
        <JobSeekerDashboard
          user={currentUser}
          profile={seekerProfile}
          jobListings={jobListings}
          applications={seekerApplications}
          savedJobIds={savedJobIds}
          accessNotice={accountDataLoading ? 'Loading your account data…' : accountDataError || dashboardAccessNotice}
          onToggleSaveJob={handleToggleSaveJob}
          onNavigate={handleJobSeekerNavigate}
          onNavigateToLanding={navigateToLanding}
          onLogout={handleLogoutToLanding}
        />
      );
    }

    if (
      activeScreen === 'seeker-profile' &&
      currentUser?.role === 'JOB_SEEKER'
    ) {
      return (
        <ProfilePage
          user={currentUser}
          profile={seekerProfile}
          recommendedJobsCount={hasUploadedCvForRecs ? recommendedJobs.length : 0}
          applicationsCount={seekerApplications.length}
          onUpdateProfile={handleUpdateSeekerProfile}
          onUpdateDiscoverability={handleUpdateSeekerDiscoverability}
          onNavigate={handleJobSeekerNavigate}
          onNavigateToLanding={navigateToLanding}
          onLogout={handleLogoutToLanding}
        />
      );
    }

    if (activeScreen === 'seeker-cv' && currentUser?.role === 'JOB_SEEKER') {
      return (
        <CVUploadPage
          user={currentUser}
          profile={seekerProfile}
          savedCv={savedCv}
          recommendedJobsCount={hasUploadedCvForRecs ? recommendedJobs.length : 0}
          applicationsCount={seekerApplications.length}
          onConfirmCvData={handleConfirmCvData}
          onDeleteCv={handleDeleteCv}
          onNavigate={handleJobSeekerNavigate}
          onNavigateToLanding={navigateToLanding}
          onLogout={handleLogoutToLanding}
        />
      );
    }

    if (
      (activeScreen === 'seeker-recommended-jobs' ||
        activeScreen === 'seeker-find-jobs') &&
      currentUser?.role === 'JOB_SEEKER'
    ) {
      return (
        <RecommendedJobsPage
          activeRoute={
            activeScreen === 'seeker-find-jobs'
              ? 'find-jobs'
              : 'recommended-jobs'
          }
          user={currentUser}
          profile={seekerProfile}
          jobListings={jobListings}
          ineligibleJobs={ineligibleJobs}
          recommendedJobs={recommendedJobs}
          hasUploadedCv={hasUploadedCvForRecs}
          recommendedCvStatus={recommendedCvStatus}
          recommendedCvSummary={recommendedCvSummary}
          recommendationsLoading={recommendedJobsLoading}
          recommendationsError={recommendedJobsError}
          recommendationsMessage={recommendedJobsMessage}
          onRefreshRecommendations={refreshRecommendedJobsFromApi}
          savedJobIds={savedJobIds}
          appliedJobIds={seekerApplications
            .filter((app) => app.status !== 'Withdrawn')
            .map((app) => app.jobId)}
          applicationsCount={seekerApplications.length}
          accessNotice={accountDataLoading ? 'Loading your account data…' : accountDataError}
          initialSearchQuery={seekerNavContext?.searchQuery}
          onToggleSaveJob={handleToggleSaveJob}
          onApplyJob={handleApplyToJob}
          onNavigate={handleJobSeekerNavigate}
          onNavigateToLanding={navigateToLanding}
          onLogout={handleLogoutToLanding}
        />
      );
    }

    if (
      activeScreen === 'seeker-settings' &&
      currentUser?.role === 'JOB_SEEKER'
    ) {
      return (
        <SettingsPage
          user={currentUser}
          profile={seekerProfile}
          recommendedJobsCount={hasUploadedCvForRecs ? recommendedJobs.length : 0}
          applicationsCount={seekerApplications.length}
          onUpdateProfile={handleUpdateSeekerProfile}
          onUpdateDiscoverability={handleUpdateSeekerDiscoverability}
          onDeleteProfileData={handleDeleteSeekerProfileData}
          onDeleteAccount={handleDeleteAccount}
          onLogoutToLogin={() => handleLogoutToLogin()}
          onNavigate={handleJobSeekerNavigate}
          onNavigateToLanding={navigateToLanding}
          onLogout={() => handleLogoutToLogin()}
        />
      );
    }

    if (
      isSeekerPlaceholderRoute(activeScreen) &&
      currentUser?.role === 'JOB_SEEKER'
    ) {
      return (
        <TemporarySeekerRouteView
          route={activeScreen}
          user={currentUser}
          profile={seekerProfile}
          recommendedJobsCount={hasUploadedCvForRecs ? recommendedJobs.length : 0}
          jobListings={jobListings}
          ineligibleJobs={ineligibleJobs}
          applications={seekerApplications}
          context={seekerNavContext}
          onNavigate={handleJobSeekerNavigate}
          onBackToRecommendedJobs={() =>
            handleJobSeekerNavigate('recommended-jobs')
          }
          onApplyJob={handleApplyToJob}
          onWithdrawApplication={handleWithdrawApplication}
          onDeleteProfileData={handleDeleteSeekerProfileData}
          onBackToHome={navigateToLanding}
          onLogout={() => handleLogoutToLogin()}
        />
      );
    }

    if (
      activeScreen === 'dashboard-employer' &&
      currentUser?.role === 'EMPLOYER'
    ) {
      return (
        <EmployerDashboard
          user={currentUser}
          organization={employerOrganization}
          vacancies={employerVacancies}
          candidates={recommendedCandidates}
          applications={sharedApplications}
          accessNotice={accountDataLoading ? 'Loading your account data…' : accountDataError || dashboardAccessNotice}
          onNavigate={handleEmployerNavigate}
          onNavigateToLanding={navigateToLanding}
          onLogout={handleLogoutToLanding}
        />
      );
    }

    if (
      activeScreen === 'employer-create-vacancy' &&
      currentUser?.role === 'EMPLOYER'
    ) {
      return (
        <CreateVacancyPage
          key={employerNavContext?.selectedVacancy?.id ?? 'new-vacancy'}
          user={currentUser}
          organizationName={employerOrganization?.name}
          vacanciesCount={employerVacancies.length}
          applicantsCount={sharedApplications.length}
          recommendedCandidatesCount={recommendedCandidates.length}
          editingVacancy={employerNavContext?.selectedVacancy ?? null}
          onSaveVacancy={handleSaveEmployerVacancy}
          onNavigate={handleEmployerNavigate}
          onNavigateToLanding={navigateToLanding}
          onLogout={handleLogoutToLanding}
        />
      );
    }

    if (
      activeScreen === 'employer-settings' &&
      currentUser?.role === 'EMPLOYER'
    ) {
      return (
        <EmployerSettingsPage
          user={currentUser}
          organization={employerOrganization}
          vacanciesCount={employerVacancies.length}
          applicantsCount={sharedApplications.length}
          recommendedCandidatesCount={recommendedCandidates.length}
          onOrganizationUpdated={(org) => setEmployerOrganization(org)}
          onLogoutToLogin={handleLogoutToLogin}
          onNavigate={handleEmployerNavigate}
          onNavigateToLanding={navigateToLanding}
          onLogout={handleLogoutToLanding}
        />
      );
    }

    if (
      isEmployerPlaceholderRoute(activeScreen) &&
      currentUser?.role === 'EMPLOYER'
    ) {
      return (
        <TemporaryEmployerRouteView
          route={activeScreen}
          user={currentUser}
          organization={employerOrganization}
          vacancies={employerVacancies}
          candidates={recommendedCandidates}
          applications={sharedApplications}
          context={employerNavContext}
          onUpdateOrganization={handleUpdateOrganizationProfile}
          onUpdateVacancyStatus={handleUpdateEmployerVacancyStatus}
          onUpdateApplicationStatus={handleUpdateApplicationStatus}
          onScheduleInterview={handleScheduleInterview}
          onSelectCandidate={(cand) =>
            handleEmployerNavigate('recommended-candidates', {
              selectedCandidate: cand,
            })
          }
          onEditVacancy={(vac) =>
            handleEmployerNavigate('create-vacancy', {
              selectedVacancy: vac,
            })
          }
          onNavigate={handleEmployerNavigate}
          onCreateVacancy={() => handleEmployerNavigate('create-vacancy')}
          onOpenPipeline={() => handleEmployerNavigate('recruitment-pipeline')}
          onBackToHome={navigateToLanding}
          onLogout={handleLogoutToLanding}
        />
      );
    }

    if (
      activeScreen === 'dashboard-admin' &&
      currentUser?.role === 'ADMIN'
    ) {
      return (
        <AdminDashboard
          user={currentUser}
          stats={adminStats}
          users={adminUsers}
          organizations={adminOrganizations}
          fields={adminFields}
          auditLogs={adminAuditLogs}
          isLoading={adminLoading}
          overviewLoadError={adminLoadError}
          accessNotice={dashboardAccessNotice}
          onRefresh={refreshAdminOverview}
          onCreateUser={handleAdminCreateUser}
          onUpdateUser={handleAdminUpdateUser}
          onUpdateUserStatus={handleAdminUpdateUserStatus}
          onUpdateUserRole={handleAdminUpdateUserRole}
          onUpdateOrganization={handleAdminUpdateOrganization}
          onDeactivateOrganization={handleAdminDeactivateOrganization}
          onCreateField={handleAdminCreateField}
          onUpdateField={handleAdminUpdateField}
          onDeactivateField={handleAdminDeactivateField}
          onNavigateToLanding={navigateToLanding}
          onLogout={handleLogoutToLanding}
        />
      );
    }

    if (isDashboardRoute(activeScreen) && currentUser) {
      const allowedRoute = ROLE_TO_DASHBOARD_ROUTE[currentUser.role];
      if (activeScreen === allowedRoute) {
        return (
          <TemporaryDashboardRouteView
            user={currentUser}
            accessNotice={dashboardAccessNotice}
            onBackToHome={navigateToLanding}
            onLogout={handleLogoutToLanding}
          />
        );
      }
      return null;
    }

    if (activeScreen === 'help') {
      return (
        <HelpPage
          onNavigateHome={navigateToLanding}
          onNavigateHelp={navigateToHelp}
          onNavigateJobSeekerHelp={navigateToJobSeekerHelp}
          onNavigateEmployerHelp={navigateToEmployerHelp}
          onLogin={() => navigateToLogin()}
          onRegister={navigateToRegister}
          onNavigatePortal={handleLandingPortalIntent}
        />
      );
    }

    if (activeScreen === 'help-job-seeker') {
      return (
        <JobSeekerHelpPage
          onNavigateHome={navigateToLanding}
          onNavigateHelp={navigateToHelp}
          onNavigateJobSeekerHelp={navigateToJobSeekerHelp}
          onNavigateEmployerHelp={navigateToEmployerHelp}
          onLogin={() => navigateToLogin()}
          onRegister={navigateToRegister}
          onNavigatePortal={handleLandingPortalIntent}
        />
      );
    }

    if (activeScreen === 'help-employer') {
      return (
        <EmployerHelpPage
          onNavigateHome={navigateToLanding}
          onNavigateHelp={navigateToHelp}
          onNavigateJobSeekerHelp={navigateToJobSeekerHelp}
          onNavigateEmployerHelp={navigateToEmployerHelp}
          onLogin={() => navigateToLogin()}
          onRegister={navigateToRegister}
          onNavigatePortal={handleLandingPortalIntent}
        />
      );
    }

    return (
      <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
        <Navbar
          activePage="landing"
          onNavigateHome={navigateToLanding}
          onNavigateHelp={navigateToHelp}
          onLogin={() => navigateToLogin()}
          onGetStarted={navigateToRegister}
        />

        <main className="flex-1">
          <HeroSection
            onRegisterJobSeeker={navigateToRegister}
            onRegisterEmployer={navigateToRegister}
            onLogin={() => navigateToLogin()}
          />

          {/* Who It's For */}
          <section
            id="who-its-for"
            className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
          >
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-bold tracking-widest text-indigo-600 uppercase">
                Built For Both Sides
              </p>
              <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Simple, transparent hiring for Job Seekers and Employers
              </h2>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-2">
              <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-7 shadow-soft">
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70">
                    <Briefcase className="h-5 w-5" />
                  </div>
                  <h3 className="mt-5 font-display text-xl font-bold text-slate-900">
                    For Job Seekers
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Upload your CV in PDF or DOCX format, review your extracted
                    qualifications, receive personalized job recommendations
                    with clear match explanations, and track every application.
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-5">
                  <button
                    type="button"
                    onClick={navigateToRegister}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 sm:text-sm"
                  >
                    Register as a Job Seeker
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={navigateToJobSeekerHelp}
                    className="text-xs font-semibold text-indigo-600 underline-offset-4 hover:text-indigo-800 hover:underline sm:text-sm"
                  >
                    Setup Guide
                  </button>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-7 shadow-soft">
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-200/70">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <h3 className="mt-5 font-display text-xl font-bold text-slate-900">
                    For Employers
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Create your organization profile, publish vacancies with
                    mandatory and preferred requirements, review applicant CVs
                    and match evidence, and control every hiring stage manually.
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-5">
                  <button
                    type="button"
                    onClick={navigateToRegister}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 shadow-sm transition-colors hover:border-indigo-300 hover:bg-indigo-50/40 hover:text-indigo-700 sm:text-sm"
                  >
                    Register as an Employer
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={navigateToEmployerHelp}
                    className="text-xs font-semibold text-indigo-600 underline-offset-4 hover:text-indigo-800 hover:underline sm:text-sm"
                  >
                    Setup Guide
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Simple How It Works & Get Started */}
          <section
            id="how-it-works"
            className="border-t border-slate-200/80 bg-white"
          >
            <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
              <div className="mx-auto max-w-2xl text-center">
                <p className="text-xs font-bold tracking-widest text-indigo-600 uppercase">
                  How It Works
                </p>
                <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                  Get started in three simple steps
                </h2>
              </div>

              <ol className="mt-10 grid gap-8 sm:grid-cols-3">
                {[
                  {
                    step: '01',
                    title: 'Create Your Account',
                    description:
                      'Register as a Job Seeker or an Employer and sign straight into your role dashboard.',
                  },
                  {
                    step: '02',
                    title: 'Upload a CV or Post a Role',
                    description:
                      'Job Seekers upload a CV for extraction; Employers publish vacancies with clear criteria.',
                  },
                  {
                    step: '03',
                    title: 'Match, Apply & Hire',
                    description:
                      'Explore explainable matches, submit applications, and manage hiring under human control.',
                  },
                ].map((item) => (
                  <li key={item.step} className="text-center sm:text-left">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 font-mono text-xs font-bold text-indigo-700 ring-1 ring-indigo-200/70">
                      {item.step}
                    </span>
                    <h3 className="mt-4 font-display text-base font-bold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {item.description}
                    </p>
                  </li>
                ))}
              </ol>

              <div className="mt-12 flex flex-col items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-slate-50/80 p-6 sm:flex-row">
                <div className="text-center sm:text-left">
                  <p className="font-display text-base font-bold text-slate-900">
                    New to TalentBridge AI?
                  </p>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Read our step-by-step setup guides for Job Seekers and
                    Employers.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={navigateToHelp}
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 shadow-sm transition-colors hover:bg-indigo-50"
                >
                  <HelpCircle className="h-4 w-4" />
                  Open Help Guides
                </button>
              </div>
            </div>
          </section>
        </main>

        <Footer
          onNavigateHome={navigateToLanding}
          onNavigateHelp={navigateToHelp}
          onNavigateJobSeekerHelp={navigateToJobSeekerHelp}
          onNavigateEmployerHelp={navigateToEmployerHelp}
          onNavigatePortal={handleLandingPortalIntent}
        />
      </div>
    );
  };

  return (
    <>
      {renderScreen()}

      <PlaceholderModal
        action={placeholderAction}
        onClose={() => setPlaceholderAction(null)}
      />
    </>
  );
};

export default App;

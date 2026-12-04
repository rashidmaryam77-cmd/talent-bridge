import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  Briefcase,
  Building2,
  CheckCircle2,
  Layers,
  LogOut,
  MapPin,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { BenefitsSection } from './components/BenefitsSection';
import { HowItWorksSection } from './components/HowItWorksSection';
import { FeaturedOpportunitiesSection } from './components/FeaturedOpportunitiesSection';
import { EmployersSection } from './components/EmployersSection';
import { Footer } from './components/Footer';
import { PlaceholderModal } from './components/PlaceholderModal';
import { BrandLogo } from './components/BrandLogo';
import { RegistrationPage } from './pages/RegistrationPage';
import { LoginPage } from './pages/LoginPage';
import { JobSeekerDashboard } from './pages/JobSeekerDashboard';
import { ProfilePage } from './pages/ProfilePage';
import { CVUploadPage } from './pages/CVUploadPage';
import { RecommendedJobsPage } from './pages/RecommendedJobsPage';
import { EmployerDashboard } from './pages/EmployerDashboard';
import { CreateVacancyPage } from './pages/CreateVacancyPage';
import {
  convertVacancyToJobListing,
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
  loadStoredCvSummary,
  loadStoredSeekerProfile,
  saveStoredCvSummary,
  saveStoredSeekerProfile,
} from './data/jobSeekerProfileData';
import {
  buildRecommendedCandidates,
  loadStoredSharedApplications,
  saveStoredSharedApplications,
  SHARED_ORGANIZATION_PROFILE,
  SHARED_RECRUITMENT_STATUSES,
  SharedApplicationRecord,
  SharedRecruitmentStatus,
} from './data/sharedApplicationsData';
import { AuthenticatedUser, UserRole } from './types/auth';
import {
  EmployerCandidateItem,
  EmployerDestinationRoute,
  EmployerNavigationContext,
  EmployerVacancyItem,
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
  | 'register'
  | 'login'
  | DashboardScreenRoute
  | SeekerPlaceholderScreenRoute
  | EmployerPlaceholderScreenRoute;

const SESSION_STORAGE_KEY = 'talentbridge_prototype_session';

const ROLE_TO_DASHBOARD_ROUTE: Record<UserRole, DashboardScreenRoute> = {
  job_seeker: 'dashboard-job-seeker',
  employer: 'dashboard-employer',
  admin: 'dashboard-admin',
};

const DASHBOARD_ROUTE_TO_HASH: Record<DashboardScreenRoute, string> = {
  'dashboard-job-seeker': '#/dashboard/job-seeker',
  'dashboard-employer': '#/dashboard/employer',
  'dashboard-admin': '#/dashboard/admin',
};

const DASHBOARD_ROUTE_TO_ROLE: Record<DashboardScreenRoute, UserRole> = {
  'dashboard-job-seeker': 'job_seeker',
  'dashboard-employer': 'employer',
  'dashboard-admin': 'admin',
};

const SEEKER_PLACEHOLDER_META: Record<
  SeekerPlaceholderScreenRoute,
  {
    title: string;
    targetFile: string;
    routeHash: string;
    description: string;
  }
> = {
  'seeker-profile': {
    title: 'My Profile',
    targetFile: 'ProfilePage.tsx',
    routeHash: '#/seeker/profile',
    description:
      'Candidate profile editing, nursing license verification, and shift/location preferences.',
  },
  'seeker-cv': {
    title: 'My CV & AI Parsing',
    targetFile: 'CVUploadPage.tsx',
    routeHash: '#/seeker/cv',
    description:
      'PDF/DOCX CV upload, simulated AI extraction, and extracted qualification review.',
  },
  'seeker-find-jobs': {
    title: 'Find Jobs',
    targetFile: 'RecommendedJobsPage.tsx',
    routeHash: '#/seeker/jobs',
    description:
      'Interactive job search, multi-criteria filters, and vacancy discovery.',
  },
  'seeker-recommended-jobs': {
    title: 'Recommended Jobs',
    targetFile: 'RecommendedJobsPage.tsx',
    routeHash: '#/seeker/recommended-jobs',
    description:
      'Full AI-recommended opportunities list with explainable qualification matching.',
  },
  'seeker-applications': {
    title: 'My Applications',
    targetFile: 'MyApplicationsPage.tsx',
    routeHash: '#/seeker/applications',
    description:
      'Track all submitted applications below. Status updates performed by Employers reflect here immediately in this prototype session.',
  },
  'seeker-job-details': {
    title: 'Job Details & Match Explanation',
    targetFile: 'JobDetailsPage.tsx',
    routeHash: '#/seeker/jobs/details',
    description:
      'Review the selected vacancy criteria and submit a simulated application. Full standalone details view will be expanded in JobDetailsPage.tsx.',
  },
  'seeker-settings': {
    title: 'Account Settings',
    targetFile: 'SettingsPage.tsx',
    routeHash: '#/seeker/settings',
    description:
      'Account preferences, notification controls, and security settings will be implemented in an upcoming screen.',
  },
};

const EMPLOYER_PLACEHOLDER_META: Record<
  EmployerPlaceholderScreenRoute,
  {
    title: string;
    targetFile: string;
    routeHash: string;
    description: string;
  }
> = {
  'employer-organization': {
    title: 'Organization Profile',
    targetFile: 'OrganizationProfilePage.tsx',
    routeHash: '#/employer/organization',
    description:
      'Shared hospital organization profile used across published vacancies and candidate matching. Full editing will be expanded in OrganizationProfilePage.tsx.',
  },
  'employer-create-vacancy': {
    title: 'Create Vacancy',
    targetFile: 'CreateVacancyPage.tsx',
    routeHash: '#/employer/vacancies/new',
    description:
      'Vacancy authoring, AI-assisted requirement extraction, and publication review.',
  },
  'employer-manage-vacancies': {
    title: 'Manage Vacancies',
    targetFile: 'ManageVacanciesPage.tsx',
    routeHash: '#/employer/vacancies',
    description:
      'All active and draft hospital vacancies are listed below from the shared vacancy store. Full editing/closing controls will be expanded in ManageVacanciesPage.tsx.',
  },
  'employer-candidates': {
    title: 'Recommended Candidates',
    targetFile: 'CandidatesPage.tsx',
    routeHash: '#/employer/candidates',
    description:
      'Browse AI-recommended candidates synced with live Job Seeker profile updates. Full candidate comparison will be expanded in CandidatesPage.tsx.',
  },
  'employer-applicants': {
    title: 'Applicants',
    targetFile: 'ApplicantsPage.tsx',
    routeHash: '#/employer/applicants',
    description:
      'Review incoming applications from the shared store and manually update recruitment statuses. Status changes sync immediately to the Job Seeker portal.',
  },
  'employer-pipeline': {
    title: 'Recruitment Pipeline',
    targetFile: 'RecruitmentPipelinePage.tsx',
    routeHash: '#/employer/pipeline',
    description:
      'Manually advance candidates across recruitment stages below. AI never auto-rejects or auto-hires — all status updates remain human-controlled and sync to Job Seekers.',
  },
  'employer-settings': {
    title: 'Employer Settings',
    targetFile: 'EmployerSettingsPage.tsx',
    routeHash: '#/employer/settings',
    description:
      'Recruiter account preferences, alert controls, and organization access settings will be implemented in an upcoming screen.',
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

const parseScreenFromHash = (hash: string): ScreenRoute => {
  if (hash === '#/register') return 'register';
  if (hash === '#/login') return 'login';
  if (hash === '#/dashboard/job-seeker') return 'dashboard-job-seeker';
  if (hash === '#/dashboard/employer') return 'dashboard-employer';
  if (hash === '#/dashboard/admin') return 'dashboard-admin';
  if (hash === '#/seeker/profile') return 'seeker-profile';
  if (hash === '#/seeker/cv') return 'seeker-cv';
  if (hash === '#/seeker/jobs') return 'seeker-find-jobs';
  if (hash.startsWith('#/seeker/jobs/')) return 'seeker-job-details';
  if (hash === '#/seeker/recommended-jobs') return 'seeker-recommended-jobs';
  if (
    hash === '#/seeker/applications' ||
    hash.startsWith('#/seeker/applications/')
  ) {
    return 'seeker-applications';
  }
  if (hash === '#/seeker/settings') return 'seeker-settings';
  if (hash === '#/employer/organization') return 'employer-organization';
  if (hash === '#/employer/vacancies/new') return 'employer-create-vacancy';
  if (
    hash === '#/employer/vacancies' ||
    hash.startsWith('#/employer/vacancies/')
  ) {
    return 'employer-manage-vacancies';
  }
  if (
    hash === '#/employer/candidates' ||
    hash.startsWith('#/employer/candidates/')
  ) {
    return 'employer-candidates';
  }
  if (
    hash === '#/employer/applicants' ||
    hash.startsWith('#/employer/applicants/')
  ) {
    return 'employer-applicants';
  }
  if (hash === '#/employer/pipeline') return 'employer-pipeline';
  if (hash === '#/employer/settings') return 'employer-settings';
  return 'landing';
};

const loadStoredSession = (): AuthenticatedUser | null => {
  try {
    const raw =
      window.sessionStorage.getItem(SESSION_STORAGE_KEY) ||
      window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthenticatedUser;
    if (
      parsed &&
      typeof parsed.email === 'string' &&
      (parsed.role === 'job_seeker' ||
        parsed.role === 'employer' ||
        parsed.role === 'admin')
    ) {
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
};

const saveStoredSession = (user: AuthenticatedUser, rememberMe: boolean) => {
  try {
    const serialized = JSON.stringify(user);
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, serialized);
    if (rememberMe) {
      window.localStorage.setItem(SESSION_STORAGE_KEY, serialized);
    } else {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage write errors
  }
};

const clearStoredSession = () => {
  try {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
};

const getSharedStatusBadgeClass = (status: SharedRecruitmentStatus): string => {
  switch (status) {
    case 'Offer Extended':
      return 'bg-emerald-100 text-emerald-800 ring-emerald-300';
    case 'Interview Scheduled':
      return 'bg-emerald-50 text-emerald-700 ring-emerald-200';
    case 'Shortlisted':
      return 'bg-indigo-50 text-indigo-700 ring-indigo-200';
    case 'Under Review':
      return 'bg-blue-50 text-blue-700 ring-blue-200';
    case 'Submitted':
      return 'bg-slate-100 text-slate-700 ring-slate-200';
  }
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
    user.role === 'job_seeker'
      ? Briefcase
      : user.role === 'employer'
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
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
              <Layers className="h-3.5 w-3.5" />
              Temporary Route Placeholder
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
            ). This temporary placeholder confirms authenticated role-based
            routing while{' '}
            <code className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-indigo-700">
              {user.targetDashboardFile}
            </code>{' '}
            awaits implementation in a future screen.
          </p>

          <dl className="mt-6 grid gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 text-xs sm:grid-cols-2">
            <div>
              <dt className="font-medium text-slate-500">Authenticated Role</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">
                {user.roleLabel}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500">Target Screen File</dt>
              <dd className="mt-0.5 font-mono font-semibold text-indigo-700">
                {user.targetDashboardFile}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500">Active Route</dt>
              <dd className="mt-0.5 font-mono font-semibold text-slate-800">
                {user.targetRoute}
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
  jobListings: RecommendedJobItem[];
  applications: SharedApplicationRecord[];
  context: SeekerNavigationContext | null;
  onBackToDashboard: () => void;
  onBackToRecommendedJobs: () => void;
  onApplyJob: (job: RecommendedJobItem) => void;
  onBackToHome: () => void;
  onLogout: () => void;
}

const TemporarySeekerRouteView: React.FC<TemporarySeekerRouteViewProps> = ({
  route,
  user,
  jobListings,
  applications,
  context,
  onBackToDashboard,
  onBackToRecommendedJobs,
  onApplyJob,
  onBackToHome,
  onLogout,
}) => {
  const meta = SEEKER_PLACEHOLDER_META[route];
  const hashJobId =
    route === 'seeker-job-details' &&
    window.location.hash.startsWith('#/seeker/jobs/')
      ? window.location.hash.replace('#/seeker/jobs/', '')
      : '';
  const selectedJob =
    route === 'seeker-job-details'
      ? context?.selectedJob ||
        (hashJobId ? jobListings.find((j) => j.id === hashJobId) : undefined)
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
          app.jobId === selectedJob.id ||
          (app.vacancyTitle.toLowerCase() === selectedJob.title.toLowerCase() &&
            app.organization.toLowerCase() ===
              selectedJob.organization.toLowerCase())
      )
    : false;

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
            <button
              type="button"
              onClick={onBackToDashboard}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 sm:text-sm"
            >
              <ArrowLeft className="h-4 w-4" />
              Dashboard
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-red-50 hover:text-red-700 sm:text-sm"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-8 sm:justify-center sm:px-6 sm:py-10">
        <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-elevated sm:p-9">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200/80">
              <Briefcase className="h-3.5 w-3.5" />
              Job Seeker Portal • {user.fullName}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
              <Layers className="h-3.5 w-3.5" />
              Integrated Route Preview
            </span>
          </div>

          <h1 className="mt-5 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {selectedJob ? selectedJob.title : meta.title}
          </h1>

          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {meta.description}
          </p>

          {/* Selected Job Context (from View Details) */}
          {selectedJob && (
            <div className="mt-5 rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-5">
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
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-3 py-1 font-mono text-xs font-bold text-white">
                  <Sparkles className="h-3.5 w-3.5" />
                  {selectedJob.matchScore}% Match
                </span>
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
          )}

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
                        <div>
                          <p className="font-display text-sm font-bold text-slate-900">
                            {app.vacancyTitle}
                          </p>
                          <p className="mt-0.5 text-slate-600">
                            {app.organization} • {app.location} • Applied{' '}
                            {app.appliedDate}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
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
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          )}

          <dl className="mt-5 grid gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 text-xs sm:grid-cols-2">
            <div>
              <dt className="font-medium text-slate-500">Planned Screen File</dt>
              <dd className="mt-0.5 font-mono font-semibold text-indigo-700">
                {meta.targetFile}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500">Active Route</dt>
              <dd className="mt-0.5 font-mono font-semibold text-slate-800">
                {window.location.hash || meta.routeHash}
              </dd>
            </div>
          </dl>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {selectedJob && (
              <button
                type="button"
                disabled={alreadyApplied}
                onClick={() => onApplyJob(selectedJob)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                {alreadyApplied
                  ? 'Application Submitted'
                  : 'Apply for This Job (Simulated)'}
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
            <button
              type="button"
              onClick={onBackToDashboard}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all ${
                selectedJob
                  ? 'border border-slate-300 bg-white text-slate-700 shadow-sm hover:bg-slate-50'
                  : 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-sm hover:from-indigo-700 hover:to-blue-700 hover:shadow-md'
              }`}
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Job Seeker Dashboard
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};

interface TemporaryEmployerRouteViewProps {
  route: EmployerPlaceholderScreenRoute;
  user: AuthenticatedUser;
  vacancies: EmployerVacancyItem[];
  candidates: EmployerCandidateItem[];
  applications: SharedApplicationRecord[];
  context: EmployerNavigationContext | null;
  onUpdateApplicationStatus: (
    applicationId: string,
    status: SharedRecruitmentStatus
  ) => void;
  onSelectCandidate: (candidate: EmployerCandidateItem) => void;
  onBackToDashboard: () => void;
  onCreateVacancy: () => void;
  onOpenPipeline: () => void;
  onBackToHome: () => void;
  onLogout: () => void;
}

const TemporaryEmployerRouteView: React.FC<TemporaryEmployerRouteViewProps> = ({
  route,
  user,
  vacancies,
  candidates,
  applications,
  context,
  onUpdateApplicationStatus,
  onSelectCandidate,
  onBackToDashboard,
  onCreateVacancy,
  onOpenPipeline,
  onBackToHome,
  onLogout,
}) => {
  const meta = EMPLOYER_PLACEHOLDER_META[route];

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
            <button
              type="button"
              onClick={onBackToDashboard}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 sm:text-sm"
            >
              <ArrowLeft className="h-4 w-4" />
              Employer Dashboard
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-red-50 hover:text-red-700 sm:text-sm"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-8 sm:justify-center sm:px-6 sm:py-10">
        <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-elevated sm:p-9">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200/80">
              <Building2 className="h-3.5 w-3.5" />
              Employer Portal • {user.fullName}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
              <Layers className="h-3.5 w-3.5" />
              Integrated Route Preview
            </span>
          </div>

          <h1 className="mt-5 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {selectedVacancy
              ? selectedVacancy.title
              : selectedCandidate
                ? selectedCandidate.name
                : meta.title}
          </h1>

          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {meta.description}
          </p>

          {/* Organization Profile Shared Summary */}
          {route === 'employer-organization' && (
            <div className="mt-5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs">
              <p className="font-display text-base font-bold text-slate-900">
                {SHARED_ORGANIZATION_PROFILE.name}
              </p>
              <p className="mt-0.5 text-slate-600">
                {SHARED_ORGANIZATION_PROFILE.type} •{' '}
                {SHARED_ORGANIZATION_PROFILE.location}
              </p>
              <p className="mt-2 text-slate-600">
                <strong>Accreditation:</strong>{' '}
                {SHARED_ORGANIZATION_PROFILE.accreditation}
              </p>
              <p className="mt-1 text-slate-600">
                <strong>Primary Recruiter:</strong>{' '}
                {SHARED_ORGANIZATION_PROFILE.primaryRecruiter}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {SHARED_ORGANIZATION_PROFILE.departments.map((dept) => (
                  <span
                    key={dept}
                    className="rounded-lg bg-white px-2.5 py-1 font-medium text-slate-700 ring-1 ring-slate-200/80"
                  >
                    {dept}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Manage Vacancies Live List */}
          {selectedVacancy && (
            <div className="mt-5 rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-4 text-xs">
              <p className="font-display text-sm font-bold text-slate-900">
                {selectedVacancy.title} ({selectedVacancy.status})
              </p>
              <p className="mt-1 text-slate-600">
                {selectedVacancy.department} • {selectedVacancy.location} •{' '}
                {selectedVacancy.employmentType} •{' '}
                {selectedVacancy.applicantsCount} applicants
              </p>
            </div>
          )}

          {route === 'employer-manage-vacancies' && (
            <div className="mt-5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Live Shared Vacancies ({vacancies.length})
                </p>
                <button
                  type="button"
                  onClick={onCreateVacancy}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  + Create Vacancy
                </button>
              </div>
              <ul className="mt-3 space-y-2 text-xs">
                {vacancies.map((vac) => (
                  <li
                    key={vac.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3.5 py-2.5 ring-1 ring-slate-200/70"
                  >
                    <div>
                      <p className="font-bold text-slate-900">{vac.title}</p>
                      <p className="text-[11px] text-slate-500">
                        {vac.location} • {vac.employmentType} •{' '}
                        {vac.applicantsCount} applicants • {vac.postedAgo}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                        vac.status === 'Active'
                          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                          : vac.status === 'Draft'
                            ? 'bg-slate-100 text-slate-700 ring-slate-200'
                            : 'bg-amber-50 text-amber-800 ring-amber-200'
                      }`}
                    >
                      {vac.status}
                    </span>
                  </li>
                ))}
              </ul>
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
                        {selectedCandidate.experience} •{' '}
                        {selectedCandidate.location}
                      </p>
                      <p className="mt-1 font-medium text-slate-700">
                        {selectedCandidate.verifiedCredentials}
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

              <ul className="mt-3 space-y-2.5 text-xs">
                {applications.map((app) => {
                  const isFocused = selectedApplication?.id === app.id;
                  return (
                    <li
                      key={app.id}
                      className={`flex flex-col justify-between gap-2.5 rounded-xl bg-white p-3.5 ring-1 sm:flex-row sm:items-center ${
                        isFocused
                          ? 'ring-2 ring-indigo-500'
                          : 'ring-slate-200/80'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-display text-sm font-bold text-slate-900">
                            {app.candidateName}
                          </p>
                          <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700">
                            {app.matchScore}% Match
                          </span>
                        </div>
                        <p className="mt-0.5 text-slate-600">
                          {app.vacancyTitle} • {app.organization} • Applied{' '}
                          {app.appliedDate}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <label
                          htmlFor={`status-${app.id}`}
                          className="sr-only"
                        >
                          Update status for {app.candidateName}
                        </label>
                        <select
                          id={`status-${app.id}`}
                          value={app.status}
                          onChange={(e) =>
                            onUpdateApplicationStatus(
                              app.id,
                              e.target.value as SharedRecruitmentStatus
                            )
                          }
                          aria-label={`Recruitment status for ${app.candidateName} (${app.vacancyTitle})`}
                          className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                        >
                          {SHARED_RECRUITMENT_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <dl className="mt-5 grid gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 text-xs sm:grid-cols-2">
            <div>
              <dt className="font-medium text-slate-500">Planned Screen File</dt>
              <dd className="mt-0.5 font-mono font-semibold text-indigo-700">
                {meta.targetFile}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500">Active Route</dt>
              <dd className="mt-0.5 font-mono font-semibold text-slate-800">
                {window.location.hash || meta.routeHash}
              </dd>
            </div>
          </dl>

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
            <button
              type="button"
              onClick={onBackToDashboard}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Employer Dashboard
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};

export const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(
    loadStoredSession
  );
  const [seekerProfile, setSeekerProfile] = useState<JobSeekerProfile>(
    loadStoredSeekerProfile
  );
  const [savedCv, setSavedCv] = useState<UploadedCvSummary | null>(
    loadStoredCvSummary
  );
  const [savedJobIds, setSavedJobIds] = useState<string[]>(
    loadStoredSavedJobIds
  );
  const [employerVacancies, setEmployerVacancies] = useState<
    EmployerVacancyItem[]
  >(loadStoredEmployerVacancies);
  const [jobListings, setJobListings] = useState<RecommendedJobItem[]>(
    loadStoredJobListings
  );
  const [sharedApplications, setSharedApplications] = useState<
    SharedApplicationRecord[]
  >(loadStoredSharedApplications);
  const [activeScreen, setActiveScreen] = useState<ScreenRoute>(() =>
    parseScreenFromHash(window.location.hash)
  );
  const [placeholderAction, setPlaceholderAction] =
    useState<PlaceholderAction | null>(null);
  const [loginRedirectNotice, setLoginRedirectNotice] = useState<string | null>(
    null
  );
  const [dashboardAccessNotice, setDashboardAccessNotice] = useState<
    string | null
  >(null);
  const [seekerNavContext, setSeekerNavContext] =
    useState<SeekerNavigationContext | null>(null);
  const [employerNavContext, setEmployerNavContext] =
    useState<EmployerNavigationContext | null>(null);

  const recommendedCandidates = useMemo(
    () => buildRecommendedCandidates(seekerProfile),
    [seekerProfile]
  );

  // Applications belonging to the signed-in Job Seeker (or Sarah Ahmed's default prototype records)
  const seekerApplications = useMemo(() => {
    const emailLower = (
      currentUser?.email ||
      seekerProfile.personal.email ||
      'sarah.ahmed@talentbridge.demo'
    ).toLowerCase();
    const matched = sharedApplications.filter(
      (app) => app.candidateEmail.toLowerCase() === emailLower
    );
    return matched.length > 0
      ? matched
      : sharedApplications.filter(
          (app) =>
            app.candidateEmail.toLowerCase() ===
            'sarah.ahmed@talentbridge.demo'
        );
  }, [sharedApplications, currentUser, seekerProfile]);

  useEffect(() => {
    const handleHashChange = () => {
      setActiveScreen(parseScreenFromHash(window.location.hash));
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Enforce role-based route protection for dashboards and role sub-routes
  useEffect(() => {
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
      ? 'job_seeker'
      : requiresEmployerAuth
        ? 'employer'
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
  }, [activeScreen, currentUser]);

  const navigateToRegister = () => {
    setLoginRedirectNotice(null);
    setDashboardAccessNotice(null);
    window.location.hash = '#/register';
    setActiveScreen('register');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToLogin = (notice?: string) => {
    setLoginRedirectNotice(notice ?? null);
    setDashboardAccessNotice(null);
    window.location.hash = '#/login';
    setActiveScreen('login');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToLanding = () => {
    setLoginRedirectNotice(null);
    setDashboardAccessNotice(null);
    if (window.location.hash.startsWith('#/')) {
      window.history.pushState(
        null,
        '',
        window.location.pathname + window.location.search
      );
    }
    setActiveScreen('landing');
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
      targetRole === 'job_seeker'
        ? 'Job Seeker'
        : targetRole === 'employer'
          ? 'Employer'
          : 'Administrator';
    navigateToLogin(
      `Sign in with a ${roleLabel} account to open the ${roleLabel} portal.`
    );
  };

  const handleLoginSuccess = (
    user: AuthenticatedUser,
    rememberMe: boolean
  ) => {
    saveStoredSession(user, rememberMe);
    setCurrentUser(user);
    setLoginRedirectNotice(null);
    setDashboardAccessNotice(null);
    setSeekerNavContext(null);
    setEmployerNavContext(null);
    const targetRoute = ROLE_TO_DASHBOARD_ROUTE[user.role];
    window.location.hash = DASHBOARD_ROUTE_TO_HASH[targetRoute];
    setActiveScreen(targetRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogoutToLanding = () => {
    clearStoredSession();
    setCurrentUser(null);
    setDashboardAccessNotice(null);
    setLoginRedirectNotice(null);
    setSeekerNavContext(null);
    setEmployerNavContext(null);
    navigateToLanding();
  };

  const handleUpdateSeekerProfile = (nextProfile: JobSeekerProfile) => {
    setSeekerProfile(nextProfile);
    saveStoredSeekerProfile(nextProfile);

    if (currentUser?.role === 'job_seeker') {
      const updatedUser: AuthenticatedUser = {
        ...currentUser,
        fullName: nextProfile.personal.fullName || currentUser.fullName,
        email: nextProfile.personal.email || currentUser.email,
        organizationOrField: `${nextProfile.professional.currentJobTitle} • ${nextProfile.personal.location}`,
      };
      setCurrentUser(updatedUser);
      const hasPersistentSession = Boolean(
        window.localStorage.getItem(SESSION_STORAGE_KEY)
      );
      saveStoredSession(updatedUser, hasPersistentSession);
    }
  };

  const handleConfirmCvData = (
    updatedProfile: JobSeekerProfile,
    cvSummary: UploadedCvSummary
  ) => {
    handleUpdateSeekerProfile(updatedProfile);
    setSavedCv(cvSummary);
    saveStoredCvSummary(cvSummary);
  };

  const handleToggleSaveJob = (job: RecommendedJobItem) => {
    setSavedJobIds((prev) => {
      const next = prev.includes(job.id)
        ? prev.filter((id) => id !== job.id)
        : [...prev, job.id];
      saveStoredSavedJobIds(next);
      return next;
    });
  };

  const handleSaveEmployerVacancy = (
    vacancy: EmployerVacancyItem,
    mode: 'draft' | 'publish'
  ) => {
    setEmployerVacancies((prev) => {
      const next = [vacancy, ...prev];
      saveStoredEmployerVacancies(next);
      return next;
    });

    if (mode === 'publish') {
      const newRecommendedJob = convertVacancyToJobListing(
        vacancy,
        seekerProfile
      );
      setJobListings((prev) => {
        const next = [newRecommendedJob, ...prev];
        saveStoredJobListings(next);
        return next;
      });
    }
  };

  const handleApplyToJob = (job: RecommendedJobItem) => {
    const candidateName =
      currentUser?.fullName || seekerProfile.personal.fullName || 'Sarah Ahmed';
    const candidateEmail =
      currentUser?.email ||
      seekerProfile.personal.email ||
      'sarah.ahmed@talentbridge.demo';

    const existing = sharedApplications.find(
      (app) =>
        app.candidateEmail.toLowerCase() === candidateEmail.toLowerCase() &&
        (app.jobId === job.id ||
          (app.vacancyTitle.toLowerCase() === job.title.toLowerCase() &&
            app.organization.toLowerCase() === job.organization.toLowerCase()))
    );

    if (existing) {
      handleJobSeekerNavigate('applications', {
        selectedApplication: {
          id: existing.id,
          jobTitle: existing.vacancyTitle,
          organization: existing.organization,
          location: existing.location,
          appliedDate: existing.appliedDate,
          status: existing.status,
          matchScore: existing.matchScore,
        },
      });
      return;
    }

    const newRecord: SharedApplicationRecord = {
      id: `app-${Date.now().toString(36)}`,
      jobId: job.id,
      vacancyTitle: job.title,
      organization: job.organization,
      location: job.location,
      candidateName,
      candidateEmail,
      appliedDate: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      matchScore: job.matchScore,
      status: 'Submitted',
    };

    setSharedApplications((prev) => {
      const next = [newRecord, ...prev];
      saveStoredSharedApplications(next);
      return next;
    });

    // Increment applicant count on the corresponding employer vacancy if matched
    setEmployerVacancies((prev) => {
      const next = prev.map((vac) => {
        const matchesVac =
          job.id === `job-${vac.id}` ||
          vac.title.toLowerCase() === job.title.toLowerCase();
        return matchesVac
          ? { ...vac, applicantsCount: vac.applicantsCount + 1 }
          : vac;
      });
      saveStoredEmployerVacancies(next);
      return next;
    });

    handleJobSeekerNavigate('applications', {
      selectedApplication: {
        id: newRecord.id,
        jobTitle: newRecord.vacancyTitle,
        organization: newRecord.organization,
        location: newRecord.location,
        appliedDate: newRecord.appliedDate,
        status: newRecord.status,
        matchScore: newRecord.matchScore,
      },
    });
  };

  const handleUpdateApplicationStatus = (
    applicationId: string,
    nextStatus: SharedRecruitmentStatus
  ) => {
    setSharedApplications((prev) => {
      const next = prev.map((app) =>
        app.id === applicationId ? { ...app, status: nextStatus } : app
      );
      saveStoredSharedApplications(next);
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
    if (activeScreen === 'register') {
      return (
        <RegistrationPage
          onBackToHome={navigateToLanding}
          onNavigateToLogin={() => navigateToLogin()}
        />
      );
    }

    if (activeScreen === 'login') {
      return (
        <LoginPage
          onBackToHome={navigateToLanding}
          onNavigateToRegister={navigateToRegister}
          onLoginSuccess={handleLoginSuccess}
          onOpenPlaceholder={setPlaceholderAction}
          redirectNotice={loginRedirectNotice}
        />
      );
    }

    if (
      activeScreen === 'dashboard-job-seeker' &&
      currentUser?.role === 'job_seeker'
    ) {
      return (
        <JobSeekerDashboard
          user={currentUser}
          profile={seekerProfile}
          jobListings={jobListings}
          applications={seekerApplications}
          savedJobIds={savedJobIds}
          accessNotice={dashboardAccessNotice}
          onToggleSaveJob={handleToggleSaveJob}
          onNavigate={handleJobSeekerNavigate}
          onNavigateToLanding={navigateToLanding}
          onLogout={handleLogoutToLanding}
        />
      );
    }

    if (
      activeScreen === 'seeker-profile' &&
      currentUser?.role === 'job_seeker'
    ) {
      return (
        <ProfilePage
          user={currentUser}
          profile={seekerProfile}
          recommendedJobsCount={jobListings.length}
          applicationsCount={seekerApplications.length}
          onUpdateProfile={handleUpdateSeekerProfile}
          onNavigate={handleJobSeekerNavigate}
          onNavigateToLanding={navigateToLanding}
          onLogout={handleLogoutToLanding}
        />
      );
    }

    if (activeScreen === 'seeker-cv' && currentUser?.role === 'job_seeker') {
      return (
        <CVUploadPage
          user={currentUser}
          profile={seekerProfile}
          savedCv={savedCv}
          recommendedJobsCount={jobListings.length}
          applicationsCount={seekerApplications.length}
          onConfirmCvData={handleConfirmCvData}
          onNavigate={handleJobSeekerNavigate}
          onNavigateToLanding={navigateToLanding}
          onLogout={handleLogoutToLanding}
        />
      );
    }

    if (
      (activeScreen === 'seeker-recommended-jobs' ||
        activeScreen === 'seeker-find-jobs') &&
      currentUser?.role === 'job_seeker'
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
          savedJobIds={savedJobIds}
          applicationsCount={seekerApplications.length}
          initialSearchQuery={seekerNavContext?.searchQuery}
          onToggleSaveJob={handleToggleSaveJob}
          onNavigate={handleJobSeekerNavigate}
          onNavigateToLanding={navigateToLanding}
          onLogout={handleLogoutToLanding}
        />
      );
    }

    if (
      isSeekerPlaceholderRoute(activeScreen) &&
      currentUser?.role === 'job_seeker'
    ) {
      return (
        <TemporarySeekerRouteView
          route={activeScreen}
          user={currentUser}
          jobListings={jobListings}
          applications={seekerApplications}
          context={seekerNavContext}
          onBackToDashboard={() => handleJobSeekerNavigate('overview')}
          onBackToRecommendedJobs={() =>
            handleJobSeekerNavigate('recommended-jobs')
          }
          onApplyJob={handleApplyToJob}
          onBackToHome={navigateToLanding}
          onLogout={handleLogoutToLanding}
        />
      );
    }

    if (
      activeScreen === 'dashboard-employer' &&
      currentUser?.role === 'employer'
    ) {
      return (
        <EmployerDashboard
          user={currentUser}
          vacancies={employerVacancies}
          candidates={recommendedCandidates}
          applications={sharedApplications}
          accessNotice={dashboardAccessNotice}
          onNavigate={handleEmployerNavigate}
          onNavigateToLanding={navigateToLanding}
          onLogout={handleLogoutToLanding}
        />
      );
    }

    if (
      activeScreen === 'employer-create-vacancy' &&
      currentUser?.role === 'employer'
    ) {
      return (
        <CreateVacancyPage
          user={currentUser}
          vacanciesCount={employerVacancies.length}
          applicantsCount={sharedApplications.length}
          recommendedCandidatesCount={recommendedCandidates.length}
          onSaveVacancy={handleSaveEmployerVacancy}
          onNavigate={handleEmployerNavigate}
          onNavigateToLanding={navigateToLanding}
          onLogout={handleLogoutToLanding}
        />
      );
    }

    if (
      isEmployerPlaceholderRoute(activeScreen) &&
      currentUser?.role === 'employer'
    ) {
      return (
        <TemporaryEmployerRouteView
          route={activeScreen}
          user={currentUser}
          vacancies={employerVacancies}
          candidates={recommendedCandidates}
          applications={sharedApplications}
          context={employerNavContext}
          onUpdateApplicationStatus={handleUpdateApplicationStatus}
          onSelectCandidate={(cand) =>
            handleEmployerNavigate('recommended-candidates', {
              selectedCandidate: cand,
            })
          }
          onBackToDashboard={() => handleEmployerNavigate('overview')}
          onCreateVacancy={() => handleEmployerNavigate('create-vacancy')}
          onOpenPipeline={() => handleEmployerNavigate('recruitment-pipeline')}
          onBackToHome={navigateToLanding}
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

    return (
      <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
        <Navbar
          onLogin={() => navigateToLogin()}
          onGetStarted={navigateToRegister}
        />

        <main className="flex-1">
          <HeroSection />
          <BenefitsSection />
          <HowItWorksSection />
          <FeaturedOpportunitiesSection
            onOpenSeekerPortal={() => handleLandingPortalIntent('job_seeker')}
          />
          <EmployersSection
            onOpenEmployerPortal={() => handleLandingPortalIntent('employer')}
          />
        </main>

        <Footer onNavigatePortal={handleLandingPortalIntent} />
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

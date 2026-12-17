import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Building2,
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  GitBranch,
  MapPin,
  PlusCircle,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { EmployerShell } from '../components/EmployerShell';
import { getUserInitials } from '../data/jobSeekerProfileData';
import {
  SharedApplicationRecord,
  SharedRecruitmentStatus,
} from '../data/sharedApplicationsData';
import { AuthenticatedUser } from '../types/auth';
import {
  EmployerCandidateItem,
  EmployerDestinationRoute,
  EmployerNavigationContext,
  EmployerOrganizationProfile,
  EmployerVacancyItem,
  EmployerVacancyStatus,
} from '../types/employer';

interface EmployerDashboardProps {
  user: AuthenticatedUser;
  organization?: EmployerOrganizationProfile | null;
  vacancies: EmployerVacancyItem[];
  candidates: EmployerCandidateItem[];
  applications: SharedApplicationRecord[];
  accessNotice?: string | null;
  onNavigate: (
    route: EmployerDestinationRoute,
    context?: EmployerNavigationContext
  ) => void;
  onNavigateToLanding: () => void;
  onLogout: () => void;
}

const RECRUITER_ROLE_TITLE = 'Talent Acquisition Lead';

const getVacancyStatusBadge = (status: EmployerVacancyStatus): string => {
  switch (status) {
    case 'Active':
      return 'bg-emerald-50 text-emerald-700 ring-emerald-200/80';
    case 'Closing Soon':
      return 'bg-amber-50 text-amber-800 ring-amber-200/80';
    case 'Draft':
      return 'bg-slate-100 text-slate-700 ring-slate-200';
    case 'Closed':
      return 'bg-rose-50 text-rose-700 ring-rose-200/80';
  }
};

const getApplicationStatusBadge = (status: SharedRecruitmentStatus): string => {
  switch (status) {
    case 'Offer Extended':
      return 'bg-emerald-100 text-emerald-800 ring-emerald-300';
    case 'Hired':
      return 'bg-emerald-600 text-white ring-emerald-700';
    case 'Rejected':
      return 'bg-rose-100 text-rose-800 ring-rose-300';
    case 'Interview Scheduled':
      return 'bg-emerald-50 text-emerald-700 ring-emerald-200/80';
    case 'Shortlisted':
      return 'bg-indigo-50 text-indigo-700 ring-indigo-200/80';
    case 'Under Review':
      return 'bg-blue-50 text-blue-700 ring-blue-200/80';
    case 'Submitted':
      return 'bg-slate-100 text-slate-700 ring-slate-200';
    case 'Withdrawn':
      return 'bg-rose-50 text-rose-700 ring-rose-200';
  }
};

const CandidateMatchRing: React.FC<{ score: number }> = ({ score }) => {
  const radius = 21;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const stroke = score >= 90 ? '#4F46E5' : '#2563EB';

  return (
    <div
      className="relative flex h-14 w-14 shrink-0 items-center justify-center"
      aria-label={`${score}% match score`}
    >
      <svg className="h-14 w-14 -rotate-90" viewBox="0 0 54 54" aria-hidden="true">
        <circle
          cx="27"
          cy="27"
          r={radius}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="5"
        />
        <circle
          cx="27"
          cy="27"
          r={radius}
          fill="none"
          stroke={stroke}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="font-mono text-xs font-bold text-slate-900">
          {score}%
        </span>
        <span className="mt-0.5 text-[9px] font-medium text-slate-500">
          Match
        </span>
      </div>
    </div>
  );
};

export const EmployerDashboard: React.FC<EmployerDashboardProps> = ({
  user,
  organization,
  vacancies,
  candidates,
  applications,
  accessNotice,
  onNavigate,
  onNavigateToLanding,
  onLogout,
}) => {
  const recruiterName = user.fullName || 'Recruiter';
  const organizationName =
    organization?.name ||
    user.organizationOrField?.split('•')[0]?.trim() ||
    'Organization';
  const recruiterRole =
    user.organizationOrField?.split('•')[1]?.trim() || RECRUITER_ROLE_TITLE;

  const [searchQuery, setSearchQuery] = useState('');

  const activeVacanciesList = useMemo(
    () =>
      vacancies.filter(
        (v) => v.status === 'Active' || v.status === 'Closing Soon'
      ),
    [vacancies]
  );

  const liveStats = useMemo(() => {
    const total = applications.length;
    const underReview = applications.filter(
      (a) => a.status !== 'Submitted' && a.status !== 'Withdrawn'
    ).length;
    const shortlisted = applications.filter(
      (a) =>
        a.status === 'Shortlisted' ||
        a.status === 'Interview Scheduled' ||
        a.status === 'Offer Extended'
    ).length;
    const interviews = applications.filter(
      (a) =>
        a.status === 'Interview Scheduled' || a.status === 'Offer Extended'
    ).length;
    const offers = applications.filter(
      (a) => a.status === 'Offer Extended'
    ).length;

    const pct = (n: number) =>
      total > 0 ? Math.max(8, Math.round((n / total) * 100)) : 0;

    return {
      totalApplications: total,
      recommendedCandidates: candidates.length,
      shortlistedCandidates: shortlisted,
      interviewsScheduled: interviews,
      pipelineStages: [
        {
          label: 'Applications Received',
          count: total,
          percentage: total > 0 ? 100 : 0,
          barColor: 'bg-slate-400',
        },
        {
          label: 'Recruiter Screening Reviewed',
          count: underReview,
          percentage: pct(underReview),
          barColor: 'bg-blue-500',
        },
        {
          label: 'Shortlisted Candidates',
          count: shortlisted,
          percentage: pct(shortlisted),
          barColor: 'bg-indigo-600',
        },
        {
          label: 'Interviews Scheduled',
          count: interviews,
          percentage: pct(interviews),
          barColor: 'bg-violet-600',
        },
        {
          label: 'Offers Extended',
          count: offers,
          percentage: offers > 0 ? pct(offers) : 0,
          barColor: 'bg-emerald-600',
        },
      ],
    };
  }, [applications, candidates]);

  const recentActivityEvents = useMemo(() => {
    const items: Array<{ id: string; text: string; time: string }> = [];
    applications.slice(0, 2).forEach((app) => {
      items.push({
        id: `act-app-${app.id}`,
        text: `${app.candidateName} (${app.matchScore}% match) — ${app.status} for ${app.vacancyTitle}`,
        time: `Applied ${app.appliedDate}`,
      });
    });
    vacancies.slice(0, 2).forEach((vac) => {
      items.push({
        id: `act-vac-${vac.id}`,
        text: `${vac.status} vacancy: ${vac.title} (${vac.applicantsCount} applicants)`,
        time: vac.postedAgo,
      });
    });
    return items.slice(0, 4);
  }, [applications, vacancies]);
  const filteredVacancies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeVacanciesList;
    return activeVacanciesList.filter(
      (vac) =>
        vac.title.toLowerCase().includes(q) ||
        vac.department.toLowerCase().includes(q) ||
        vac.location.toLowerCase().includes(q) ||
        vac.employmentType.toLowerCase().includes(q) ||
        vac.status.toLowerCase().includes(q)
    );
  }, [searchQuery, activeVacanciesList]);

  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return candidates;
    return candidates.filter(
      (cand) =>
        cand.name.toLowerCase().includes(q) ||
        cand.professionalTitle.toLowerCase().includes(q) ||
        cand.skills.some((skill) => skill.toLowerCase().includes(q))
    );
  }, [searchQuery, candidates]);

  const filteredApplications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return applications;
    return applications.filter(
      (app) =>
        app.candidateName.toLowerCase().includes(q) ||
        app.vacancyTitle.toLowerCase().includes(q) ||
        app.status.toLowerCase().includes(q)
    );
  }, [searchQuery, applications]);

  return (
    <EmployerShell
      activeRoute="overview"
      user={user}
      organizationName={organizationName}
      recruiterRole={recruiterRole}
      headerTitle={`Welcome back, ${recruiterName}`}
      vacanciesCount={vacancies.length}
      applicantsCount={applications.length}
      recommendedCandidatesCount={candidates.length}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onNavigate={onNavigate}
      onNavigateToLanding={onNavigateToLanding}
      onLogout={onLogout}
    >
      {/* Role Protection Redirect Notice */}
      {accessNotice && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900 shadow-sm"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>{accessNotice}</span>
        </div>
      )}

      {/* Top Recruiter Action Strip */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-soft sm:flex-row sm:items-center sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-sm font-bold text-slate-900">
              {organizationName} — Recruitment Overview
            </p>
            <p className="text-xs text-slate-500">
              AI assists with candidate ranking — your hiring team controls
              every shortlist, interview, and offer.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('recruitment-pipeline')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:border-indigo-300 hover:bg-indigo-50/40 hover:text-indigo-700"
          >
            <GitBranch className="h-3.5 w-3.5" />
            Recruitment Pipeline
          </button>
          <button
            type="button"
            onClick={() => onNavigate('create-vacancy')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            <PlusCircle className="h-4 w-4" />
            Create Vacancy
          </button>
        </div>
      </div>

      {/* SECTION A — RECRUITMENT STATISTICS */}
      <section aria-labelledby="employer-stats-heading">
        <div className="mb-3.5 flex items-center justify-between">
          <h2
            id="employer-stats-heading"
            className="font-display text-base font-bold text-slate-900 sm:text-lg"
          >
            Recruitment Statistics
          </h2>
          <span className="text-xs text-slate-500">
            Live recruitment metrics
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <button
            type="button"
            onClick={() => onNavigate('manage-vacancies')}
            className="group rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-soft transition-all hover:border-indigo-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                Active Vacancies
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition-colors group-hover:bg-indigo-600 group-hover:text-white">
                <Briefcase className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 font-display text-3xl font-extrabold text-slate-900">
              {activeVacanciesList.length}
            </p>
            <p className="mt-1 text-[11px] font-medium text-indigo-600">
              {activeVacanciesList.length}{' '}
              {activeVacanciesList.length === 1 ? 'role' : 'roles'} open
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('applicants')}
            className="group rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-soft transition-all hover:border-blue-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                Total Applications
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition-colors group-hover:bg-blue-600 group-hover:text-white">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 font-display text-3xl font-extrabold text-slate-900">
              {liveStats.totalApplications}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">Live shared feed</p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('recommended-candidates')}
            className="group rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-soft transition-all hover:border-violet-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                Recommended Candidates
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-50 text-violet-600 transition-colors group-hover:bg-violet-600 group-hover:text-white">
                <Sparkles className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 font-display text-3xl font-extrabold text-slate-900">
              {liveStats.recommendedCandidates}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Candidates with matching evidence
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('recruitment-pipeline')}
            className="group rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-soft transition-all hover:border-indigo-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                Shortlisted Candidates
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600 transition-colors group-hover:bg-sky-600 group-hover:text-white">
                <UserCheck className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 font-display text-3xl font-extrabold text-slate-900">
              {liveStats.shortlistedCandidates}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Manually approved
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('recruitment-pipeline')}
            className="group rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-soft transition-all hover:border-emerald-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                Interviews Scheduled
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
                <CalendarCheck2 className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 font-display text-3xl font-extrabold text-slate-900">
              {liveStats.interviewsScheduled}
            </p>
            <p className="mt-1 text-[11px] font-medium text-emerald-700">
              {liveStats.interviewsScheduled} scheduled
            </p>
          </button>
        </div>
      </section>

      {/* SECTION B — ACTIVE VACANCIES */}
      <section
        aria-labelledby="employer-vacancies-heading"
        className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2
              id="employer-vacancies-heading"
              className="font-display text-base font-bold text-slate-900 sm:text-lg"
            >
              Active Vacancies
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Open positions at {organizationName}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('manage-vacancies')}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
            >
              Manage All
            </button>
            <button
              type="button"
              onClick={() => onNavigate('create-vacancy')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              New Vacancy
            </button>
          </div>
        </div>

        {filteredVacancies.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No active vacancies match &ldquo;{searchQuery}&rdquo;.{' '}
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="font-semibold text-indigo-600 underline"
            >
              Clear search
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                    <th className="pb-3 pr-4">Job Title</th>
                    <th className="pb-3 pr-4">Location</th>
                    <th className="pb-3 pr-4">Employment Type</th>
                    <th className="pb-3 pr-4">Applicants</th>
                    <th className="pb-3 pr-4">Status</th>
                    <th className="pb-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredVacancies.map((vacancy) => (
                    <tr
                      key={vacancy.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="py-3.5 pr-4">
                        <p className="font-display text-sm font-bold text-slate-900">
                          {vacancy.title}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {vacancy.department} • Posted {vacancy.postedAgo}
                        </p>
                      </td>
                      <td className="py-3.5 pr-4 text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {vacancy.location}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4 font-medium text-slate-700">
                        {vacancy.employmentType}
                      </td>
                      <td className="py-3.5 pr-4">
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 font-mono font-semibold text-slate-800">
                          <Users className="h-3.5 w-3.5 text-indigo-600" />
                          {vacancy.applicantsCount}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${getVacancyStatusBadge(
                            vacancy.status
                          )}`}
                        >
                          {vacancy.status}
                        </span>
                      </td>
                      <td className="py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate('manage-vacancies', {
                              selectedVacancy: vacancy,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm transition-colors hover:border-indigo-300 hover:bg-indigo-50"
                        >
                          Manage
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="mt-4 space-y-3 md:hidden">
              {filteredVacancies.map((vacancy) => (
                <div
                  key={vacancy.id}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-bold text-slate-900">
                        {vacancy.title}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {vacancy.department}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ring-1 ${getVacancyStatusBadge(
                        vacancy.status
                      )}`}
                    >
                      {vacancy.status}
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      {vacancy.location}
                    </span>
                    <span>• {vacancy.employmentType}</span>
                    <span>• {vacancy.applicantsCount} applicants</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate('manage-vacancies', {
                        selectedVacancy: vacancy,
                      })
                    }
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                  >
                    Manage Vacancy
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* SECTION C — RECOMMENDED CANDIDATES */}
      <section aria-labelledby="employer-candidates-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="employer-candidates-heading"
              className="font-display text-base font-bold text-slate-900 sm:text-lg"
            >
              Recommended Candidates
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Candidates returned by vacancy matching criteria
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('recommended-candidates')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 shadow-sm transition-colors hover:border-indigo-300 hover:bg-indigo-50/50"
          >
            View All Candidates
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {filteredCandidates.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 shadow-soft">
            No recommended candidates match &ldquo;{searchQuery}&rdquo;.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredCandidates.map((candidate) => (
              <article
                key={candidate.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft transition-all hover:border-indigo-200 hover:shadow-elevated"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 font-display text-sm font-bold text-white shadow-sm">
                        {getUserInitials(candidate.name)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-base font-bold text-slate-900">
                          {candidate.name}
                        </h3>
                        <p className="truncate text-xs font-semibold text-indigo-600">
                          {candidate.professionalTitle}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {candidate.experience}
                        </p>
                      </div>
                    </div>

                    <CandidateMatchRing score={candidate.matchScore} />
                  </div>

                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {candidate.skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-md bg-indigo-50/75 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-100"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
                  <span className="text-[11px] text-slate-500">Discoverable profile</span>

                  <button
                    type="button"
                    onClick={() =>
                      onNavigate('recommended-candidates', {
                        selectedCandidate: candidate,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md"
                  >
                    View Profile
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* LOWER TWO-COLUMN ROW: SECTION D (RECENT APPLICATIONS) + SECTION E (RECRUITMENT ACTIVITY) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* SECTION D — RECENT APPLICATIONS */}
        <section
          aria-labelledby="employer-applications-heading"
          className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6 lg:col-span-7"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2
                id="employer-applications-heading"
                className="font-display text-base font-bold text-slate-900 sm:text-lg"
              >
                Recent Applications
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Review incoming nursing applicants and match scores
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('applicants')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
            >
              View All Applicants
            </button>
          </div>

          {filteredApplications.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No recent applications match &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {filteredApplications.map((application) => {
                const hasEligibility =
                  application.isEligible !== undefined ||
                  application.eligibilityStatus !== undefined;
                const isEligible =
                  application.isEligible ??
                  application.eligibilityStatus !== 'Not Eligible';
                const failedMandatory =
                  application.failedMandatoryRequirements ?? [];
                const explanationText =
                  application.matchExplanation?.aiSummary ||
                  application.matchExplanation?.summary;

                return (
                  <div
                    key={application.id}
                    className="flex flex-col justify-between gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-start"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-sm font-bold text-slate-900">
                          {application.candidateName}
                        </h3>
                        <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700 ring-1 ring-indigo-200/70">
                          {application.matchScore}% Match
                        </span>
                        {hasEligibility && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                              isEligible
                                ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                                : 'bg-rose-50 text-rose-700 ring-rose-200'
                            }`}
                          >
                            {isEligible ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : (
                              <AlertTriangle className="h-3 w-3" />
                            )}
                            {isEligible ? 'Eligible' : 'Not Eligible'}
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${getApplicationStatusBadge(
                            application.status
                          )}`}
                        >
                          {application.status}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span className="font-medium text-slate-700">
                          {application.vacancyTitle}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          Applied {application.appliedDate}
                        </span>
                      </div>

                      {hasEligibility && !isEligible && failedMandatory.length > 0 && (
                        <p className="mt-1.5 text-[11px] font-medium text-rose-800">
                          Missing mandatory requirements:{' '}
                          <span className="font-semibold">
                            {failedMandatory.join(', ')}
                          </span>
                        </p>
                      )}

                      {explanationText && (
                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-600">
                          {explanationText}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onNavigate('applicants', {
                          selectedApplication: application,
                        })
                      }
                      className="shrink-0 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 sm:self-center"
                    >
                      View Application
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* SECTION E — RECRUITMENT ACTIVITY */}
        <section
          aria-labelledby="employer-activity-heading"
          className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6 lg:col-span-5"
        >
          <div>
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2
                  id="employer-activity-heading"
                  className="font-display text-base font-bold text-slate-900 sm:text-lg"
                >
                  Recruitment Activity
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Visual progress across your hiring funnel
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('recruitment-pipeline')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
              >
                Pipeline →
              </button>
            </div>

            {/* Visual Funnel Progress Bars */}
            <div className="mt-4 space-y-3">
              {liveStats.pipelineStages.map((stage) => (
                <div key={stage.label}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {stage.label}
                    </span>
                    <span className="font-mono font-bold text-slate-900">
                      {stage.count}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${stage.barColor} transition-all duration-500`}
                      style={{ width: `${stage.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Recent Hiring Activity Log */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Latest Recruiter Actions
              </p>
              <ul className="mt-2.5 space-y-2.5">
                {recentActivityEvents.length === 0 ? (
                  <li className="text-xs text-slate-500">
                    No recruitment actions yet. Create a vacancy to start
                    receiving applications.
                  </li>
                ) : (
                  recentActivityEvents.map((event) => (
                    <li
                      key={event.id}
                      className="flex items-start gap-2.5 text-xs text-slate-600"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                      <div>
                        <p className="leading-snug text-slate-700">
                          {event.text}
                        </p>
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {event.time}
                        </p>
                      </div>
                    </li>
                  ))
                )}
              </ul>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50/60 px-3.5 py-2.5 text-[11px] text-indigo-900">
            <ShieldCheck className="h-4 w-4 shrink-0 text-indigo-600" />
            <span>
              Human-in-the-Loop standard: AI assists discovery and never
              auto-shortlists or auto-rejects candidates.
            </span>
          </div>
        </section>
      </div>
    </EmployerShell>
  );
};

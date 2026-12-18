import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Briefcase,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { JobSeekerShell } from '../components/JobSeekerShell';
import {
  calculateProfileCompleteness,
  formatYearMonth,
  getUserInitials,
} from '../data/jobSeekerProfileData';
import { SharedApplicationRecord } from '../data/sharedApplicationsData';
import { AuthenticatedUser } from '../types/auth';
import {
  ApplicationStatus,
  JobSeekerProfile,
  RecommendedJobItem,
  SeekerDestinationRoute,
  SeekerNavigationContext,
} from '../types/jobSeeker';

interface JobSeekerDashboardProps {
  user: AuthenticatedUser;
  profile: JobSeekerProfile;
  jobListings: RecommendedJobItem[];
  applications: SharedApplicationRecord[];
  savedJobIds: string[];
  accessNotice?: string | null;
  onToggleSaveJob: (job: RecommendedJobItem) => void;
  onNavigate: (
    route: SeekerDestinationRoute,
    context?: SeekerNavigationContext
  ) => void;
  onNavigateToLanding: () => void;
  onLogout: () => void;
}

const getApplicationStatusStyle = (status: ApplicationStatus): string => {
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
      return 'bg-slate-100 text-slate-700 ring-slate-200/80';
    case 'Withdrawn':
      return 'bg-rose-50 text-rose-700 ring-rose-200/80';
  }
};

const getMatchScoreColor = (score: number): { stroke: string; badge: string } => {
  if (score >= 90) {
    return {
      stroke: '#4F46E5',
      badge: 'bg-indigo-50 text-indigo-700 ring-indigo-200/80',
    };
  }
  if (score >= 85) {
    return {
      stroke: '#2563EB',
      badge: 'bg-blue-50 text-blue-700 ring-blue-200/80',
    };
  }
  return {
    stroke: '#7C3AED',
    badge: 'bg-violet-50 text-violet-700 ring-violet-200/80',
  };
};

interface MatchRingProps {
  score: number;
}

const MatchRing: React.FC<MatchRingProps> = ({ score }) => {
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const { stroke } = getMatchScoreColor(score);

  return (
    <div
      className="relative flex h-14 w-14 shrink-0 items-center justify-center"
      aria-label={`${score}% AI match score`}
    >
      <svg className="h-14 w-14 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
        <circle
          cx="28"
          cy="28"
          r={radius}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="5"
        />
        <circle
          cx="28"
          cy="28"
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

export const JobSeekerDashboard: React.FC<JobSeekerDashboardProps> = ({
  user,
  profile,
  jobListings,
  applications,
  savedJobIds,
  accessNotice,
  onToggleSaveJob,
  onNavigate,
  onNavigateToLanding,
  onLogout,
}) => {
  const displayName = profile.personal.fullName || user.fullName;
  const userInitials = getUserInitials(displayName);
  const completeness = useMemo(
    () => calculateProfileCompleteness(profile),
    [profile]
  );

  const topRecommendedJobs = useMemo(
    () => jobListings.slice(0, 3),
    [jobListings]
  );

  const matchOverviewStats = useMemo(
    () => ({
      recommendedJobsCount: jobListings.length,
      highMatchCount: jobListings.filter((job) => job.matchScore > 84).length,
      interviewCount: applications.filter(
        (application) => application.status === 'Interview Scheduled'
      ).length,
      skillsMatchingPercentage: jobListings.length
        ? Math.round((jobListings.filter((job) => job.matchScore >= 70).length / jobListings.length) * 100)
        : 0,
      skillsMatchingCount: jobListings.filter((j) => j.matchScore >= 70).length,
      applicationsSubmittedCount: applications.length,
      applicationsUnderReviewCount: applications.filter(
        (a) => a.status === 'Under Review' || a.status === 'Shortlisted'
      ).length,
    }),
    [jobListings, applications]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const filteredJobs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return topRecommendedJobs;
    return topRecommendedJobs.filter(
      (job) =>
        job.title.toLowerCase().includes(query) ||
        job.organization.toLowerCase().includes(query) ||
        job.location.toLowerCase().includes(query) ||
        job.shortDescription.toLowerCase().includes(query) ||
        job.matchedSkills.some((skill) => skill.toLowerCase().includes(query))
    );
  }, [searchQuery, topRecommendedJobs]);

  const filteredApplications = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return applications;
    return applications.filter(
      (app) =>
        app.vacancyTitle.toLowerCase().includes(query) ||
        app.organization.toLowerCase().includes(query) ||
        app.status.toLowerCase().includes(query)
    );
  }, [searchQuery, applications]);

  const handleToggleSaveJob = (job: RecommendedJobItem) => {
    const alreadySaved = savedJobIds.includes(job.id);
    onToggleSaveJob(job);

    setSaveFeedback(
      alreadySaved
        ? `Removed "${job.title}" from saved jobs.`
        : `Saved "${job.title}" at ${job.organization}.`
    );

    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setSaveFeedback(null);
    }, 2800);
  };

  const primaryEducation = profile.education[0];
  const primaryExperience = profile.experience[0];
  const yearsLabel =
    profile.professional.yearsOfExperience === '1' ? '1 year' : `${profile.professional.yearsOfExperience} years`;

  return (
    <JobSeekerShell
      activeRoute="overview"
      user={user}
      profile={profile}
      headerTitle={`Welcome back, ${displayName}`}
      headerSubtitle={`${profile.professional.currentJobTitle} • ${profile.personal.location}`}
      recommendedJobsCount={jobListings.length}
      applicationsCount={applications.length}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onSearchSubmit={(query) => onNavigate('find-jobs', { searchQuery: query })}
      onNavigate={onNavigate}
      onNavigateToLanding={onNavigateToLanding}
      onLogout={onLogout}
    >
      {/* Role Protection Redirect Notice (if triggered) */}
      {accessNotice && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900 shadow-sm"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>{accessNotice}</span>
        </div>
      )}

      {/* Live Save Job Toast Feedback */}
      {saveFeedback && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/90 px-4 py-2.5 text-xs font-medium text-indigo-900 shadow-sm"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-indigo-600" />
            {saveFeedback}
          </span>
          <button
            type="button"
            onClick={() => setSaveFeedback(null)}
            className="text-indigo-600 hover:text-indigo-900"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* SECTION A — PROFILE COMPLETENESS */}
      <section
        aria-labelledby="section-profile-completeness"
        className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6"
      >
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200/70">
                <Sparkles className="h-3.5 w-3.5" />
                Profile Completeness
              </span>
              <span className="font-mono text-sm font-bold text-indigo-700">
                {completeness.percentage}% Complete
              </span>
            </div>

            <h2
              id="section-profile-completeness"
              className="mt-2 font-display text-lg font-bold text-slate-900 sm:text-xl"
            >
              {completeness.percentage === 100
                ? 'Your profile is 100% complete for optimal AI matching'
                : 'Strengthen your profile for higher AI match precision'}
            </h2>

            {/* Progress Bar */}
            <div className="mt-3.5 max-w-2xl">
              <div
                role="progressbar"
                aria-valuenow={completeness.percentage}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Profile completeness percentage"
                className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-blue-600 to-violet-600 transition-all duration-500"
                  style={{
                    width: `${completeness.percentage}%`,
                  }}
                />
              </div>
            </div>

            {/* Missing Profile Items */}
            {completeness.missingItems.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-semibold text-slate-500">
                  Missing profile information:
                </p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {completeness.missingItems.map((item) => (
                    <li
                      key={item}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200/80 bg-amber-50/70 px-2.5 py-1 text-xs font-medium text-amber-900"
                    >
                      <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row lg:flex-col">
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
            >
              Complete Profile
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('cv')}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-200 hover:bg-indigo-50/40 hover:text-indigo-700"
            >
              <FileText className="h-3.5 w-3.5" />
              Upload / Update CV
            </button>
          </div>
        </div>
      </section>

      {/* SECTION B — MATCH OVERVIEW */}
      <section aria-labelledby="section-match-overview">
        <div className="mb-3.5 flex items-center justify-between">
          <h2
            id="section-match-overview"
            className="font-display text-base font-bold text-slate-900 sm:text-lg"
          >
            Match Overview
          </h2>
          <span className="text-xs text-slate-500">
            Matching summary
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <button
            type="button"
            onClick={() => onNavigate('recommended-jobs')}
            className="group rounded-2xl border border-slate-200/90 bg-white p-5 text-left shadow-soft transition-all hover:border-indigo-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                Recommended Jobs
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition-colors group-hover:bg-indigo-600 group-hover:text-white">
                <Sparkles className="h-[18px] w-[18px]" />
              </div>
            </div>
            <p className="mt-3 font-display text-3xl font-extrabold text-slate-900">
              {matchOverviewStats.recommendedJobsCount}
            </p>
            <p className="mt-1.5 text-xs font-medium text-indigo-600">
              {matchOverviewStats.highMatchCount} matches above 84% fit
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('find-jobs')}
            className="group rounded-2xl border border-slate-200/90 bg-white p-5 text-left shadow-soft transition-all hover:border-blue-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                Jobs Matching Your Skills
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition-colors group-hover:bg-blue-600 group-hover:text-white">
                <CheckCircle2 className="h-[18px] w-[18px]" />
              </div>
            </div>
            <p className="mt-3 font-display text-3xl font-extrabold text-slate-900">
              {matchOverviewStats.skillsMatchingCount}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-600"
                  style={{ width: `${matchOverviewStats.skillsMatchingPercentage}%` }}
                />
              </div>
              <span className="font-mono text-[11px] font-semibold text-slate-600">
                {matchOverviewStats.skillsMatchingPercentage}%
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('applications')}
            className="group rounded-2xl border border-slate-200/90 bg-white p-5 text-left shadow-soft transition-all hover:border-violet-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                Applications Submitted
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 transition-colors group-hover:bg-violet-600 group-hover:text-white">
                <Briefcase className="h-[18px] w-[18px]" />
              </div>
            </div>
            <p className="mt-3 font-display text-3xl font-extrabold text-slate-900">
              {matchOverviewStats.applicationsSubmittedCount}
            </p>
            <p className="mt-1.5 text-xs text-slate-500">
              {matchOverviewStats.interviewCount} interviews scheduled
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('applications')}
            className="group rounded-2xl border border-slate-200/90 bg-white p-5 text-left shadow-soft transition-all hover:border-emerald-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                Applications Under Review
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
                <Clock className="h-[18px] w-[18px]" />
              </div>
            </div>
            <p className="mt-3 font-display text-3xl font-extrabold text-slate-900">
              {matchOverviewStats.applicationsUnderReviewCount}
            </p>
            <p className="mt-1.5 text-xs text-slate-500">
              Reviewed by organization recruiters
            </p>
          </button>
        </div>
      </section>

      {/* SECTION C — TOP JOB RECOMMENDATIONS */}
      <section aria-labelledby="section-top-recommendations">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="section-top-recommendations"
              className="font-display text-base font-bold text-slate-900 sm:text-lg"
            >
              Top Job Recommendations
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Evidence-based matches tailored to your nursing skills •{' '}
              <span className="font-semibold text-slate-700">
                {savedJobIds.length} saved
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('recommended-jobs')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 shadow-sm transition-colors hover:border-indigo-300 hover:bg-indigo-50/50"
          >
            View All Recommended
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {filteredJobs.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-soft">
            <p className="font-display text-sm font-bold text-slate-900">
              No recommended jobs match &ldquo;{searchQuery}&rdquo;
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Clear your filter or search across all open vacancies on the Find
              Jobs screen.
            </p>
            <div className="mt-4 flex justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Clear Search
              </button>
              <button
                type="button"
                onClick={() =>
                  onNavigate('find-jobs', { searchQuery: searchQuery.trim() })
                }
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Search All Jobs
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredJobs.map((job) => {
              const isSaved = savedJobIds.includes(job.id);
              const { badge } = getMatchScoreColor(job.matchScore);

              return (
                <article
                  key={job.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft transition-all hover:border-indigo-200 hover:shadow-elevated"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ring-1 ${badge}`}
                        >
                          <Sparkles className="h-3 w-3" />
                          {job.matchScore}% Match
                        </span>
                        <h3 className="mt-2.5 font-display text-lg font-bold text-slate-900">
                          {job.title}
                        </h3>
                        <p className="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-slate-700">
                          <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate">{job.organization}</span>
                        </p>
                      </div>

                      <MatchRing score={job.matchScore} />
                    </div>

                    <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2.5 py-1 font-medium text-slate-700 ring-1 ring-slate-200/70">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        {job.location}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2.5 py-1 font-medium text-slate-700 ring-1 ring-slate-200/70">
                        <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                        {job.jobType}
                      </span>
                    </div>

                    <p className="mt-3.5 text-xs leading-relaxed text-slate-600">
                      {job.shortDescription}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {job.matchedSkills.map((skill) => (
                        <span
                          key={skill}
                          className="inline-flex items-center gap-1 rounded-md bg-emerald-50/80 px-2 py-0.5 text-[11px] font-medium text-emerald-800 ring-1 ring-emerald-200/70"
                        >
                          <Check className="h-3 w-3 text-emerald-600" />
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center gap-2.5 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate('job-details', { selectedJob: job })
                      }
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1"
                    >
                      View Details
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleSaveJob(job)}
                      aria-pressed={isSaved}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                        isSaved
                          ? 'border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {isSaved ? (
                        <>
                          <BookmarkCheck className="h-3.5 w-3.5 text-indigo-600" />
                          Saved
                        </>
                      ) : (
                        <>
                          <Bookmark className="h-3.5 w-3.5 text-slate-500" />
                          Save Job
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* LOWER TWO-COLUMN ROW: SECTION D (APPLICATION ACTIVITY) + SECTION E (PROFILE SUMMARY) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* SECTION D — APPLICATION ACTIVITY */}
        <section
          aria-labelledby="section-application-activity"
          className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6 lg:col-span-7"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2
                id="section-application-activity"
                className="font-display text-base font-bold text-slate-900 sm:text-lg"
              >
                Application Activity
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Track recently submitted applications and human review status
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('applications')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
            >
              View All
            </button>
          </div>

          {filteredApplications.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No applications match &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {filteredApplications.map((application) => (
                <div
                  key={application.id}
                  className="flex flex-col justify-between gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-sm font-bold text-slate-900">
                        {application.vacancyTitle}
                      </h3>
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${getApplicationStatusStyle(
                          application.status
                        )}`}
                      >
                        {application.status}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                        <Building2 className="h-3.5 w-3.5 text-slate-400" />
                        {application.organization}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        Applied {application.appliedDate}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onNavigate('applications', {
                        selectedApplication: {
                          id: application.id,
                          jobTitle: application.vacancyTitle,
                          organization: application.organization,
                          location: application.location,
                          appliedDate: application.appliedDate,
                          status: application.status,
                          matchScore: application.matchScore,
                        },
                      })
                    }
                    className="shrink-0 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 sm:self-center"
                  >
                    View Application
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SECTION E — PROFILE SUMMARY */}
        <section
          aria-labelledby="section-profile-summary"
          className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6 lg:col-span-5"
        >
          <div>
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <h2
                id="section-profile-summary"
                className="font-display text-base font-bold text-slate-900 sm:text-lg"
              >
                Profile Summary
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
              >
                Edit Profile
              </button>
            </div>

            {/* Candidate Identity & Professional Title */}
            <div className="mt-4 flex items-center gap-3.5">
              {profile.personal.avatarDataUrl ? (
                <img
                  src={profile.personal.avatarDataUrl}
                  alt={displayName}
                  className="h-12 w-12 shrink-0 rounded-2xl object-cover shadow-sm ring-1 ring-slate-200"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-600 font-display text-base font-bold text-white shadow-sm">
                  {userInitials}
                </div>
              )}
              <div className="min-w-0">
                <h3 className="truncate font-display text-base font-bold text-slate-900">
                  {displayName}
                </h3>
                <p className="text-sm font-semibold text-indigo-600">
                  {profile.professional.currentJobTitle}
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  <span>{profile.personal.location}</span>
                  <span aria-hidden="true">•</span>
                  <span>{yearsLabel} experience</span>
                </p>
              </div>
            </div>

            {/* Skills */}
            <div className="mt-5">
              <h4 className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Key Skills
              </h4>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {profile.skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-lg border border-indigo-100 bg-indigo-50/70 px-2.5 py-1 text-xs font-semibold text-indigo-700"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>

            {/* Education */}
            <div className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
              <div className="flex items-start gap-2.5">
                <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                <div>
                  <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                    Education
                  </p>
                  {primaryEducation ? (
                    <>
                      <p className="mt-0.5 text-xs font-bold text-slate-900">
                        {primaryEducation.degree}
                      </p>
                      <p className="text-xs text-slate-600">
                        {primaryEducation.institution} (Class of{' '}
                        {primaryEducation.graduationYear})
                      </p>
                    </>
                  ) : (
                    <p className="mt-0.5 text-xs text-slate-500">
                      No education added yet.
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Experience */}
            <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
              <div className="flex items-start gap-2.5">
                <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                <div>
                  <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                    Experience
                  </p>
                  {primaryExperience ? (
                    <>
                      <p className="mt-0.5 text-xs font-bold text-slate-900">
                        {primaryExperience.jobTitle} •{' '}
                        {formatYearMonth(primaryExperience.startDate)} –{' '}
                        {primaryExperience.isCurrent
                          ? 'Present'
                          : formatYearMonth(primaryExperience.endDate)}
                      </p>
                      <p className="text-xs font-medium text-slate-700">
                        {primaryExperience.organization}
                      </p>
                      <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-slate-600">
                        {primaryExperience.responsibilities}
                      </p>
                    </>
                  ) : (
                    <p className="mt-0.5 text-xs text-slate-500">
                      No work experience added yet.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-600">
            <ShieldCheck className="h-4 w-4 shrink-0 text-indigo-600" />
            <span>
              Matching results use recorded profile evidence and vacancy criteria.
              Eligibility checks remain deterministic, and recruiters make hiring decisions.
            </span>
          </div>
        </section>
      </div>
    </JobSeekerShell>
  );
};

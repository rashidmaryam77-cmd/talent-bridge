import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Award,
  Banknote,
  Bookmark,
  BookmarkCheck,
  Briefcase,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  Filter,
  GraduationCap,
  Info,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { JobSeekerShell } from '../components/JobSeekerShell';
import {
  DEFAULT_JOB_SEARCH_FILTERS,
  EXPERIENCE_LEVEL_OPTIONS,
  JOB_TYPE_FILTER_OPTIONS,
  loadStoredJobFilters,
  saveStoredJobFilters,
} from '../data/jobListingsData';
import { RecommendedCvSummary } from '../services/jobsService';
import { AuthenticatedUser } from '../types/auth';
import {
  JobEmploymentType,
  JobSearchFilters,
  JobSeekerProfile,
  RecommendedJobItem,
  SeekerDestinationRoute,
  SeekerNavigationContext,
} from '../types/jobSeeker';

interface RecommendedJobsPageProps {
  activeRoute: 'recommended-jobs' | 'find-jobs';
  user: AuthenticatedUser;
  profile: JobSeekerProfile;
  jobListings: RecommendedJobItem[];
  ineligibleJobs?: RecommendedJobItem[];
  recommendedJobs?: RecommendedJobItem[];
  hasUploadedCv?: boolean;
  recommendedCvStatus?: 'NONE' | 'EXTRACTED' | 'CONFIRMED' | 'EXTRACTION_FAILED';
  recommendedCvSummary?: RecommendedCvSummary | null;
  recommendationsLoading?: boolean;
  recommendationsError?: string | null;
  recommendationsMessage?: string | null;
  onRefreshRecommendations?: () => void;
  savedJobIds: string[];
  appliedJobIds?: string[];
  applicationsCount?: number;
  accessNotice?: string | null;
  initialSearchQuery?: string;
  onToggleSaveJob: (job: RecommendedJobItem) => void;
  onApplyJob?: (job: RecommendedJobItem) => Promise<void>;
  onNavigate: (
    route: SeekerDestinationRoute,
    context?: SeekerNavigationContext
  ) => void;
  onNavigateToLanding: () => void;
  onLogout: () => void;
}

const getMatchTheme = (score: number): { stroke: string; badge: string } => {
  if (score >= 90) {
    return {
      stroke: '#4F46E5',
      badge: 'bg-indigo-50 text-indigo-700 ring-indigo-200/80',
    };
  }
  if (score >= 80) {
    return {
      stroke: '#2563EB',
      badge: 'bg-blue-50 text-blue-700 ring-blue-200/80',
    };
  }
  if (score >= 65) {
    return {
      stroke: '#7C3AED',
      badge: 'bg-violet-50 text-violet-700 ring-violet-200/80',
    };
  }
  return {
    stroke: '#64748B',
    badge: 'bg-slate-100 text-slate-700 ring-slate-200',
  };
};

interface CompactMatchRingProps {
  score: number;
}

const CompactMatchRing: React.FC<CompactMatchRingProps> = ({ score }) => {
  const radius = 21;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const { stroke } = getMatchTheme(score);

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

export const RecommendedJobsPage: React.FC<RecommendedJobsPageProps> = ({
  activeRoute,
  user,
  profile,
  jobListings,
  ineligibleJobs = [],
  recommendedJobs = [],
  hasUploadedCv = false,
  recommendedCvStatus = 'NONE',
  recommendedCvSummary = null,
  recommendationsLoading = false,
  recommendationsError = null,
  recommendationsMessage = null,
  onRefreshRecommendations,
  savedJobIds,
  appliedJobIds = [],
  applicationsCount,
  accessNotice,
  initialSearchQuery,
  onToggleSaveJob,
  onApplyJob,
  onNavigate,
  onNavigateToLanding,
  onLogout,
}) => {
  const isRecommendedView = activeRoute === 'recommended-jobs';
  const [recommendedSortBy, setRecommendedSortBy] = useState<'relevance' | 'newest'>('relevance');
  const [recommendedOnlySaved, setRecommendedOnlySaved] = useState(false);

  const [filters, setFilters] = useState<JobSearchFilters>(() => {
    const stored = loadStoredJobFilters(user.userId);
    if (initialSearchQuery && initialSearchQuery.trim()) {
      return {
        ...stored,
        keyword: initialSearchQuery.trim(),
      };
    }
    return stored;
  });

  // Search form inputs stay synced with filters while allowing explicit Search button submits
  const [keywordInput, setKeywordInput] = useState(filters.keyword);
  const [locationInput, setLocationInput] = useState(filters.locationQuery);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [explanationJob, setExplanationJob] =
    useState<RecommendedJobItem | null>(null);
  const [applyingJobId, setApplyingJobId] = useState<string | null>(null);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Sync incoming initialSearchQuery if triggered from header search
  useEffect(() => {
    if (initialSearchQuery && initialSearchQuery.trim()) {
      const trimmed = initialSearchQuery.trim();
      setKeywordInput(trimmed);
      setFilters((prev) => ({ ...prev, keyword: trimmed }));
    }
  }, [initialSearchQuery]);

  // Persist selected filters across prototype session navigation
  useEffect(() => {
    saveStoredJobFilters(filters, user.userId);
  }, [filters, user.userId]);

  // Close match explanation modal on Escape
  useEffect(() => {
    if (!explanationJob) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setExplanationJob(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [explanationJob]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Derive filter dropdown options dynamically from prototype listings
  const professionalFieldOptions = useMemo(
    () => Array.from(new Set(jobListings.map((job) => job.professionalField))),
    [jobListings]
  );

  const locationOptions = useMemo(
    () => Array.from(new Set(jobListings.map((job) => job.location))),
    [jobListings]
  );

  const organizationOptions = useMemo(
    () => Array.from(new Set(jobListings.map((job) => job.organization))),
    [jobListings]
  );

  // Calculate active filter count
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.keyword.trim()) count += 1;
    if (filters.locationQuery.trim()) count += 1;
    if (filters.professionalField !== 'All') count += 1;
    if (filters.locationFilter !== 'All') count += 1;
    if (filters.jobTypes.length > 0) count += filters.jobTypes.length;
    if (filters.experienceLevel !== 'All') count += 1;
    if (filters.organization !== 'All') count += 1;
    if (filters.minMatchScore > 0) count += 1;
    if (filters.onlySaved) count += 1;
    return count;
  }, [filters]);

  // Filter & sort jobs
  const filteredAndSortedJobs = useMemo(() => {
    const kw = filters.keyword.trim().toLowerCase();
    const locKw = filters.locationQuery.trim().toLowerCase();

    const matched = jobListings.filter((job) => {
      if (filters.onlySaved && !savedJobIds.includes(job.id)) {
        return false;
      }

      if (kw) {
        const haystack = [
          job.title,
          job.organization,
          job.professionalField,
          job.shortDescription,
          job.experienceRequirement,
          ...job.matchedSkills,
          ...job.missingSkills,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(kw)) return false;
      }

      if (locKw) {
        const locHaystack = `${job.location} ${job.workModel}`.toLowerCase();
        if (!locHaystack.includes(locKw)) return false;
      }

      if (
        filters.professionalField !== 'All' &&
        job.professionalField !== filters.professionalField
      ) {
        return false;
      }

      if (
        filters.locationFilter !== 'All' &&
        job.location !== filters.locationFilter
      ) {
        return false;
      }

      if (
        filters.jobTypes.length > 0 &&
        !filters.jobTypes.includes(job.employmentType)
      ) {
        return false;
      }

      if (
        filters.experienceLevel !== 'All' &&
        job.experienceLevel !== filters.experienceLevel
      ) {
        return false;
      }

      if (
        filters.organization !== 'All' &&
        job.organization !== filters.organization
      ) {
        return false;
      }

      if (job.matchScore < filters.minMatchScore) {
        return false;
      }

      return true;
    });

    // Sort results
    const sorted = [...matched];
    if (filters.sortBy === 'match_score') {
      sorted.sort((a, b) => b.matchScore - a.matchScore);
    } else if (filters.sortBy === 'newest') {
      sorted.sort((a, b) => a.postedDaysAgo - b.postedDaysAgo);
    } else {
      // Relevance: boost preferred field + match score + freshness
      const preferredField =
        profile.preferences.preferredField ||
        profile.professional.professionalField;
      sorted.sort((a, b) => {
        const scoreA =
          a.matchScore +
          (a.professionalField === preferredField ? 10 : 0) -
          a.postedDaysAgo * 0.5;
        const scoreB =
          b.matchScore +
          (b.professionalField === preferredField ? 10 : 0) -
          b.postedDaysAgo * 0.5;
        return scoreB - scoreA;
      });
    }

    return sorted;
  }, [filters, savedJobIds, profile, jobListings]);

  const displayedRecommendedJobs = useMemo(() => {
    const base = recommendedOnlySaved
      ? recommendedJobs.filter((job) => savedJobIds.includes(job.id))
      : recommendedJobs;

    if (recommendedSortBy === 'newest') {
      return [...base].sort((a, b) => a.postedDaysAgo - b.postedDaysAgo);
    }
    return base;
  }, [recommendedJobs, recommendedOnlySaved, recommendedSortBy, savedJobIds]);

  const savedRecommendedCount = useMemo(
    () => recommendedJobs.filter((job) => savedJobIds.includes(job.id)).length,
    [recommendedJobs, savedJobIds]
  );

  const filteredIneligibleJobs = useMemo(() => {
    const kw = filters.keyword.trim().toLowerCase();
    const locKw = filters.locationQuery.trim().toLowerCase();
    return ineligibleJobs.filter((job) => {
      if (filters.onlySaved && !savedJobIds.includes(job.id)) return false;
      if (kw) {
        const haystack = [
          job.title,
          job.organization,
          job.professionalField,
          job.shortDescription,
          ...job.matchedSkills,
          ...job.missingSkills,
          ...(job.matchExplanation.failedMandatoryRequirements ?? []),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(kw)) return false;
      }
      if (locKw) {
        const locHaystack = `${job.location} ${job.workModel}`.toLowerCase();
        if (!locHaystack.includes(locKw)) return false;
      }
      if (
        filters.professionalField !== 'All' &&
        job.professionalField !== filters.professionalField
      ) {
        return false;
      }
      if (
        filters.locationFilter !== 'All' &&
        job.location !== filters.locationFilter
      ) {
        return false;
      }
      if (
        filters.jobTypes.length > 0 &&
        !filters.jobTypes.includes(job.employmentType)
      ) {
        return false;
      }
      if (
        filters.organization !== 'All' &&
        job.organization !== filters.organization
      ) {
        return false;
      }
      return true;
    });
  }, [filters, savedJobIds, ineligibleJobs]);

  const handleApplyDirect = async (job: RecommendedJobItem) => {
    if (!onApplyJob) {
      onNavigate('job-details', { selectedJob: job });
      return;
    }
    if (applyingJobId) return;
    setApplyError(null);
    setApplyingJobId(job.id);
    try {
      await onApplyJob(job);
    } catch (err) {
      setApplyError(
        err instanceof Error
          ? err.message
          : 'Unable to submit application right now.'
      );
    } finally {
      setApplyingJobId(null);
    }
  };

  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFilters((prev) => ({
      ...prev,
      keyword: keywordInput.trim(),
      locationQuery: locationInput.trim(),
    }));
  };

  const handleToggleJobType = (type: JobEmploymentType) => {
    setFilters((prev) => {
      const exists = prev.jobTypes.includes(type);
      return {
        ...prev,
        jobTypes: exists
          ? prev.jobTypes.filter((item) => item !== type)
          : [...prev.jobTypes, type],
      };
    });
  };

  const handleClearFilters = () => {
    setKeywordInput('');
    setLocationInput('');
    setFilters({ ...DEFAULT_JOB_SEARCH_FILTERS });
  };

  const handleSaveClick = (job: RecommendedJobItem) => {
    const wasSaved = savedJobIds.includes(job.id);
    onToggleSaveJob(job);

    setToastMessage(
      wasSaved
        ? `Removed "${job.title}" from saved opportunities.`
        : `Saved "${job.title}" at ${job.organization}.`
    );
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  };

  const renderFilterControls = () => (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-indigo-600" />
          <h2 className="truncate font-display text-sm font-bold text-slate-900">
            Filters
          </h2>
          {activeFilterCount > 0 && (
            <span className="shrink-0 rounded-full bg-indigo-100 px-2 py-0.5 font-mono text-[10px] font-bold text-indigo-700">
              {activeFilterCount}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleClearFilters}
          disabled={activeFilterCount === 0}
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-indigo-600 transition-colors hover:text-indigo-800 disabled:cursor-not-allowed disabled:text-slate-400"
        >
          <RotateCcw className="h-3 w-3" />
          Clear
        </button>
      </div>

      {/* Professional Field */}
      <div>
        <label
          htmlFor="filter-field"
          className="mb-1.5 block text-xs font-semibold text-slate-700"
        >
          Professional Field
        </label>
        <select
          id="filter-field"
          value={filters.professionalField}
          onChange={(e) =>
            setFilters((prev) => ({
              ...prev,
              professionalField: e.target.value,
            }))
          }
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
        >
          <option value="All">All Fields</option>
          {professionalFieldOptions.map((field) => (
            <option key={field} value={field}>
              {field}
            </option>
          ))}
        </select>
      </div>

      {/* Location */}
      <div>
        <label
          htmlFor="filter-location"
          className="mb-1.5 block text-xs font-semibold text-slate-700"
        >
          Location
        </label>
        <select
          id="filter-location"
          value={filters.locationFilter}
          onChange={(e) =>
            setFilters((prev) => ({ ...prev, locationFilter: e.target.value }))
          }
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
        >
          <option value="All">All Locations</option>
          {locationOptions.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>
      </div>

      {/* Job Type Checkboxes */}
      <fieldset>
        <legend className="mb-2 block text-xs font-semibold text-slate-700">
          Job Type
        </legend>
        <div className="space-y-2">
          {JOB_TYPE_FILTER_OPTIONS.map((type) => {
            const checked = filters.jobTypes.includes(type);
            return (
              <label
                key={type}
                className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1 text-xs text-slate-700 transition-colors hover:bg-slate-50"
              >
                <span className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleToggleJobType(type)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className={checked ? 'font-semibold text-slate-900' : ''}>
                    {type}
                  </span>
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  {
                    jobListings.filter((j) => j.employmentType === type).length
                  }
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Experience Level */}
      <div>
        <label
          htmlFor="filter-experience"
          className="mb-1.5 block text-xs font-semibold text-slate-700"
        >
          Experience Level
        </label>
        <select
          id="filter-experience"
          value={filters.experienceLevel}
          onChange={(e) =>
            setFilters((prev) => ({
              ...prev,
              experienceLevel: e.target.value,
            }))
          }
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
        >
          <option value="All">All Experience Levels</option>
          {EXPERIENCE_LEVEL_OPTIONS.map((level) => (
            <option key={level} value={level}>
              {level}
            </option>
          ))}
        </select>
      </div>

      {/* Organization */}
      <div>
        <label
          htmlFor="filter-organization"
          className="mb-1.5 block text-xs font-semibold text-slate-700"
        >
          Organization
        </label>
        <select
          id="filter-organization"
          value={filters.organization}
          onChange={(e) =>
            setFilters((prev) => ({ ...prev, organization: e.target.value }))
          }
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
        >
          <option value="All">All Organizations</option>
          {organizationOptions.map((org) => (
            <option key={org} value={org}>
              {org}
            </option>
          ))}
        </select>
      </div>

      {/* Match Percentage Range */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label
            htmlFor="filter-match-range"
            className="text-xs font-semibold text-slate-700"
          >
            Minimum Match Score
          </label>
          <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-xs font-bold text-indigo-700">
            {filters.minMatchScore === 0 ? 'Any' : `${filters.minMatchScore}%+`}
          </span>
        </div>
        <input
          id="filter-match-range"
          type="range"
          min={0}
          max={95}
          step={5}
          value={filters.minMatchScore}
          onChange={(e) =>
            setFilters((prev) => ({
              ...prev,
              minMatchScore: Number(e.target.value),
            }))
          }
          className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-indigo-600"
        />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[0, 70, 80, 90].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() =>
                setFilters((prev) => ({ ...prev, minMatchScore: preset }))
              }
              className={`rounded-lg px-2 py-1 font-mono text-[10px] font-semibold transition-colors ${
                filters.minMatchScore === preset
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-200 hover:text-indigo-700'
              }`}
            >
              {preset === 0 ? 'Any' : `${preset}%+`}
            </button>
          ))}
        </div>
      </div>

      {/* Saved Only Toggle */}
      <div className="border-t border-slate-100 pt-4">
        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 text-xs">
          <span className="inline-flex items-center gap-2 font-semibold text-slate-700">
            <BookmarkCheck className="h-4 w-4 text-indigo-600" />
            Saved Jobs Only
          </span>
          <input
            type="checkbox"
            checked={filters.onlySaved}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, onlySaved: e.target.checked }))
            }
            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
        </label>
      </div>
    </div>
  );

  const renderJobCard = (job: RecommendedJobItem) => {
    const isSaved = savedJobIds.includes(job.id);
    const { badge } = getMatchTheme(job.matchScore);

    return (
      <article
        key={job.id}
        className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft transition-all hover:border-indigo-200 hover:shadow-elevated sm:p-6"
      >
        {/* Card Header: Logo, Title/Org, Match Ring */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="flex items-start gap-3.5 min-w-0">
            {/* Organization Logo Placeholder */}
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${job.logoAccent} font-display text-xs font-extrabold tracking-wider text-white shadow-sm`}
              aria-hidden="true"
            >
              {job.organizationCode}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ring-1 ${badge}`}
                >
                  <Sparkles className="h-3 w-3" />
                  {job.matchScore}% Match
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  <CheckCircle2 className="h-3 w-3" />
                  Eligible ({job.matchExplanation.eligibilityStatus})
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                  {job.professionalField}
                </span>
              </div>

              <h3 className="mt-1.5 font-display text-lg font-extrabold text-slate-900 sm:text-xl">
                {job.title}
              </h3>

              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-slate-400" />
                  {job.organization}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  •
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  Posted {job.postedDate} ({job.postedAgo})
                </span>
              </p>
            </div>
          </div>

          <div className="hidden sm:block">
            <CompactMatchRing score={job.matchScore} />
          </div>
        </div>

        {/* Metadata Grid */}
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1 font-medium text-slate-700 ring-1 ring-slate-200/70">
            <MapPin className="h-3.5 w-3.5 text-slate-400" />
            {job.location} ({job.workModel})
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1 font-medium text-slate-700 ring-1 ring-slate-200/70">
            <Briefcase className="h-3.5 w-3.5 text-slate-400" />
            {job.employmentType}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1 font-medium text-slate-700 ring-1 ring-slate-200/70">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            {job.experienceRequirement}
          </span>
          {job.salaryRange && (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50/70 px-2.5 py-1 font-semibold text-emerald-800 ring-1 ring-emerald-200/70">
              <Banknote className="h-3.5 w-3.5 text-emerald-600" />
              {job.salaryRange}
            </span>
          )}
        </div>

        {/* Short Description */}
        <p className="mt-3.5 text-sm leading-relaxed text-slate-600">
          {job.shortDescription}
        </p>

        {/* Matched & Missing Preferred Skills */}
        {(job.matchedSkills.length > 0 || job.missingSkills.length > 0) && (
          <div className="mt-4 space-y-2">
            {job.matchedSkills.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                  Matched Skills:
                </span>
                {job.matchedSkills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-50/80 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200/70"
                  >
                    <Check className="h-3 w-3 text-emerald-600" />
                    {skill}
                  </span>
                ))}
              </div>
            )}

            {job.missingSkills.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                  Missing Preferred:
                </span>
                {job.missingSkills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1 rounded-md bg-amber-50/80 px-2 py-0.5 text-[11px] font-semibold text-amber-900 ring-1 ring-amber-200/80"
                  >
                    <AlertCircle className="h-3 w-3 text-amber-600" />
                    {skill}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Action Bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('job-details', { selectedJob: job })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1"
            >
              View Details
              <ArrowRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              disabled={
                appliedJobIds.includes(job.id) || applyingJobId === job.id
              }
              onClick={() => handleApplyDirect(job)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {applyingJobId === job.id ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Applying...
                </>
              ) : appliedJobIds.includes(job.id) ? (
                'Application Submitted'
              ) : (
                'Apply Now'
              )}
            </button>

            <button
              type="button"
              onClick={() => setExplanationJob(job)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/60 px-3.5 py-2.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <Info className="h-3.5 w-3.5" />
              View Match Explanation
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleSaveClick(job)}
            aria-pressed={isSaved}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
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
  };

  return (
    <JobSeekerShell
      activeRoute={activeRoute}
      user={user}
      profile={profile}
      headerTitle={
        activeRoute === 'find-jobs' ? 'Find Jobs' : 'Recommended Jobs'
      }
      headerSubtitle={
        isRecommendedView
          ? 'Personalized job recommendations matched to your uploaded CV'
          : 'Discover vacancies with deterministic eligibility checks and matching evidence'
      }
      recommendedJobsCount={hasUploadedCv ? recommendedJobs.length : 0}
      applicationsCount={applicationsCount}
      onNavigate={onNavigate}
      onNavigateToLanding={onNavigateToLanding}
      onLogout={onLogout}
    >
      {accessNotice && !isRecommendedView && (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          {accessNotice}
        </div>
      )}

      {/* Save Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/90 px-4 py-2.5 text-xs font-medium text-indigo-900 shadow-sm"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-indigo-600" />
            {toastMessage}
          </span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-indigo-600 hover:text-indigo-900"
            aria-label="Dismiss save feedback"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {applyError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800 shadow-sm"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-600" />
            {applyError}
          </span>
          <button
            type="button"
            onClick={() => setApplyError(null)}
            className="text-rose-600 hover:text-rose-900"
            aria-label="Dismiss error"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {isRecommendedView ? (
        /* ================================================================= */
        /* PERSONALIZED CV-BASED RECOMMENDED JOBS VIEW                       */
        /* ================================================================= */
        recommendationsLoading ? (
          <section
            aria-live="polite"
            className="rounded-3xl border border-slate-200/90 bg-white px-6 py-16 text-center shadow-elevated sm:px-10"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70">
              <Loader2 className="h-7 w-7 animate-spin" />
            </div>
            <h2 className="mt-5 font-display text-xl font-extrabold text-slate-900">
              Finding jobs matched to your CV...
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
              Evaluating your extracted skills, qualifications, experience, and
              career background against open vacancies.
            </p>
          </section>
        ) : recommendationsError ? (
          <section
            role="alert"
            className="rounded-3xl border border-rose-200/90 bg-white px-6 py-12 text-center shadow-soft sm:px-10"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-200">
              <AlertCircle className="h-7 w-7" />
            </div>
            <h2 className="mt-4 font-display text-xl font-extrabold text-slate-900">
              Unable to load CV recommendations
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
              {recommendationsError}
            </p>
            {onRefreshRecommendations && (
              <button
                type="button"
                onClick={onRefreshRecommendations}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md"
              >
                <RefreshCw className="h-4 w-4" />
                Try Again
              </button>
            )}
          </section>
        ) : !hasUploadedCv ? (
          /* EMPTY STATE — NO CV UPLOADED */
          <section
            aria-labelledby="no-cv-recommendations-heading"
            className="rounded-3xl border border-slate-200/90 bg-white px-6 py-12 text-center shadow-elevated sm:px-10 sm:py-16"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white shadow-md">
              <Sparkles className="h-8 w-8" />
            </div>

            <span className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200/70">
              <FileText className="h-3.5 w-3.5" />
              CV Required for Personalized Matching
            </span>

            <h2
              id="no-cv-recommendations-heading"
              className="mt-4 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl"
            >
              Get Jobs Matched to Your Profile
            </h2>

            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Upload your CV so TalentBridge AI can identify your skills,
              educational qualifications, work experience, projects, and career
              interests to recommend opportunities tailored specifically to you.
            </p>

            <div className="mx-auto mt-7 grid max-w-2xl grid-cols-1 gap-3 text-left sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70">
                  <Sparkles className="h-4 w-4" />
                </div>
                <p className="mt-2.5 font-display text-xs font-bold text-slate-900">
                  Skills &amp; Expertise
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                  Matches technical and domain skills directly against job criteria.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-200/70">
                  <GraduationCap className="h-4 w-4" />
                </div>
                <p className="mt-2.5 font-display text-xs font-bold text-slate-900">
                  Education &amp; Experience
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                  Evaluates degrees, certifications, roles, and career progression.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <p className="mt-2.5 font-display text-xs font-bold text-slate-900">
                  Explainable Relevance
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                  Ranks eligible jobs by match score with transparent evidence.
                </p>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('cv')}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
              >
                <Upload className="h-4 w-4" />
                Upload Your CV
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        ) : recommendedCvStatus === 'EXTRACTION_FAILED' ? (
          /* EXTRACTION FAILED STATE */
          <section
            role="alert"
            className="rounded-3xl border border-amber-200/90 bg-white px-6 py-12 text-center shadow-elevated sm:px-10"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <h2 className="mt-4 font-display text-xl font-extrabold text-slate-900 sm:text-2xl">
              CV Extraction Needs Attention
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-slate-600">
              {recommendationsMessage ||
                'We could not extract readable information from your uploaded CV. Please upload a valid PDF or DOCX document so we can generate personalized recommendations.'}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('cv')}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md"
            >
              <Upload className="h-4 w-4" />
              Re-upload Your CV
            </button>
          </section>
        ) : (
          /* CV UPLOADED — PERSONALIZED RECOMMENDATIONS */
          <div className="space-y-5">
            {/* Personalized CV Recommendation Banner */}
            <section
              aria-labelledby="recommended-jobs-heading"
              className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-elevated sm:p-7"
            >
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200/70">
                      <Sparkles className="h-3.5 w-3.5" />
                      Personalized From Your CV
                    </span>
                    {recommendedCvSummary && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                          recommendedCvSummary.extractionStatus === 'CONFIRMED'
                            ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                            : 'bg-amber-50 text-amber-800 ring-amber-200'
                        }`}
                      >
                        <FileCheck2 className="h-3 w-3" />
                        {recommendedCvSummary.extractionStatus === 'CONFIRMED'
                          ? 'Confirmed CV'
                          : 'Extracted CV'}
                      </span>
                    )}
                  </div>

                  <h2
                    id="recommended-jobs-heading"
                    className="mt-2 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl"
                  >
                    Jobs Recommended For You
                  </h2>

                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
                    Ranked by relevance using{' '}
                    <strong className="text-slate-800">
                      {recommendedCvSummary?.fileName || 'your uploaded CV'}
                    </strong>{' '}
                    ({recommendedCvSummary?.fileFormat || 'CV'} • uploaded{' '}
                    {recommendedCvSummary?.uploadedAt || 'recently'}). Only
                    eligible opportunities matching your extracted skills,
                    qualifications, experience, and background appear here.
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('cv')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:border-indigo-300 hover:bg-indigo-50/40 hover:text-indigo-700"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Replace / Update CV
                  </button>
                  {onRefreshRecommendations && (
                    <button
                      type="button"
                      onClick={onRefreshRecommendations}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/60 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Refresh Matches
                    </button>
                  )}
                </div>
              </div>

              {/* Active CV Signals Summary */}
              {recommendedCvSummary && (
                <div className="mt-5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold tracking-wide text-slate-500 uppercase">
                      CV Signals Used For Matching
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-slate-600">
                      {recommendedCvSummary.extractedSkills.length} skills •{' '}
                      {recommendedCvSummary.educationCount} education •{' '}
                      {recommendedCvSummary.experienceCount} experience •{' '}
                      {recommendedCvSummary.certificationsCount} certifications
                    </span>
                  </div>

                  {recommendedCvSummary.extractedSkills.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {recommendedCvSummary.extractedSkills.map((skill) => (
                        <span
                          key={skill}
                          className="inline-flex items-center rounded-md bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-700 shadow-sm ring-1 ring-indigo-200/70"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* View Tabs & Sort Bar */}
              <div className="mt-5 flex flex-col justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
                <div className="inline-flex shrink-0 self-start rounded-xl border border-slate-200 bg-slate-50 p-1">
                  <button
                    type="button"
                    onClick={() => setRecommendedOnlySaved(false)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      !recommendedOnlySaved
                        ? 'bg-white text-indigo-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Recommended ({recommendedJobs.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecommendedOnlySaved(true)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      recommendedOnlySaved
                        ? 'bg-white text-indigo-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Saved ({savedRecommendedCount})
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <label
                    htmlFor="recommended-sort-select"
                    className="text-xs font-semibold text-slate-500"
                  >
                    Sort by:
                  </label>
                  <select
                    id="recommended-sort-select"
                    value={recommendedSortBy}
                    onChange={(e) =>
                      setRecommendedSortBy(
                        e.target.value as 'relevance' | 'newest'
                      )
                    }
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  >
                    <option value="relevance">Best Match (Highest First)</option>
                    <option value="newest">Most Recent</option>
                  </select>
                </div>
              </div>
            </section>

            {/* Recommended Job Cards or No-Match Empty State */}
            {displayedRecommendedJobs.length === 0 ? (
              <section className="rounded-3xl border border-slate-200/90 bg-white p-10 text-center shadow-soft">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                  {recommendedOnlySaved ? (
                    <Bookmark className="h-6 w-6" />
                  ) : (
                    <Sparkles className="h-6 w-6" />
                  )}
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-slate-900">
                  {recommendedOnlySaved
                    ? 'No saved recommended jobs yet'
                    : 'No suitable matching jobs found right now'}
                </h3>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
                  {recommendedOnlySaved
                    ? 'Bookmark any recommended opportunity to keep track of it here.'
                    : 'None of the currently open vacancies match the skills, qualifications, and experience extracted from your uploaded CV. You can update your CV or browse all open roles in Find Jobs.'}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  {recommendedOnlySaved ? (
                    <button
                      type="button"
                      onClick={() => setRecommendedOnlySaved(false)}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md"
                    >
                      View All Recommendations
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onNavigate('cv')}
                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md"
                      >
                        <Upload className="h-4 w-4" />
                        Update / Replace CV
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('find-jobs')}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
                      >
                        <Search className="h-4 w-4" />
                        Explore Find Jobs
                      </button>
                    </>
                  )}
                </div>
              </section>
            ) : (
              <section
                aria-label="CV-matched job recommendations"
                className="space-y-4"
              >
                {displayedRecommendedJobs.map((job) => renderJobCard(job))}
              </section>
            )}
          </div>
        )
      ) : (
        <>
          {/* TOP SECTION — HERO SEARCH BAR */}
      <section
        aria-labelledby="jobs-search-heading"
        className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-elevated sm:p-7"
      >
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200/70">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Assisted Opportunity Discovery
            </span>
            <h2
              id="jobs-search-heading"
              className="mt-2 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl"
            >
              Find Opportunities That Match Your Skills
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
              Showing opportunities matched against{' '}
              <strong className="text-slate-800">
                {profile.personal.fullName}
              </strong>
              &apos;s profile ({profile.skills.slice(0, 4).join(', ')}). Match
              percentages summarize deterministic matching against your profile
              evidence and the vacancy criteria.
            </p>
          </div>

          <div className="inline-flex shrink-0 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() =>
                setFilters((prev) => ({ ...prev, onlySaved: false }))
              }
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                !filters.onlySaved
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Jobs ({jobListings.length})
            </button>
            <button
              type="button"
              onClick={() =>
                setFilters((prev) => ({ ...prev, onlySaved: true }))
              }
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                filters.onlySaved
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Saved ({savedJobIds.length})
            </button>
          </div>
        </div>

        {/* Search Inputs Row */}
        <form
          onSubmit={handleSearchSubmit}
          className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-12"
        >
          <div className="relative md:col-span-5">
            <label htmlFor="job-search-input" className="sr-only">
              Search jobs by title, skill, or organization
            </label>
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              id="job-search-input"
              type="text"
              value={keywordInput}
              onChange={(e) => {
                setKeywordInput(e.target.value);
                setFilters((prev) => ({ ...prev, keyword: e.target.value }));
              }}
              placeholder="Job title, skill, or organization (e.g., Nurse, ICU)..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-8 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            {keywordInput && (
              <button
                type="button"
                onClick={() => {
                  setKeywordInput('');
                  setFilters((prev) => ({ ...prev, keyword: '' }));
                }}
                aria-label="Clear job search"
                className="absolute right-2.5 top-2.5 rounded p-0.5 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="relative md:col-span-4">
            <label htmlFor="location-search-input" className="sr-only">
              Search by location
            </label>
            <MapPin className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              id="location-search-input"
              type="text"
              value={locationInput}
              onChange={(e) => {
                setLocationInput(e.target.value);
                setFilters((prev) => ({
                  ...prev,
                  locationQuery: e.target.value,
                }));
              }}
              placeholder="Location (e.g., Islamabad, Lahore, Remote)..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-8 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            {locationInput && (
              <button
                type="button"
                onClick={() => {
                  setLocationInput('');
                  setFilters((prev) => ({ ...prev, locationQuery: '' }));
                }}
                aria-label="Clear location search"
                className="absolute right-2.5 top-2.5 rounded p-0.5 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex gap-2 md:col-span-3">
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
            >
              <Search className="h-4 w-4" />
              Search
            </button>

            <button
              type="button"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 lg:hidden"
              aria-expanded={mobileFiltersOpen}
            >
              <Filter className="h-4 w-4 text-indigo-600" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-indigo-600 px-1.5 py-0.5 font-mono text-[10px] text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Mobile Collapsible Filter Panel */}
      {mobileFiltersOpen && (
        <section
          aria-label="Mobile job filters"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft lg:hidden"
        >
          {renderFilterControls()}
        </section>
      )}

      {/* MAIN TWO-COLUMN AREA: FILTER SIDEBAR + JOB LISTINGS */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Desktop Filter Sidebar */}
        <aside
          aria-label="Job filters sidebar"
          className="hidden lg:col-span-4 lg:block xl:col-span-3"
        >
          <div className="sticky top-24 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft">
            {renderFilterControls()}
          </div>
        </aside>

        {/* Job Listings Column */}
        <section
          aria-label="Job search results"
          className="space-y-4 lg:col-span-8 xl:col-span-9"
        >
          {/* Results Count & Sort Bar */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3.5 shadow-soft sm:flex-row sm:items-center sm:px-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span>
                Showing{' '}
                <strong className="font-bold text-slate-900">
                  {filteredAndSortedJobs.length}
                </strong>{' '}
                of{' '}
                <strong className="font-bold text-slate-900">
                  {jobListings.length}
                </strong>{' '}
                opportunities
              </span>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  <RotateCcw className="h-3 w-3" />
                  Clear Filters
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="jobs-sort-select"
                className="text-xs font-semibold text-slate-500"
              >
                Sort by:
              </label>
              <select
                id="jobs-sort-select"
                value={filters.sortBy}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    sortBy: e.target.value as JobSearchFilters['sortBy'],
                  }))
                }
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              >
                <option value="relevance">Relevance</option>
                <option value="match_score">Match Score (Highest)</option>
                <option value="newest">Newest</option>
              </select>
            </div>
          </div>

          {/* NO-RESULTS STATE */}
          {filteredAndSortedJobs.length === 0 ? (
            <div className="rounded-3xl border border-slate-200/90 bg-white p-10 text-center shadow-soft">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                <Search className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-slate-900">
                No matching opportunities found
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
                Try broadening your search terms, lowering the minimum match
                score threshold, or clearing active filters to explore all
                available vacancies.
              </p>
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md"
              >
                <RotateCcw className="h-4 w-4" />
                Clear All Filters
              </button>
            </div>
          ) : (
            /* JOB CARDS LIST */
            <div className="space-y-4">
              {filteredAndSortedJobs.map((job) => renderJobCard(job))}
            </div>
          )}

          {filteredIneligibleJobs.length > 0 && (
            <div className="mt-8 rounded-2xl border border-amber-200/90 bg-amber-50/50 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-bold text-slate-900">
                    Other Open Vacancies — Mandatory Requirements Not Met ({filteredIneligibleJobs.length})
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    You do not meet all mandatory requirements for these roles, so they are marked Not Eligible. However, you can still review the requirements and submit an application for employer consideration.
                  </p>
                </div>
              </div>
              <ul className="mt-3 space-y-3">
                {filteredIneligibleJobs.map((job) => {
                  const isAlreadyApplied = appliedJobIds.includes(job.id);
                  const failedMandatoryItems =
                    job.matchExplanation.criteriaBreakdown.filter(
                      (item) => item.mandatory && item.status !== 'matched'
                    );
                  const fallbackFailed =
                    job.matchExplanation.failedMandatoryRequirements ?? [];

                  return (
                    <li
                      key={job.id}
                      className="rounded-xl border border-amber-200 bg-white p-4 text-xs shadow-sm"
                    >
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200">
                              <AlertTriangle className="h-3 w-3" />
                              Not Eligible
                            </span>
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                              {job.matchScore}% Match
                            </span>
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                              {job.professionalField}
                            </span>
                          </div>
                          <p className="mt-1.5 font-display text-sm font-bold text-slate-900">
                            {job.title} — {job.organization}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {job.location} • {job.employmentType} • Posted {job.postedAgo}
                          </p>
                        </div>
                      </div>

                      <div
                        role="note"
                        className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200/90 bg-amber-50/80 px-3 py-2 text-xs text-amber-900"
                      >
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                        <span>
                          You do not meet all the mandatory requirements for this position. However, you can still submit your application, and the employer may review your profile.
                        </span>
                      </div>

                      {(failedMandatoryItems.length > 0 || fallbackFailed.length > 0) && (
                        <div className="mt-2.5">
                          <p className="text-[11px] font-bold tracking-wide text-rose-800 uppercase">
                            Missing / Unverified Mandatory Requirements:
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {failedMandatoryItems.length > 0
                              ? failedMandatoryItems.map((item) => (
                                  <span
                                    key={item.label}
                                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ${
                                      item.status === 'uncertain'
                                        ? 'bg-violet-50 text-violet-800 ring-violet-200'
                                        : 'bg-rose-50 text-rose-800 ring-rose-200'
                                    }`}
                                  >
                                    {item.label} (
                                    {item.status === 'uncertain' ? 'Unverified' : 'Missing'})
                                  </span>
                                ))
                              : fallbackFailed.map((label) => (
                                  <span
                                    key={label}
                                    className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800 ring-1 ring-rose-200"
                                  >
                                    {label}
                                  </span>
                                ))}
                          </div>
                        </div>
                      )}

                      <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                        <button
                          type="button"
                          disabled={isAlreadyApplied || applyingJobId === job.id}
                          onClick={() => handleApplyDirect(job)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:from-indigo-700 hover:to-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {applyingJobId === job.id ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Applying...
                            </>
                          ) : isAlreadyApplied ? (
                            'Application Submitted'
                          ) : (
                            'Apply Now'
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate('job-details', { selectedJob: job })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          View Details
                          <ArrowRight className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setExplanationJob(job)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 font-semibold text-amber-900 hover:bg-amber-100"
                        >
                          <Info className="h-3 w-3" />
                          View Match Explanation
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      </div>
        </>
      )}

      {/* INTERACTIVE MATCH EXPLANATION MODAL */}
      {explanationJob && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="match-explanation-title"
          onClick={() => setExplanationJob(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-elevated sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-bold text-indigo-700 ring-1 ring-indigo-200">
                    <Sparkles className="h-3.5 w-3.5" />
                    {explanationJob.matchScore}% Match Score
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${
                      explanationJob.matchExplanation.eligibilityStatus === 'Not Eligible'
                        ? 'bg-rose-50 text-rose-700 ring-rose-200'
                        : 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                    }`}
                  >
                    {explanationJob.matchExplanation.eligibilityStatus}
                  </span>
                </div>
                <h3
                  id="match-explanation-title"
                  className="mt-2 font-display text-xl font-extrabold text-slate-900"
                >
                  {explanationJob.title}
                </h3>
                <p className="text-xs font-semibold text-slate-600">
                  {explanationJob.organization} • {explanationJob.location}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setExplanationJob(null)}
                aria-label="Close match explanation"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {explanationJob.matchExplanation.eligibilityStatus === 'Not Eligible' && (
              <div
                role="note"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  You do not meet all the mandatory requirements for this position. However, you can still submit your application, and the employer may review your profile.
                </span>
              </div>
            )}

            {explanationJob.matchExplanation.aiSummary && (
              <p className="mt-4 text-[11px] font-semibold text-indigo-700">
                Gemini explanation; eligibility and score remain rule-based.
              </p>
            )}
            <p className="mt-4 text-sm leading-relaxed text-slate-700">
              {explanationJob.matchExplanation.aiSummary || explanationJob.matchExplanation.summary}
            </p>

            {/* Matched & Missing Criteria Breakdown */}
            <div className="mt-5 space-y-2.5">
              <h4 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                Qualification Breakdown &amp; Evidence
              </h4>
              {explanationJob.matchExplanation.criteriaBreakdown.map((item) => (
                <div
                  key={item.label}
                  className={`flex items-start gap-3 rounded-2xl border p-3.5 text-xs ${
                    item.status === 'matched'
                      ? 'border-emerald-200/80 bg-emerald-50/50'
                      : item.status === 'partial'
                        ? 'border-blue-200/80 bg-blue-50/50'
                        : item.status === 'uncertain'
                          ? 'border-violet-200/80 bg-violet-50/60'
                          : 'border-amber-200/80 bg-amber-50/60'
                  }`}
                >
                  {item.status === 'matched' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : item.status === 'partial' ? (
                    <Award className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  ) : item.status === 'uncertain' ? (
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-violet-600" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  )}
                  <div>
                    <p className="font-bold text-slate-900">
                      {item.label}
                      {item.mandatory && (
                        <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                          Mandatory
                        </span>
                      )}
                      {item.status === 'uncertain' && (
                        <span className="ml-2 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-700">
                          Uncertain / Unverified
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 leading-relaxed text-slate-600">
                      {item.evidence}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Human control notice */}
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 py-3 text-xs text-indigo-900">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <span>
                Match evidence comes from your recorded profile and vacancy
                criteria. Eligibility checks remain deterministic; human
                recruiters make all hiring decisions.
              </span>
            </div>

            <div className="mt-6 flex flex-col-reverse justify-end gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => setExplanationJob(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const job = explanationJob;
                  setExplanationJob(null);
                  onNavigate('job-details', { selectedJob: job });
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:from-indigo-700 hover:to-blue-700"
              >
                View Full Job Details
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </JobSeekerShell>
  );
};

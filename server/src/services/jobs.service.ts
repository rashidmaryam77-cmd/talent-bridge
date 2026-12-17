import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/appError.js';
import {
  normalizeEmploymentType,
  parseVacancyDescriptionMetadata,
  type JobEmploymentType,
  type JobExperienceLevel,
} from '../utils/vacancyMetadata.js';
import {
  buildMatchExplanationFromStoredMatch,
  computeAndPersistMatch,
  generateAiMatchExplanation,
  type ComputedVacancyMatch,
  type MatchExplanationDto,
} from './matching.service.js';
import { ensureJobSeekerProfileId } from './profile.service.js';

const SEEKER_VISIBLE_VACANCY_STATUSES = new Set([
  'PUBLISHED',
  'OPEN',
  'ACTIVE',
  'CLOSING_SOON',
]);

function isSeekerVisibleVacancy(status: string): boolean {
  return SEEKER_VISIBLE_VACANCY_STATUSES.has(status.trim().toUpperCase());
}

export interface RecommendedJobDto {
  id: string;
  vacancyId: number;
  title: string;
  organization: string;
  organizationCode: string;
  logoAccent: string;
  professionalField: string;
  location: string;
  jobType: string;
  employmentType: JobEmploymentType;
  workModel: string;
  experienceLevel: JobExperienceLevel;
  experienceRequirement: string;
  matchScore: number;
  salaryRange?: string;
  shortDescription: string;
  matchedSkills: string[];
  missingSkills: string[];
  postedDate: string;
  postedAgo: string;
  postedDaysAgo: number;
  matchExplanation: MatchExplanationDto;
}

export function parseVacancyIdParam(rawId: string): number {
  const trimmed = rawId.trim();
  const normalized = trimmed.replace(/^(vac-|job-)/i, '');
  const numeric = Number(normalized);
  if (!Number.isInteger(numeric) || numeric <= 0) {
    throw new AppError('Invalid vacancy identifier.', 400);
  }
  return numeric;
}

function formatPostedTiming(createdAt: Date): {
  postedDate: string;
  postedAgo: string;
  postedDaysAgo: number;
} {
  const now = Date.now();
  const diffMs = Math.max(0, now - createdAt.getTime());
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const postedAgo =
    days === 0 ? 'Today' : days === 1 ? '1 day ago' : `${days} days ago`;
  const postedDate = createdAt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return {
    postedDate,
    postedAgo,
    postedDaysAgo: days,
  };
}

async function loadProfileForMatching(userId: number) {
  const profileId = await ensureJobSeekerProfileId(userId);
  const profile = await prisma.job_seeker_profiles.findUnique({
    where: { profile_id: profileId },
    include: {
      education: true,
      experience: true,
      certifications: true,
      profile_skills: {
        include: { skills: { select: { skill_name: true } } },
      },
      profile_preferred_fields: {
        include: { professional_fields: { select: { field_name: true } } },
      },
    },
  });

  if (!profile) {
    throw new AppError('Job seeker profile not found.', 404);
  }
  return profile;
}

export async function listSavedJobIdsForSeeker(
  userId: number
): Promise<string[]> {
  const profileId = await ensureJobSeekerProfileId(userId);
  const rows = await prisma.saved_jobs.findMany({
    where: { profile_id: profileId },
    select: { vacancy_id: true },
    orderBy: { created_at: 'desc' },
  });
  return rows.map((row) => `vac-${row.vacancy_id}`);
}

export async function toggleSavedJobForSeeker(
  userId: number,
  rawVacancyId: string
): Promise<{ saved: boolean; savedJobIds: string[] }> {
  const vacancyId = parseVacancyIdParam(rawVacancyId);
  const profileId = await ensureJobSeekerProfileId(userId);

  const vacancy = await prisma.vacancies.findUnique({
    where: { vacancy_id: vacancyId },
    select: {
      vacancy_id: true,
      status: true,
      organizations: { select: { status: true } },
    },
  });
  if (!vacancy) {
    throw new AppError('Vacancy not found.', 404);
  }

  const existing = await prisma.saved_jobs.findUnique({
    where: {
      profile_id_vacancy_id: {
        profile_id: profileId,
        vacancy_id: vacancyId,
      },
    },
    select: { saved_job_id: true },
  });

  let saved = false;
  if (existing) {
    await prisma.saved_jobs.delete({
      where: { saved_job_id: existing.saved_job_id },
    });
    saved = false;
  } else {
    if (
      !isSeekerVisibleVacancy(vacancy.status) ||
      vacancy.organizations.status !== 'ACTIVE'
    ) {
      throw new AppError('Only published, open vacancies can be saved.', 404);
    }
    await prisma.saved_jobs.create({
      data: {
        profile_id: profileId,
        vacancy_id: vacancyId,
      },
    });
    saved = true;
  }

  const savedJobIds = await listSavedJobIdsForSeeker(userId);
  return { saved, savedJobIds };
}

export async function listJobsForSeeker(userId: number): Promise<{
  jobs: RecommendedJobDto[];
  ineligibleJobs: RecommendedJobDto[];
  savedJobIds: string[];
}> {
  const profile = await loadProfileForMatching(userId);
  const vacancies = await prisma.vacancies.findMany({
    where: {
      status: { in: ['PUBLISHED', 'OPEN', 'ACTIVE', 'CLOSING_SOON'] },
      organizations: { status: 'ACTIVE' },
    },
    include: {
      organizations: { select: { organization_name: true } },
      professional_fields: { select: { field_name: true } },
      vacancy_requirements: {
        include: { skills: { select: { skill_name: true } } },
      },
    },
    orderBy: { created_at: 'desc' },
  });

  const jobs: RecommendedJobDto[] = [];
  const ineligibleJobs: RecommendedJobDto[] = [];
  for (const vacancy of vacancies) {
    const meta = parseVacancyDescriptionMetadata(
      vacancy.description,
      vacancy.organizations.organization_name
    );
    const match = await prisma.$transaction((tx) =>
      computeAndPersistMatch(tx, profile, vacancy, userId)
    );
    if (!match) continue;
    const timing = formatPostedTiming(vacancy.created_at);

    const dto: RecommendedJobDto = {
      id: `vac-${vacancy.vacancy_id}`,
      vacancyId: vacancy.vacancy_id,
      title: vacancy.title,
      organization: vacancy.organizations.organization_name,
      organizationCode: meta.organizationCode,
      logoAccent: meta.logoAccent,
      professionalField: vacancy.professional_fields.field_name,
      location: vacancy.location || 'Location flexible',
      jobType: vacancy.job_type,
      employmentType: normalizeEmploymentType(vacancy.job_type),
      workModel: meta.workModel,
      experienceLevel: meta.experienceLevel,
      experienceRequirement: meta.experienceRequirement,
      matchScore: match.matchScore,
      salaryRange: meta.salaryRange,
      shortDescription: meta.shortDescription,
      matchedSkills: match.matchedSkills,
      missingSkills: match.missingSkills,
      postedDate: timing.postedDate,
      postedAgo: timing.postedAgo,
      postedDaysAgo: timing.postedDaysAgo,
      matchExplanation: match.matchExplanation,
    };

    if (match.isEligible) {
      jobs.push(dto);
    } else {
      ineligibleJobs.push(dto);
    }
  }

  jobs.sort((a, b) => b.matchScore - a.matchScore);
  for (const job of jobs.slice(0, 5)) {
    const aiSummary = await generateAiMatchExplanation(job.matchExplanation);
    if (aiSummary) {
      job.matchExplanation = { ...job.matchExplanation, aiSummary };
    }
  }
  const savedJobIds = await listSavedJobIdsForSeeker(userId);

  return { jobs, ineligibleJobs, savedJobIds };
}

async function loadStoredVacancyMatch(
  profileId: number,
  vacancyId: number
): Promise<ComputedVacancyMatch | null> {
  const stored = await prisma.matches.findUnique({
    where: { profile_id_vacancy_id: { profile_id: profileId, vacancy_id: vacancyId } },
    include: {
      match_evidence: {
        include: { vacancy_requirements: { include: { skills: true } } },
        orderBy: { evidence_id: 'asc' },
      },
    },
  });
  if (!stored || stored.match_score === null) return null;

  const eligibilityStatus = stored.eligibility_status;
  if (
    eligibilityStatus !== 'Strong Fit' &&
    eligibilityStatus !== 'Eligible' &&
    eligibilityStatus !== 'Partial Fit' &&
    eligibilityStatus !== 'Not Eligible'
  ) {
    return null;
  }

  const matchExplanation = {
    ...buildMatchExplanationFromStoredMatch(stored),
    summary: 'Saved match for a vacancy at an inactive organization.',
  };

  return {
    matchId: stored.match_id,
    isEligible: matchExplanation.isEligible,
    failedMandatoryRequirements: matchExplanation.failedMandatoryRequirements,
    matchScore: stored.match_score,
    matchedSkills: matchExplanation.criteriaBreakdown
      .filter((item) => item.status === 'matched')
      .map((item) => item.label),
    missingSkills: matchExplanation.criteriaBreakdown
      .filter((item) => item.status === 'missing')
      .map((item) => item.label),
    uncertainItems: matchExplanation.criteriaBreakdown
      .filter((item) => item.status === 'uncertain')
      .map((item) => item.label),
    matchExplanation,
  };
}

export async function getJobByIdForSeeker(
  userId: number,
  rawVacancyId: string
): Promise<RecommendedJobDto> {
  const vacancyId = parseVacancyIdParam(rawVacancyId);
  const profile = await loadProfileForMatching(userId);

  const vacancy = await prisma.vacancies.findUnique({
    where: { vacancy_id: vacancyId },
    include: {
      organizations: { select: { organization_name: true, status: true } },
      professional_fields: { select: { field_name: true } },
      vacancy_requirements: {
        include: { skills: { select: { skill_name: true } } },
      },
    },
  });

  if (!vacancy) {
    throw new AppError('Vacancy not found.', 404);
  }

  if (
    !isSeekerVisibleVacancy(vacancy.status) ||
    vacancy.organizations.status !== 'ACTIVE'
  ) {
    throw new AppError('Vacancy not found.', 404);
  }

  const meta = parseVacancyDescriptionMetadata(
    vacancy.description,
    vacancy.organizations.organization_name
  );
  const match = await prisma.$transaction((tx) =>
    computeAndPersistMatch(tx, profile, vacancy, userId)
  ) ?? await loadStoredVacancyMatch(profile.profile_id, vacancyId);
  if (!match) {
    throw new AppError('This vacancy is unavailable because its organization is inactive.', 409);
  }

  const timing = formatPostedTiming(vacancy.created_at);

  const result: RecommendedJobDto = {
    id: `vac-${vacancy.vacancy_id}`,
    vacancyId: vacancy.vacancy_id,
    title: vacancy.title,
    organization: vacancy.organizations.organization_name,
    organizationCode: meta.organizationCode,
    logoAccent: meta.logoAccent,
    professionalField: vacancy.professional_fields.field_name,
    location: vacancy.location || 'Location flexible',
    jobType: vacancy.job_type,
    employmentType: normalizeEmploymentType(vacancy.job_type),
    workModel: meta.workModel,
    experienceLevel: meta.experienceLevel,
    experienceRequirement: meta.experienceRequirement,
    matchScore: match.matchScore,
    salaryRange: meta.salaryRange,
    shortDescription: meta.shortDescription,
    matchedSkills: match.matchedSkills,
    missingSkills: match.missingSkills,
    postedDate: timing.postedDate,
    postedAgo: timing.postedAgo,
    postedDaysAgo: timing.postedDaysAgo,
    matchExplanation: match.matchExplanation,
  };
  const aiSummary = await generateAiMatchExplanation(result.matchExplanation);
  if (aiSummary) {
    result.matchExplanation = { ...result.matchExplanation, aiSummary };
  }
  return result;
}

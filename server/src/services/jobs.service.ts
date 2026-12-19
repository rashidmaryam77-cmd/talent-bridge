import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/appError.js';
import {
  parseProfileSummaryMetadata,
  serializeProfileSummaryMetadata,
} from '../utils/profileMetadata.js';
import {
  normalizeEmploymentType,
  parseVacancyDescriptionMetadata,
  type JobEmploymentType,
  type JobExperienceLevel,
} from '../utils/vacancyMetadata.js';
import { parseStoredCvPayload } from './cv.service.js';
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
      cv_documents: true,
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

export interface RecommendedCvSummaryDto {
  fileName: string;
  fileFormat: 'PDF' | 'DOCX';
  fileSizeBytes: number;
  uploadedAt: string;
  extractionStatus: 'EXTRACTED' | 'CONFIRMED' | 'FAILED';
  extractedSkills: string[];
  professionalTitle?: string;
  educationCount: number;
  experienceCount: number;
  certificationsCount: number;
}

export interface SeekerRecommendedJobsResult {
  hasUploadedCv: boolean;
  cvStatus: 'NONE' | 'EXTRACTED' | 'CONFIRMED' | 'EXTRACTION_FAILED';
  cvSummary: RecommendedCvSummaryDto | null;
  jobs: RecommendedJobDto[];
  savedJobIds: string[];
  message?: string;
}

export async function listRecommendedJobsForSeeker(
  userId: number
): Promise<SeekerRecommendedJobsResult> {
  const profile = await loadProfileForMatching(userId);
  const savedJobIds = await listSavedJobIdsForSeeker(userId);
  const cvDoc = profile.cv_documents;

  if (!cvDoc) {
    return {
      hasUploadedCv: false,
      cvStatus: 'NONE',
      cvSummary: null,
      jobs: [],
      savedJobIds,
    };
  }

  const normalizedStatus = cvDoc.extraction_status.trim().toUpperCase();
  const payload = parseStoredCvPayload(cvDoc.extracted_text);
  const uploadedAt = cvDoc.uploaded_at.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const fileFormat: 'PDF' | 'DOCX' =
    cvDoc.file_type.trim().toUpperCase() === 'DOCX' ? 'DOCX' : 'PDF';

  if (normalizedStatus === 'FAILED') {
    return {
      hasUploadedCv: true,
      cvStatus: 'EXTRACTION_FAILED',
      cvSummary: {
        fileName: cvDoc.file_name,
        fileFormat,
        fileSizeBytes: payload.summary?.fileSizeBytes ?? 0,
        uploadedAt,
        extractionStatus: 'FAILED',
        extractedSkills: [],
        educationCount: 0,
        experienceCount: 0,
        certificationsCount: 0,
      },
      jobs: [],
      savedJobIds,
      message:
        'We could not extract readable information from your uploaded CV. Please upload a clear PDF or DOCX CV to generate recommendations.',
    };
  }

  const useExtractedOverlay =
    normalizedStatus === 'EXTRACTED' && Boolean(payload.extractedData);
  const extractedData = payload.extractedData;

  const baseMeta = parseProfileSummaryMetadata(
    profile.professional_summary,
    profile.profile_preferred_fields[0]?.professional_fields.field_name,
    profile.location,
    profile.preferred_job_type
  );

  const effectiveProfile = useExtractedOverlay && extractedData
    ? {
        ...profile,
        location: extractedData.personal.location || profile.location,
        professional_summary: serializeProfileSummaryMetadata({
          ...baseMeta,
          currentJobTitle:
            extractedData.personal.professionalTitle || baseMeta.currentJobTitle,
          yearsOfExperience:
            extractedData.personal.yearsOfExperience || baseMeta.yearsOfExperience,
          headline:
            extractedData.personal.professionalTitle || baseMeta.headline,
        }),
        education: extractedData.education.map((edu) => ({
          qualification: edu.degree || null,
          institution: edu.institution || '',
          field_of_study: edu.fieldOfStudy || null,
        })),
        experience: extractedData.experience.map((exp) => ({
          job_title: exp.jobTitle || '',
          company_name: exp.organization || null,
          description: exp.responsibilities || null,
        })),
        certifications: extractedData.certifications.map((cert) => ({
          certification_name: cert.name || '',
          issuing_organization: cert.issuingOrganization || null,
        })),
        profile_skills: extractedData.skills
          .map((s) => s.name.trim())
          .filter(Boolean)
          .map((skill_name) => ({ skills: { skill_name } })),
        cv_raw_text: payload.rawExtractedText ?? '',
      }
    : {
        ...profile,
        cv_raw_text: payload.rawExtractedText ?? '',
      };

  const effectiveMeta = parseProfileSummaryMetadata(
    effectiveProfile.professional_summary,
    effectiveProfile.profile_preferred_fields[0]?.professional_fields.field_name,
    effectiveProfile.location,
    effectiveProfile.preferred_job_type
  );
  const effectiveSkills = effectiveProfile.profile_skills.map(
    (ps) => ps.skills.skill_name
  );

  const cvSummary: RecommendedCvSummaryDto = {
    fileName: payload.summary?.fileName || cvDoc.file_name,
    fileFormat: payload.summary?.fileFormat || fileFormat,
    fileSizeBytes: payload.summary?.fileSizeBytes ?? 0,
    uploadedAt: payload.summary?.confirmedAt || uploadedAt,
    extractionStatus: normalizedStatus === 'CONFIRMED' ? 'CONFIRMED' : 'EXTRACTED',
    extractedSkills: effectiveSkills.slice(0, 12),
    professionalTitle: effectiveMeta.currentJobTitle || undefined,
    educationCount: effectiveProfile.education.length,
    experienceCount: effectiveProfile.experience.length,
    certificationsCount: effectiveProfile.certifications.length,
  };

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

  const rankedMatches: Array<{
    dto: RecommendedJobDto;
    keywordHits: number;
  }> = [];

  for (const vacancy of vacancies) {
    const meta = parseVacancyDescriptionMetadata(
      vacancy.description,
      vacancy.organizations.organization_name
    );
    const match = await prisma.$transaction((tx) =>
      computeAndPersistMatch(
        tx,
        effectiveProfile,
        {
          ...vacancy,
          shortDescription: meta.shortDescription,
          department: meta.department,
          responsibilities: meta.responsibilities,
        },
        userId
      )
    );
    if (!match) continue;

    // SRS FR-21: Never present ineligible vacancies as recommended matches.
    // Also require genuine CV-based relevance so unrelated jobs are excluded.
    if (!match.isEligible || !match.cvRelevance?.hasSubstantiveMatch) {
      continue;
    }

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

    rankedMatches.push({
      dto,
      keywordHits: match.cvRelevance.matchedKeywords.length,
    });
  }

  rankedMatches.sort((a, b) => {
    if (b.dto.matchScore !== a.dto.matchScore) {
      return b.dto.matchScore - a.dto.matchScore;
    }
    if (b.dto.matchedSkills.length !== a.dto.matchedSkills.length) {
      return b.dto.matchedSkills.length - a.dto.matchedSkills.length;
    }
    if (b.keywordHits !== a.keywordHits) {
      return b.keywordHits - a.keywordHits;
    }
    return a.dto.postedDaysAgo - b.dto.postedDaysAgo;
  });

  const jobs = rankedMatches.map((entry) => entry.dto);
  for (const job of jobs.slice(0, 5)) {
    const aiSummary = await generateAiMatchExplanation(job.matchExplanation);
    if (aiSummary) {
      job.matchExplanation = { ...job.matchExplanation, aiSummary };
    }
  }

  return {
    hasUploadedCv: true,
    cvStatus: normalizedStatus === 'CONFIRMED' ? 'CONFIRMED' : 'EXTRACTED',
    cvSummary,
    jobs,
    savedJobIds,
  };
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

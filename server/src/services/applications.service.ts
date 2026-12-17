import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/appError.js';
import { parseVacancyIdParam } from './jobs.service.js';
import {
  buildMatchExplanationFromStoredMatch,
  computeAndPersistMatch,
  type MatchExplanationDto,
  type StoredMatchForExplanation,
} from './matching.service.js';
import { recordApplicationAuditEvent } from './audit.service.js';
import { ensureJobSeekerProfileId } from './profile.service.js';

export type ApplicationStatusDto =
  | 'Submitted'
  | 'Under Review'
  | 'Shortlisted'
  | 'Interview Scheduled'
  | 'Offer Extended'
  | 'Hired'
  | 'Rejected'
  | 'Withdrawn';

export interface ApplicationInterviewDto {
  interviewId: number;
  roundNumber: number;
  scheduledAt: string | null;
  meetingLink: string | null;
  status: string;
  notes: string | null;
}

export interface SeekerApplicationDto {
  id: string;
  applicationId: number;
  jobId: string;
  vacancyTitle: string;
  organization: string;
  location: string;
  candidateName: string;
  candidateEmail: string;
  appliedDate: string;
  matchScore: number;
  eligibilityStatus?: MatchExplanationDto['eligibilityStatus'];
  isEligible?: boolean;
  failedMandatoryRequirements?: string[];
  matchExplanation?: MatchExplanationDto;
  status: ApplicationStatusDto;
  interviews?: ApplicationInterviewDto[];
}

export const APPLICATION_DETAILS_INCLUDE = {
  job_seeker_profiles: {
    select: {
      full_name: true,
      users: { select: { email: true } },
    },
  },
  vacancies: {
    select: {
      title: true,
      location: true,
      organizations: { select: { organization_name: true } },
    },
  },
  matches: {
    select: {
      eligibility_status: true,
      match_score: true,
      match_evidence: {
        include: {
          vacancy_requirements: {
            include: { skills: { select: { skill_name: true } } },
          },
        },
        orderBy: { evidence_id: 'asc' as const },
      },
    },
  },
  interviews: {
    orderBy: { round_number: 'asc' as const },
  },
} satisfies Prisma.applicationsInclude;

export function parseApplicationIdParam(rawId: string): number {
  const normalized = rawId.trim().replace(/^app-/i, '');
  const numeric = Number(normalized);
  if (!Number.isInteger(numeric) || numeric <= 0) {
    throw new AppError('Invalid application identifier.', 400);
  }
  return numeric;
}

export function normalizeApplicationStatus(raw: string): ApplicationStatusDto {
  switch (raw) {
    case 'Under Review':
    case 'Shortlisted':
    case 'Interview Scheduled':
    case 'Offer Extended':
    case 'Hired':
    case 'Rejected':
    case 'Withdrawn':
    case 'Submitted':
      return raw;
    default:
      return 'Submitted';
  }
}

function formatAppliedDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function mapApplicationRecord(
  row: {
    application_id: number;
    vacancy_id: number;
    current_status: string;
    applied_at: Date;
    job_seeker_profiles: {
      full_name: string;
      users: { email: string };
    };
    vacancies: {
      title: string;
      location: string | null;
      organizations: { organization_name: string };
    };
    matches: StoredMatchForExplanation | null;
    interviews?: Array<{
      interview_id: number;
      round_number: number;
      scheduled_at: Date | null;
      meeting_link: string | null;
      status: string;
      notes: string | null;
    }>;
  },
  overrideExplanation?: MatchExplanationDto
): SeekerApplicationDto {
  const matchExplanation =
    overrideExplanation ??
    (row.matches
      ? buildMatchExplanationFromStoredMatch(row.matches, {
          vacancyTitle: row.vacancies.title,
          organizationName: row.vacancies.organizations.organization_name,
        })
      : undefined);

  return {
    id: `app-${row.application_id}`,
    applicationId: row.application_id,
    jobId: `vac-${row.vacancy_id}`,
    vacancyTitle: row.vacancies.title,
    organization: row.vacancies.organizations.organization_name,
    location: row.vacancies.location || 'Location flexible',
    candidateName: row.job_seeker_profiles.full_name,
    candidateEmail: row.job_seeker_profiles.users.email,
    appliedDate: formatAppliedDate(row.applied_at),
    matchScore: Math.round(row.matches?.match_score ?? 0),
    eligibilityStatus: matchExplanation?.eligibilityStatus,
    isEligible: matchExplanation?.isEligible,
    failedMandatoryRequirements: matchExplanation?.failedMandatoryRequirements,
    matchExplanation,
    status: normalizeApplicationStatus(row.current_status),
    interviews: (row.interviews ?? []).map((iv) => ({
      interviewId: iv.interview_id,
      roundNumber: iv.round_number,
      scheduledAt: iv.scheduled_at ? iv.scheduled_at.toISOString() : null,
      meetingLink: iv.meeting_link,
      status: iv.status,
      notes: iv.notes,
    })),
  };
}

export async function listSeekerApplications(
  userId: number
): Promise<SeekerApplicationDto[]> {
  const profileId = await ensureJobSeekerProfileId(userId);

  const rows = await prisma.applications.findMany({
    where: { profile_id: profileId },
    include: APPLICATION_DETAILS_INCLUDE,
    orderBy: { applied_at: 'desc' },
  });

  return rows.map((row) => mapApplicationRecord(row));
}

export async function submitSeekerApplication(
  userId: number,
  rawVacancyId: string
): Promise<{
  application: SeekerApplicationDto;
  alreadyApplied: boolean;
}> {
  const vacancyId = parseVacancyIdParam(rawVacancyId);
  const profileId = await ensureJobSeekerProfileId(userId);

  const profile = await prisma.job_seeker_profiles.findUnique({
    where: { profile_id: profileId },
    include: {
      users: { select: { name: true, email: true } },
      education: true,
      experience: true,
      certifications: true,
      profile_skills: { include: { skills: { select: { skill_name: true } } } },
      profile_preferred_fields: {
        include: { professional_fields: { select: { field_name: true } } },
      },
    },
  });

  if (!profile) {
    throw new AppError('Job seeker profile not found.', 404);
  }

  const vacancy = await prisma.vacancies.findUnique({
    where: { vacancy_id: vacancyId },
    include: {
      organizations: {
        select: { organization_name: true, owner_user_id: true, status: true },
      },
      professional_fields: { select: { field_name: true } },
      vacancy_requirements: {
        include: { skills: { select: { skill_name: true } } },
      },
    },
  });

  if (!vacancy) {
    throw new AppError('Vacancy not found.', 404);
  }

  if (vacancy.organizations.status !== 'ACTIVE') {
    throw new AppError('This organization is inactive and is not accepting applications.', 409);
  }

  if (!['PUBLISHED', 'OPEN', 'ACTIVE', 'CLOSING_SOON'].includes(vacancy.status.toUpperCase())) {
    throw new AppError('This vacancy is no longer accepting applications.', 400);
  }

  const existing = await prisma.applications.findUnique({
    where: {
      profile_id_vacancy_id: {
        profile_id: profileId,
        vacancy_id: vacancyId,
      },
    },
    include: APPLICATION_DETAILS_INCLUDE,
  });

  if (existing && existing.current_status !== 'Withdrawn') {
    return {
      application: mapApplicationRecord(existing),
      alreadyApplied: true,
    };
  }

  const submitted = await prisma.$transaction(async (tx) => {
    const previous = await tx.applications.findUnique({
      where: { profile_id_vacancy_id: { profile_id: profileId, vacancy_id: vacancyId } },
      select: { application_id: true, current_status: true },
    });
    if (previous && previous.current_status !== 'Withdrawn') {
      return { applicationId: previous.application_id, alreadyApplied: true, matchExplanation: undefined };
    }

    // Deterministic matching computes eligibility and score; ineligibility never blocks submission.
    const computedMatch = await computeAndPersistMatch(tx, profile, vacancy, userId);
    if (!computedMatch) {
      throw new AppError('This organization is inactive and is not accepting applications.', 409);
    }

    let applicationId: number;

    if (previous) {
      const updated = await tx.applications.update({
        where: { application_id: previous.application_id },
        data: {
          match_id: computedMatch.matchId,
          current_status: 'Submitted',
          applied_at: new Date(),
          updated_at: new Date(),
        },
      });
      applicationId = updated.application_id;

      await tx.application_status_history.create({
        data: {
          application_id: applicationId,
          old_status: 'Withdrawn',
          new_status: 'Submitted',
          changed_by_user_id: userId,
        },
      });
    } else {
      const created = await tx.applications.create({
        data: {
          profile_id: profileId,
          vacancy_id: vacancyId,
          match_id: computedMatch.matchId,
          current_status: 'Submitted',
        },
      });
      applicationId = created.application_id;

      await tx.application_status_history.create({
        data: {
          application_id: applicationId,
          old_status: null,
          new_status: 'Submitted',
          changed_by_user_id: userId,
        },
      });
    }

    await tx.notifications.create({
      data: {
        user_id: vacancy.organizations.owner_user_id,
        event_type: 'APPLICATION_SUBMITTED',
        message: `${profile.full_name} applied for ${vacancy.title} (${computedMatch.matchScore}% match, ${computedMatch.isEligible ? 'Eligible' : 'Not Eligible'}).`,
        delivery_status: 'SENT',
        sent_at: new Date(),
      },
    });

    await recordApplicationAuditEvent(
      tx, userId, applicationId, 'APPLICATION_SUBMITTED', previous?.current_status ?? null, 'Submitted'
    );

    return {
      applicationId,
      alreadyApplied: false,
      matchExplanation: computedMatch.matchExplanation,
    };
  });

  const hydrated = await prisma.applications.findUnique({
    where: { application_id: submitted.applicationId },
    include: APPLICATION_DETAILS_INCLUDE,
  });

  if (!hydrated) {
    throw new AppError('Failed to load created application.', 500);
  }

  return {
    application: mapApplicationRecord(hydrated, submitted.matchExplanation),
    alreadyApplied: submitted.alreadyApplied,
  };
}

export async function withdrawSeekerApplication(
  userId: number,
  rawApplicationId: string
): Promise<SeekerApplicationDto> {
  const applicationId = parseApplicationIdParam(rawApplicationId);
  const profileId = await ensureJobSeekerProfileId(userId);

  const existing = await prisma.applications.findFirst({
    where: {
      application_id: applicationId,
      profile_id: profileId,
    },
  });

  if (!existing) {
    throw new AppError('Application not found.', 404);
  }

  await prisma.$transaction(async (tx) => {
    const previous = await tx.applications.findUniqueOrThrow({
      where: { application_id: applicationId },
      select: { current_status: true },
    });
    if (previous.current_status === 'Withdrawn') {
      throw new AppError('This application has already been withdrawn.', 400);
    }
    if (previous.current_status === 'Hired') {
      throw new AppError('A hired application cannot be withdrawn.', 409);
    }
    await tx.applications.update({
      where: { application_id: applicationId },
      data: {
        current_status: 'Withdrawn',
        updated_at: new Date(),
      },
    });

    await tx.application_status_history.create({
      data: {
        application_id: applicationId,
        old_status: previous.current_status,
        new_status: 'Withdrawn',
        changed_by_user_id: userId,
      },
    });

    await recordApplicationAuditEvent(
      tx, userId, applicationId, 'APPLICATION_WITHDRAWN', previous.current_status, 'Withdrawn'
    );
  });

  const hydrated = await prisma.applications.findUnique({
    where: { application_id: applicationId },
    include: APPLICATION_DETAILS_INCLUDE,
  });

  if (!hydrated) {
    throw new AppError('Failed to reload application.', 500);
  }

  return mapApplicationRecord(hydrated);
}

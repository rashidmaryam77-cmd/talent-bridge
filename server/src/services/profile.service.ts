import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/appError.js';
import {
  parseProfileSummaryMetadata,
  serializeProfileSummaryMetadata,
} from '../utils/profileMetadata.js';
import type { UpdateProfileInput } from '../validators/profile.validator.js';
import { resolveProfessionalField } from './professionalFields.service.js';

export interface EducationItemDto {
  id: string;
  degree: string;
  institution: string;
  fieldOfStudy: string;
  graduationYear: string;
}

export interface WorkExperienceItemDto {
  id: string;
  jobTitle: string;
  organization: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  responsibilities: string;
}

export interface CertificationItemDto {
  id: string;
  name: string;
  issuingOrganization: string;
  issueDate: string;
}

export interface JobSeekerProfileDto {
  isDiscoverable: boolean;
  personal: {
    fullName: string;
    email: string;
    phone: string;
    location: string;
    headline: string;
    avatarDataUrl: string | null;
  };
  professional: {
    currentJobTitle: string;
    professionalField: string;
    yearsOfExperience: string;
    employmentStatus: string;
    preferredJobType: string;
  };
  education: EducationItemDto[];
  experience: WorkExperienceItemDto[];
  skills: string[];
  certifications: CertificationItemDto[];
  preferences: {
    preferredLocation: string;
    preferredField: string;
    preferredEmploymentType: string;
    expectedSalary: string;
  };
}

function parseGraduationYear(
  description: string | null,
  endDate: Date | null
): string {
  const trimmed = description?.trim() ?? '';
  if (/^(19|20)\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const yearMatch = trimmed.match(/graduationYear:(\d{4})/);
  if (yearMatch) {
    return yearMatch[1];
  }
  if (endDate) {
    return String(endDate.getUTCFullYear());
  }
  return trimmed;
}

function toEndDateFromYear(yearStr: string): Date | null {
  const trimmed = yearStr.trim();
  if (!/^(19|20)\d{2}$/.test(trimmed)) return null;
  return new Date(Date.UTC(Number(trimmed), 0, 1));
}

function mapDbRecordToProfileDto(record: {
  isDiscoverable: boolean;
  full_name: string;
  location: string | null;
  professional_summary: string | null;
  preferred_job_type: string | null;
  users: { name: string; email: string };
  education: Array<{
    education_id: number;
    institution: string;
    qualification: string | null;
    field_of_study: string | null;
    end_date: Date | null;
    description: string | null;
  }>;
  experience: Array<{
    experience_id: number;
    job_title: string;
    company_name: string | null;
    description: string | null;
    start_date: string | null;
    end_date: string | null;
    is_current: number;
  }>;
  certifications: Array<{
    certification_id: number;
    certification_name: string;
    issuing_organization: string | null;
    issue_date: string | null;
  }>;
  profile_skills: Array<{
    skills: { skill_name: string };
  }>;
  profile_preferred_fields: Array<{
    professional_fields: { field_name: string };
  }>;
}): JobSeekerProfileDto {
  const firstField =
    record.profile_preferred_fields[0]?.professional_fields.field_name ?? '';
  const meta = parseProfileSummaryMetadata(
    record.professional_summary,
    firstField,
    record.location,
    record.preferred_job_type
  );

  return {
    isDiscoverable: record.isDiscoverable,
    personal: {
      fullName: record.full_name || record.users.name,
      email: record.users.email,
      phone: meta.phone,
      location: record.location ?? '',
      headline: meta.headline,
      avatarDataUrl: meta.avatarDataUrl,
    },
    professional: {
      currentJobTitle: meta.currentJobTitle,
      professionalField: meta.professionalField || firstField,
      yearsOfExperience: meta.yearsOfExperience,
      employmentStatus: meta.employmentStatus || 'Actively Seeking',
      preferredJobType:
        record.preferred_job_type || meta.preferredEmploymentType || 'Full-time',
    },
    education: record.education.map((edu) => ({
      id: `edu-${edu.education_id}`,
      degree: edu.qualification ?? '',
      institution: edu.institution,
      fieldOfStudy: edu.field_of_study ?? '',
      graduationYear: parseGraduationYear(edu.description, edu.end_date),
    })),
    experience: record.experience.map((exp) => ({
      id: `exp-${exp.experience_id}`,
      jobTitle: exp.job_title,
      organization: exp.company_name ?? '',
      startDate: exp.start_date ?? '',
      endDate: exp.is_current === 1 ? '' : (exp.end_date ?? ''),
      isCurrent: exp.is_current === 1,
      responsibilities: exp.description ?? '',
    })),
    skills: record.profile_skills.map((ps) => ps.skills.skill_name),
    certifications: record.certifications.map((cert) => ({
      id: `cert-${cert.certification_id}`,
      name: cert.certification_name,
      issuingOrganization: cert.issuing_organization ?? '',
      issueDate: cert.issue_date ?? '',
    })),
    preferences: {
      preferredLocation: meta.preferredLocation || record.location || '',
      preferredField: meta.preferredField || meta.professionalField || firstField,
      preferredEmploymentType:
        meta.preferredEmploymentType || record.preferred_job_type || 'Full-time',
      expectedSalary: meta.expectedSalary,
    },
  };
}

export async function ensureJobSeekerProfileId(
  userId: number,
  tx: Prisma.TransactionClient | typeof prisma = prisma
): Promise<number> {
  const existing = await tx.job_seeker_profiles.findUnique({
    where: { user_id: userId },
    select: { profile_id: true },
  });
  if (existing) {
    return existing.profile_id;
  }

  const user = await tx.users.findUnique({
    where: { user_id: userId },
    select: { name: true },
  });
  if (!user) {
    throw new AppError('User account not found.', 404);
  }

  const created = await tx.job_seeker_profiles.create({
    data: {
      user_id: userId,
      full_name: user.name,
      preferred_job_type: 'Full-time',
    },
    select: { profile_id: true },
  });
  return created.profile_id;
}

export async function getJobSeekerProfile(userId: number): Promise<{
  profile: JobSeekerProfileDto;
  updatedAt: string;
}> {
  await ensureJobSeekerProfileId(userId);

  const record = await prisma.job_seeker_profiles.findUnique({
    where: { user_id: userId },
    include: {
      users: { select: { name: true, email: true } },
      education: { orderBy: { education_id: 'asc' } },
      experience: { orderBy: { experience_id: 'asc' } },
      certifications: { orderBy: { certification_id: 'asc' } },
      profile_skills: {
        orderBy: { profile_skill_id: 'asc' },
        include: { skills: { select: { skill_name: true } } },
      },
      profile_preferred_fields: {
        orderBy: { preference_id: 'asc' },
        include: { professional_fields: { select: { field_name: true } } },
      },
    },
  });

  if (!record) {
    throw new AppError('Job seeker profile could not be loaded.', 404);
  }

  return {
    profile: mapDbRecordToProfileDto(record),
    updatedAt: record.updated_at.toISOString(),
  };
}

export async function updateJobSeekerProfile(
  userId: number,
  input: UpdateProfileInput,
  skillSource = 'MANUAL'
): Promise<{
  profile: JobSeekerProfileDto;
  updatedAt: string;
}> {
  await prisma.$transaction((tx) => saveJobSeekerProfile(tx, userId, input, skillSource));
  return getJobSeekerProfile(userId);
}

export async function saveJobSeekerProfile(
  tx: Prisma.TransactionClient,
  userId: number,
  input: UpdateProfileInput,
  skillSource: string
): Promise<number> {
  const normalizedEmail = input.personal.email.trim().toLowerCase();

  const conflictingUser = await tx.users.findFirst({
    where: {
      email: normalizedEmail,
      NOT: { user_id: userId },
    },
    select: { user_id: true },
  });

  if (conflictingUser) {
    throw new AppError(
      'Another account is already using this email address.',
      409
    );
  }

  const profileId = await ensureJobSeekerProfileId(userId, tx);
  const existingProfileRow = await tx.job_seeker_profiles.findUnique({
    where: { profile_id: profileId },
    select: { professional_summary: true },
  });
  const existingMeta = parseProfileSummaryMetadata(
    existingProfileRow?.professional_summary
  );

  await tx.users.update({
    where: { user_id: userId },
    data: {
      name: input.personal.fullName.trim(),
      email: normalizedEmail,
      updated_at: new Date(),
    },
  });

  const serializedSummary = serializeProfileSummaryMetadata({
    headline: input.personal.headline.trim(),
    phone: input.personal.phone.trim(),
    avatarDataUrl: input.personal.avatarDataUrl ?? null,
    currentJobTitle: input.professional.currentJobTitle.trim(),
    professionalField: input.professional.professionalField.trim(),
    yearsOfExperience: input.professional.yearsOfExperience.trim(),
    employmentStatus: input.professional.employmentStatus.trim(),
    preferredLocation: input.preferences.preferredLocation.trim(),
    preferredField: input.preferences.preferredField.trim(),
    preferredEmploymentType: input.preferences.preferredEmploymentType.trim(),
    expectedSalary: input.preferences.expectedSalary.trim(),
    notificationPreferences: existingMeta.notificationPreferences,
  });

  await tx.job_seeker_profiles.update({
    where: { profile_id: profileId },
    data: {
      full_name: input.personal.fullName.trim(),
      location: input.personal.location.trim() || null,
      professional_summary: serializedSummary,
      preferred_job_type:
        input.professional.preferredJobType.trim() ||
        input.preferences.preferredEmploymentType.trim() ||
        'Full-time',
      ...(input.isDiscoverable === undefined
        ? {}
        : { isDiscoverable: input.isDiscoverable }),
      updated_at: new Date(),
    },
  });

  // Replace education rows
  await tx.education.deleteMany({ where: { profile_id: profileId } });
  if (input.education.length > 0) {
    await tx.education.createMany({
      data: input.education.map((edu) => ({
        profile_id: profileId,
        institution: edu.institution.trim(),
        qualification: edu.degree.trim(),
        field_of_study: edu.fieldOfStudy.trim() || null,
        end_date: toEndDateFromYear(edu.graduationYear),
        description: edu.graduationYear.trim() || null,
      })),
    });
  }

  // Replace experience rows
  await tx.experience.deleteMany({ where: { profile_id: profileId } });
  if (input.experience.length > 0) {
    await tx.experience.createMany({
      data: input.experience.map((exp) => ({
        profile_id: profileId,
        job_title: exp.jobTitle.trim(),
        company_name: exp.organization.trim() || null,
        start_date: exp.startDate.trim() || null,
        end_date: exp.isCurrent ? null : exp.endDate.trim() || null,
        is_current: exp.isCurrent ? 1 : 0,
        description: exp.responsibilities.trim() || null,
      })),
    });
  }

  // Replace certification rows
  await tx.certifications.deleteMany({ where: { profile_id: profileId } });
  if (input.certifications.length > 0) {
    await tx.certifications.createMany({
      data: input.certifications.map((cert) => ({
        profile_id: profileId,
        certification_name: cert.name.trim(),
        issuing_organization: cert.issuingOrganization.trim() || null,
        issue_date: cert.issueDate.trim() || null,
      })),
    });
  }

  // Sync normalized skills
  await tx.profile_skills.deleteMany({ where: { profile_id: profileId } });
  const seenSkills = new Set<string>();
  for (const rawSkill of input.skills) {
    const cleaned = rawSkill.trim();
    const lower = cleaned.toLowerCase();
    if (!cleaned || seenSkills.has(lower)) continue;
    seenSkills.add(lower);

    const skillRow = await tx.skills.upsert({
      where: { skill_name: cleaned },
      update: {},
      create: { skill_name: cleaned },
    });

    await tx.profile_skills.create({
      data: {
        profile_id: profileId,
        skill_id: skillRow.skill_id,
        source: skillSource,
      },
    });
  }

  // Sync preferred professional fields
  const currentPreferences = await tx.profile_preferred_fields.findMany({
    where: { profile_id: profileId },
    select: { field_id: true },
  });
  const existingFieldIds = new Set(currentPreferences.map(({ field_id }) => field_id));
  const fieldCandidates = new Set([
    input.professional.professionalField.trim(),
    input.preferences.preferredField.trim(),
  ].filter(Boolean));
  const selectedFieldIds: number[] = [];
  for (const fieldName of fieldCandidates) {
    selectedFieldIds.push(await resolveProfessionalField(tx, fieldName, existingFieldIds));
  }
  await tx.profile_preferred_fields.deleteMany({
    where: { profile_id: profileId, field_id: { notIn: selectedFieldIds } },
  });
  for (const fieldId of selectedFieldIds) {
    if (existingFieldIds.has(fieldId)) continue;
    await tx.profile_preferred_fields.create({
      data: {
        profile_id: profileId,
        field_id: fieldId,
      },
    });
  }

  await tx.audit_events.create({
    data: {
      actor_type: 'USER',
      actor_user_id: userId,
      action: 'JOB_SEEKER_PROFILE_UPDATED',
      target_type: 'job_seeker_profile',
      target_id: profileId,
    },
  });
  return profileId;
}

export async function updateJobSeekerDiscoverability(
  userId: number,
  isDiscoverable: boolean
): Promise<boolean> {
  const profileId = await ensureJobSeekerProfileId(userId);
  await prisma.$transaction(async (tx) => {
    await tx.job_seeker_profiles.update({
      where: { profile_id: profileId },
      data: { isDiscoverable, updated_at: new Date() },
    });
    await tx.audit_events.create({
      data: {
        actor_type: 'USER',
        actor_user_id: userId,
        action: isDiscoverable
          ? 'JOB_SEEKER_DISCOVERABILITY_ENABLED'
          : 'JOB_SEEKER_DISCOVERABILITY_DISABLED',
        target_type: 'job_seeker_profile',
        target_id: profileId,
      },
    });
  });
  return isDiscoverable;
}

export async function clearJobSeekerProfileData(userId: number): Promise<{
  profile: JobSeekerProfileDto;
  updatedAt: string;
}> {
  await prisma.$transaction(async (tx) => {
    const profileId = await ensureJobSeekerProfileId(userId, tx);
    const user = await tx.users.findUniqueOrThrow({
      where: { user_id: userId },
      select: { name: true },
    });

    await tx.education.deleteMany({ where: { profile_id: profileId } });
    await tx.experience.deleteMany({ where: { profile_id: profileId } });
    await tx.certifications.deleteMany({ where: { profile_id: profileId } });
    await tx.profile_skills.deleteMany({ where: { profile_id: profileId } });
    await tx.profile_preferred_fields.deleteMany({ where: { profile_id: profileId } });

    await tx.job_seeker_profiles.update({
      where: { profile_id: profileId },
      data: {
        full_name: user.name,
        location: null,
        professional_summary: null,
        preferred_job_type: 'Full-time',
        isDiscoverable: false,
        updated_at: new Date(),
      },
    });

    await tx.audit_events.create({
      data: {
        actor_type: 'USER',
        actor_user_id: userId,
        action: 'JOB_SEEKER_PROFILE_CLEARED',
        target_type: 'job_seeker_profile',
        target_id: profileId,
      },
    });
  });

  return getJobSeekerProfile(userId);
}

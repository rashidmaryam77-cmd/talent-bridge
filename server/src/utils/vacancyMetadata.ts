export type JobEmploymentType =
  | 'Full-time'
  | 'Part-time'
  | 'Contract'
  | 'Internship';

export type JobExperienceLevel =
  | 'Entry Level (0–1 yrs)'
  | 'Mid Level (2–4 yrs)'
  | 'Senior Level (5+ yrs)';

export interface StoredVacancyMetadata {
  shortDescription: string;
  salaryRange?: string;
  workModel: string;
  experienceLevel: JobExperienceLevel;
  experienceRequirement: string;
  organizationCode: string;
  logoAccent: string;
  department?: string;
  openings?: number;
  applicationDeadline?: string;
  responsibilities?: string[];
}

export function normalizeEmploymentType(raw: string | null | undefined): JobEmploymentType {
  const lower = (raw || '').toLowerCase();
  if (lower.includes('part')) return 'Part-time';
  if (lower.includes('contract')) return 'Contract';
  if (lower.includes('intern')) return 'Internship';
  return 'Full-time';
}

export function deriveOrganizationCode(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0 && !['of', 'and', 'the', '&'].includes(w.toLowerCase()));
  if (words.length === 0) return 'ORG';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words
    .slice(0, 3)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

export function parseVacancyDescriptionMetadata(
  rawDescription: string,
  organizationName: string
): StoredVacancyMetadata {
  const trimmed = rawDescription.trim();

  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as Partial<StoredVacancyMetadata>;
      return {
        shortDescription:
          typeof parsed.shortDescription === 'string'
            ? parsed.shortDescription
            : trimmed,
        salaryRange:
          typeof parsed.salaryRange === 'string' && parsed.salaryRange
            ? parsed.salaryRange
            : undefined,
        workModel:
          typeof parsed.workModel === 'string' && parsed.workModel
            ? parsed.workModel
            : 'On-site',
        experienceLevel:
          parsed.experienceLevel === 'Entry Level (0–1 yrs)' ||
          parsed.experienceLevel === 'Mid Level (2–4 yrs)' ||
          parsed.experienceLevel === 'Senior Level (5+ yrs)'
            ? parsed.experienceLevel
            : 'Mid Level (2–4 yrs)',
        experienceRequirement:
          typeof parsed.experienceRequirement === 'string' &&
          parsed.experienceRequirement
            ? parsed.experienceRequirement
            : '2+ years relevant experience',
        organizationCode:
          typeof parsed.organizationCode === 'string' && parsed.organizationCode
            ? parsed.organizationCode
            : deriveOrganizationCode(organizationName),
        logoAccent:
          typeof parsed.logoAccent === 'string' && parsed.logoAccent
            ? parsed.logoAccent
            : 'from-indigo-600 to-blue-600',
        department:
          typeof parsed.department === 'string' ? parsed.department : undefined,
        openings:
          typeof parsed.openings === 'number' && parsed.openings > 0
            ? parsed.openings
            : undefined,
        applicationDeadline:
          typeof parsed.applicationDeadline === 'string'
            ? parsed.applicationDeadline
            : undefined,
        responsibilities: Array.isArray(parsed.responsibilities)
          ? parsed.responsibilities.filter(
              (item): item is string => typeof item === 'string'
            )
          : undefined,
      };
    } catch {
      // Fallback to plain text
    }
  }

  return {
    shortDescription: trimmed,
    workModel: 'On-site',
    experienceLevel: 'Mid Level (2–4 yrs)',
    experienceRequirement: '2+ years relevant experience',
    organizationCode: deriveOrganizationCode(organizationName),
    logoAccent: 'from-indigo-600 to-blue-600',
  };
}

export function serializeVacancyDescriptionMetadata(
  meta: StoredVacancyMetadata
): string {
  return JSON.stringify(meta);
}

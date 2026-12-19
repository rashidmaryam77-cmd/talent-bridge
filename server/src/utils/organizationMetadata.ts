export interface EmployerRecruitmentPreferences {
  preferredExperienceLevel: string;
  preferredQualifications: string[];
  preferredSkills: string[];
  preferredEmploymentTypes: string[];
  preferredWorkArrangements: string[];
  preferredHiringLocations: string[];
}

export interface EmployerNotificationPreferences {
  newApplicantAlerts: boolean;
  newCandidateRecommendations: boolean;
  applicationStatusUpdates: boolean;
  interviewUpdates: boolean;
  emailNotifications: boolean;
}

export type OrganizationProfileVisibility = 'public' | 'applicants_only' | 'private';

export interface EmployerPrivacySettings {
  profileVisibility: OrganizationProfileVisibility;
  showRecruiterContact: boolean;
}

export interface StoredOrganizationMetadata {
  recruiterTitle: string;
  accreditation: string;
  primaryRecruiter: string;
  contactEmail: string;
  contactPhone: string;
  website: string;
  industry: string;
  organizationSize: string;
  departments: string[];
  summary: string;
  recruitmentPreferences: EmployerRecruitmentPreferences;
  notificationPreferences: EmployerNotificationPreferences;
  privacySettings: EmployerPrivacySettings;
}

export const DEFAULT_EMPLOYER_RECRUITMENT_PREFERENCES: EmployerRecruitmentPreferences = {
  preferredExperienceLevel: '',
  preferredQualifications: [],
  preferredSkills: [],
  preferredEmploymentTypes: [],
  preferredWorkArrangements: [],
  preferredHiringLocations: [],
};

export const DEFAULT_EMPLOYER_NOTIFICATION_PREFERENCES: EmployerNotificationPreferences = {
  newApplicantAlerts: true,
  newCandidateRecommendations: true,
  applicationStatusUpdates: true,
  interviewUpdates: true,
  emailNotifications: true,
};

export const DEFAULT_EMPLOYER_PRIVACY_SETTINGS: EmployerPrivacySettings = {
  profileVisibility: 'public',
  showRecruiterContact: true,
};

function sanitizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      cleaned.push(trimmed);
    }
  }
  return cleaned;
}

function parseRecruitmentPreferences(
  raw: unknown
): EmployerRecruitmentPreferences {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_EMPLOYER_RECRUITMENT_PREFERENCES };
  }
  const obj = raw as Partial<EmployerRecruitmentPreferences>;
  return {
    preferredExperienceLevel:
      typeof obj.preferredExperienceLevel === 'string'
        ? obj.preferredExperienceLevel.trim()
        : '',
    preferredQualifications: sanitizeStringArray(obj.preferredQualifications),
    preferredSkills: sanitizeStringArray(obj.preferredSkills),
    preferredEmploymentTypes: sanitizeStringArray(obj.preferredEmploymentTypes),
    preferredWorkArrangements: sanitizeStringArray(obj.preferredWorkArrangements),
    preferredHiringLocations: sanitizeStringArray(obj.preferredHiringLocations),
  };
}

function parseEmployerNotificationPreferences(
  raw: unknown
): EmployerNotificationPreferences {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_EMPLOYER_NOTIFICATION_PREFERENCES };
  }
  const obj = raw as Partial<EmployerNotificationPreferences>;
  return {
    newApplicantAlerts:
      typeof obj.newApplicantAlerts === 'boolean'
        ? obj.newApplicantAlerts
        : DEFAULT_EMPLOYER_NOTIFICATION_PREFERENCES.newApplicantAlerts,
    newCandidateRecommendations:
      typeof obj.newCandidateRecommendations === 'boolean'
        ? obj.newCandidateRecommendations
        : DEFAULT_EMPLOYER_NOTIFICATION_PREFERENCES.newCandidateRecommendations,
    applicationStatusUpdates:
      typeof obj.applicationStatusUpdates === 'boolean'
        ? obj.applicationStatusUpdates
        : DEFAULT_EMPLOYER_NOTIFICATION_PREFERENCES.applicationStatusUpdates,
    interviewUpdates:
      typeof obj.interviewUpdates === 'boolean'
        ? obj.interviewUpdates
        : DEFAULT_EMPLOYER_NOTIFICATION_PREFERENCES.interviewUpdates,
    emailNotifications:
      typeof obj.emailNotifications === 'boolean'
        ? obj.emailNotifications
        : DEFAULT_EMPLOYER_NOTIFICATION_PREFERENCES.emailNotifications,
  };
}

function parseEmployerPrivacySettings(raw: unknown): EmployerPrivacySettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_EMPLOYER_PRIVACY_SETTINGS };
  }
  const obj = raw as Partial<EmployerPrivacySettings>;
  const visibility: OrganizationProfileVisibility =
    obj.profileVisibility === 'public' ||
    obj.profileVisibility === 'applicants_only' ||
    obj.profileVisibility === 'private'
      ? obj.profileVisibility
      : DEFAULT_EMPLOYER_PRIVACY_SETTINGS.profileVisibility;
  return {
    profileVisibility: visibility,
    showRecruiterContact:
      typeof obj.showRecruiterContact === 'boolean'
        ? obj.showRecruiterContact
        : DEFAULT_EMPLOYER_PRIVACY_SETTINGS.showRecruiterContact,
  };
}

export function parseOrganizationDescription(
  rawDescription: string | null | undefined,
  fallbackRecruiterName: string,
  fallbackEmail: string
): StoredOrganizationMetadata {
  const trimmed = rawDescription?.trim() ?? '';

  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as Partial<StoredOrganizationMetadata>;
      return {
        recruiterTitle:
          typeof parsed.recruiterTitle === 'string' ? parsed.recruiterTitle : '',
        accreditation:
          typeof parsed.accreditation === 'string' ? parsed.accreditation : '',
        primaryRecruiter:
          typeof parsed.primaryRecruiter === 'string' && parsed.primaryRecruiter
            ? parsed.primaryRecruiter
            : fallbackRecruiterName,
        contactEmail:
          typeof parsed.contactEmail === 'string' && parsed.contactEmail
            ? parsed.contactEmail
            : fallbackEmail,
        contactPhone:
          typeof parsed.contactPhone === 'string' ? parsed.contactPhone : '',
        website: typeof parsed.website === 'string' ? parsed.website : '',
        industry: typeof parsed.industry === 'string' ? parsed.industry : '',
        organizationSize:
          typeof parsed.organizationSize === 'string'
            ? parsed.organizationSize
            : '',
        departments: sanitizeStringArray(parsed.departments),
        summary: typeof parsed.summary === 'string' ? parsed.summary : '',
        recruitmentPreferences: parseRecruitmentPreferences(
          parsed.recruitmentPreferences
        ),
        notificationPreferences: parseEmployerNotificationPreferences(
          parsed.notificationPreferences
        ),
        privacySettings: parseEmployerPrivacySettings(parsed.privacySettings),
      };
    } catch {
      // Fallback to plain text
    }
  }

  return {
    recruiterTitle: trimmed,
    accreditation: '',
    primaryRecruiter: fallbackRecruiterName,
    contactEmail: fallbackEmail,
    contactPhone: '',
    website: '',
    industry: '',
    organizationSize: '',
    departments: [],
    summary: trimmed,
    recruitmentPreferences: { ...DEFAULT_EMPLOYER_RECRUITMENT_PREFERENCES },
    notificationPreferences: { ...DEFAULT_EMPLOYER_NOTIFICATION_PREFERENCES },
    privacySettings: { ...DEFAULT_EMPLOYER_PRIVACY_SETTINGS },
  };
}

export function formatOrganizationDisplayDescription(
  rawDescription: string | null | undefined
): string {
  const trimmed = rawDescription?.trim() ?? '';
  if (!trimmed) return '';
  if (trimmed.startsWith('{')) {
    const parsed = parseOrganizationDescription(trimmed, '', '');
    return parsed.recruiterTitle || parsed.summary || '';
  }
  return trimmed;
}

export function replaceOrganizationSummary(
  rawDescription: string | null,
  summary: string
): string {
  const stored = rawDescription?.trim() ?? '';
  if (stored.startsWith('{')) {
    try {
      const metadata: unknown = JSON.parse(stored);
      if (metadata && typeof metadata === 'object' && !Array.isArray(metadata)) {
        return JSON.stringify({ ...metadata, summary });
      }
    } catch {
      // Legacy descriptions can contain plain text starting with a brace.
    }
  }

  // Employer registration stored the recruiter title as plain text.
  return JSON.stringify({ recruiterTitle: stored, summary });
}

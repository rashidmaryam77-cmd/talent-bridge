export interface NotificationPreferences {
  applicationStatusUpdates: boolean;
  newJobRecommendations: boolean;
  relevantJobAlerts: boolean;
  accountSecurityAlerts: boolean;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  applicationStatusUpdates: true,
  newJobRecommendations: true,
  relevantJobAlerts: true,
  accountSecurityAlerts: true,
};

export interface StoredProfileMetadata {
  headline: string;
  phone: string;
  avatarDataUrl: string | null;
  currentJobTitle: string;
  professionalField: string;
  yearsOfExperience: string;
  employmentStatus: string;
  preferredLocation: string;
  preferredField: string;
  preferredEmploymentType: string;
  expectedSalary: string;
  notificationPreferences?: NotificationPreferences;
}

const DEFAULT_METADATA: StoredProfileMetadata = {
  headline: '',
  phone: '',
  avatarDataUrl: null,
  currentJobTitle: '',
  professionalField: '',
  yearsOfExperience: '',
  employmentStatus: 'Actively Seeking',
  preferredLocation: '',
  preferredField: '',
  preferredEmploymentType: 'Full-time',
  expectedSalary: '',
};

/**
 * Parses `job_seeker_profiles.professional_summary`, supporting both:
 * - JSON-encoded extended profile metadata written by Phase 3 profile APIs
 * - Legacy plain-text summaries (e.g. `"Registered Nurse — Healthcare & Nursing"`)
 */
export function parseProfileSummaryMetadata(
  rawSummary: string | null | undefined,
  fallbackField?: string | null,
  fallbackLocation?: string | null,
  fallbackJobType?: string | null
): StoredProfileMetadata {
  const trimmed = rawSummary?.trim() ?? '';

  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as Partial<StoredProfileMetadata>;
      return {
        headline: typeof parsed.headline === 'string' ? parsed.headline : '',
        phone: typeof parsed.phone === 'string' ? parsed.phone : '',
        avatarDataUrl:
          typeof parsed.avatarDataUrl === 'string' ? parsed.avatarDataUrl : null,
        currentJobTitle:
          typeof parsed.currentJobTitle === 'string' ? parsed.currentJobTitle : '',
        professionalField:
          typeof parsed.professionalField === 'string' && parsed.professionalField
            ? parsed.professionalField
            : fallbackField || '',
        yearsOfExperience:
          typeof parsed.yearsOfExperience === 'string'
            ? parsed.yearsOfExperience
            : '',
        employmentStatus:
          typeof parsed.employmentStatus === 'string' && parsed.employmentStatus
            ? parsed.employmentStatus
            : DEFAULT_METADATA.employmentStatus,
        preferredLocation:
          typeof parsed.preferredLocation === 'string'
            ? parsed.preferredLocation
            : fallbackLocation || '',
        preferredField:
          typeof parsed.preferredField === 'string' && parsed.preferredField
            ? parsed.preferredField
            : fallbackField || '',
        preferredEmploymentType:
          typeof parsed.preferredEmploymentType === 'string' &&
          parsed.preferredEmploymentType
            ? parsed.preferredEmploymentType
            : fallbackJobType || DEFAULT_METADATA.preferredEmploymentType,
        expectedSalary:
          typeof parsed.expectedSalary === 'string' ? parsed.expectedSalary : '',
        notificationPreferences:
          parsed.notificationPreferences &&
          typeof parsed.notificationPreferences === 'object'
            ? {
                applicationStatusUpdates:
                  typeof parsed.notificationPreferences.applicationStatusUpdates === 'boolean'
                    ? parsed.notificationPreferences.applicationStatusUpdates
                    : true,
                newJobRecommendations:
                  typeof parsed.notificationPreferences.newJobRecommendations === 'boolean'
                    ? parsed.notificationPreferences.newJobRecommendations
                    : true,
                relevantJobAlerts:
                  typeof parsed.notificationPreferences.relevantJobAlerts === 'boolean'
                    ? parsed.notificationPreferences.relevantJobAlerts
                    : true,
                accountSecurityAlerts:
                  typeof parsed.notificationPreferences.accountSecurityAlerts === 'boolean'
                    ? parsed.notificationPreferences.accountSecurityAlerts
                    : true,
              }
            : { ...DEFAULT_NOTIFICATION_PREFERENCES },
      };
    } catch {
      // Fall back to plain-text parsing below
    }
  }

  let currentJobTitle = '';
  let professionalField = fallbackField || '';
  if (trimmed) {
    const parts = trimmed.split(/\s+—\s+|\s+-\s+/);
    if (parts.length >= 2) {
      currentJobTitle = parts[0].trim();
      professionalField = professionalField || parts.slice(1).join(' - ').trim();
    } else {
      currentJobTitle = trimmed;
    }
  }

  return {
    ...DEFAULT_METADATA,
    headline: trimmed,
    currentJobTitle,
    professionalField,
    preferredField: professionalField,
    preferredLocation: fallbackLocation || '',
    preferredEmploymentType:
      fallbackJobType || DEFAULT_METADATA.preferredEmploymentType,
  };
}

export function serializeProfileSummaryMetadata(
  meta: StoredProfileMetadata
): string {
  return JSON.stringify(meta);
}

/**
 * Formats a human-readable summary string for navbar/session user display.
 */
export function formatProfileDisplaySummary(
  rawSummary: string | null | undefined
): string {
  const parsed = parseProfileSummaryMetadata(rawSummary);
  if (parsed.currentJobTitle && parsed.professionalField) {
    return `${parsed.currentJobTitle} — ${parsed.professionalField}`;
  }
  return (
    parsed.currentJobTitle ||
    parsed.headline ||
    parsed.professionalField ||
    ''
  );
}

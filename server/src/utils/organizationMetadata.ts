export interface StoredOrganizationMetadata {
  recruiterTitle: string;
  accreditation: string;
  primaryRecruiter: string;
  contactEmail: string;
  departments: string[];
  summary: string;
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
        departments: Array.isArray(parsed.departments)
          ? parsed.departments.filter(
              (d): d is string => typeof d === 'string' && Boolean(d.trim())
            )
          : [],
        summary: typeof parsed.summary === 'string' ? parsed.summary : '',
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
    departments: [],
    summary: trimmed,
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

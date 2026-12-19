import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Briefcase,
  Building2,
  CheckCircle2,
  Eye,
  Globe,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Plus,
  Save,
  Shield,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { EmployerShell } from '../components/EmployerShell';
import { changePasswordApi } from '../services/authService';
import {
  fetchEmployerSettings,
  updateEmployerSettingsApi,
} from '../services/employerService';
import { AuthenticatedUser } from '../types/auth';
import {
  EmployerDestinationRoute,
  EmployerNavigationContext,
  EmployerNotificationPreferences,
  EmployerOrganizationProfile,
  EmployerPrivacySettings,
  EmployerRecruitmentPreferences,
  OrganizationProfileVisibility,
} from '../types/employer';

interface EmployerSettingsPageProps {
  user: AuthenticatedUser;
  organization: EmployerOrganizationProfile | null;
  vacanciesCount?: number;
  applicantsCount?: number;
  recommendedCandidatesCount?: number;
  onOrganizationUpdated: (organization: EmployerOrganizationProfile) => void;
  onLogoutToLogin: () => Promise<void>;
  onNavigate: (
    route: EmployerDestinationRoute,
    context?: EmployerNavigationContext
  ) => void;
  onNavigateToLanding: () => void;
  onLogout: () => void;
}

const EXPERIENCE_LEVEL_OPTIONS = [
  'Any Experience Level',
  'Entry Level (0–1 yrs)',
  'Mid Level (2–4 yrs)',
  'Senior Level (5+ yrs)',
  'Lead / Management (8+ yrs)',
];

const ORGANIZATION_SIZE_OPTIONS = [
  '',
  '1–10 employees',
  '11–50 employees',
  '51–200 employees',
  '201–500 employees',
  '501–1,000 employees',
  '1,000+ employees',
];

const EMPLOYMENT_TYPE_OPTIONS = [
  'Full-time',
  'Part-time',
  'Contract',
  'Internship',
  'Temporary',
];

const WORK_ARRANGEMENT_OPTIONS = ['Onsite', 'Remote', 'Hybrid'];

const SUGGESTED_QUALIFICATIONS = [
  "Bachelor's Degree",
  "Master's Degree",
  'Diploma / Certification',
  'PhD / Doctorate',
  'Professional License',
];

const DEFAULT_RECRUITMENT_PREFS: EmployerRecruitmentPreferences = {
  preferredExperienceLevel: '',
  preferredQualifications: [],
  preferredSkills: [],
  preferredEmploymentTypes: [],
  preferredWorkArrangements: [],
  preferredHiringLocations: [],
};

const DEFAULT_NOTIFICATION_PREFS: EmployerNotificationPreferences = {
  newApplicantAlerts: true,
  newCandidateRecommendations: true,
  applicationStatusUpdates: true,
  interviewUpdates: true,
  emailNotifications: true,
};

const DEFAULT_PRIVACY_SETTINGS: EmployerPrivacySettings = {
  profileVisibility: 'public',
  showRecruiterContact: true,
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const formatMemberDate = (isoDate?: string): string => {
  if (!isoDate) return 'Not available';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return 'Not available';
  return parsed.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
};

export const EmployerSettingsPage: React.FC<EmployerSettingsPageProps> = ({
  user,
  organization,
  vacanciesCount = 0,
  applicantsCount = 0,
  recommendedCandidatesCount = 0,
  onOrganizationUpdated,
  onLogoutToLogin,
  onNavigate,
  onNavigateToLanding,
  onLogout,
}) => {
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Section A: Organization Account
  const [orgForm, setOrgForm] = useState({
    name: organization?.name || '',
    contactEmail: organization?.contactEmail || user.email || '',
    primaryRecruiter: organization?.primaryRecruiter || user.fullName || '',
    contactPhone: organization?.contactPhone || '',
    website: organization?.website || '',
    location: organization?.location || '',
    industry: organization?.industry || organization?.type || '',
    organizationSize: organization?.organizationSize || '',
    summary: organization?.summary || '',
  });
  const [orgSaving, setOrgSaving] = useState(false);
  const [orgError, setOrgError] = useState<string | null>(null);
  const [orgSuccess, setOrgSuccess] = useState<string | null>(null);

  // Section B: Recruitment Preferences
  const [recruitmentPrefs, setRecruitmentPrefs] =
    useState<EmployerRecruitmentPreferences>(
      organization?.recruitmentPreferences || DEFAULT_RECRUITMENT_PREFS
    );
  const [qualificationInput, setQualificationInput] = useState('');
  const [skillInput, setSkillInput] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [recruitmentSaving, setRecruitmentSaving] = useState(false);
  const [recruitmentError, setRecruitmentError] = useState<string | null>(null);
  const [recruitmentSuccess, setRecruitmentSuccess] = useState<string | null>(
    null
  );

  // Section C: Notifications
  const [notificationPrefs, setNotificationPrefs] =
    useState<EmployerNotificationPreferences>(
      organization?.notificationPreferences || DEFAULT_NOTIFICATION_PREFS
    );
  const [notifSavingKey, setNotifSavingKey] = useState<
    keyof EmployerNotificationPreferences | null
  >(null);
  const [notifError, setNotifError] = useState<string | null>(null);
  const [notifSuccess, setNotifSuccess] = useState<string | null>(null);

  // Section D: Privacy & Security
  const [privacySettings, setPrivacySettings] =
    useState<EmployerPrivacySettings>(
      organization?.privacySettings || DEFAULT_PRIVACY_SETTINGS
    );
  const [privacySaving, setPrivacySaving] = useState(false);
  const [privacyError, setPrivacyError] = useState<string | null>(null);
  const [privacySuccess, setPrivacySuccess] = useState<string | null>(null);

  // Change Password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  // Logout confirmation dialog
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const hasPasswordAuth = user.hasPassword !== false;

  // Hydrate latest settings from backend on mount
  useEffect(() => {
    let active = true;
    setLoadingSettings(true);
    setLoadError(null);
    fetchEmployerSettings()
      .then((res) => {
        if (!active) return;
        const org = res.organization;
        setOrgForm({
          name: org.name || '',
          contactEmail: org.contactEmail || user.email || '',
          primaryRecruiter: org.primaryRecruiter || user.fullName || '',
          contactPhone: org.contactPhone || '',
          website: org.website || '',
          location: org.location || '',
          industry: org.industry || org.type || '',
          organizationSize: org.organizationSize || '',
          summary: org.summary || '',
        });
        setRecruitmentPrefs(
          res.recruitmentPreferences || DEFAULT_RECRUITMENT_PREFS
        );
        setNotificationPrefs(
          res.notificationPreferences || DEFAULT_NOTIFICATION_PREFS
        );
        setPrivacySettings(res.privacySettings || DEFAULT_PRIVACY_SETTINGS);
        onOrganizationUpdated(org);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Unable to load employer settings right now.'
        );
      })
      .finally(() => {
        if (active) setLoadingSettings(false);
      });
    return () => {
      active = false;
    };
  }, [user.userId]);

  const scrollToSection = (sectionId: string) => {
    document
      .getElementById(sectionId)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Save Section A: Organization Account
  const handleSaveOrganizationAccount = async (event: React.FormEvent) => {
    event.preventDefault();
    setOrgError(null);
    setOrgSuccess(null);

    const trimmedName = orgForm.name.trim();
    const trimmedEmail = orgForm.contactEmail.trim();
    const trimmedRecruiter = orgForm.primaryRecruiter.trim();
    const trimmedWebsite = orgForm.website.trim();

    if (trimmedName.length < 2) {
      setOrgError('Organization name must be at least 2 characters.');
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setOrgError('Please enter a valid organization email address.');
      return;
    }
    if (trimmedRecruiter.length < 2) {
      setOrgError('Contact person name must be at least 2 characters.');
      return;
    }
    if (
      trimmedWebsite &&
      !/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(trimmedWebsite) &&
      !/^[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/i.test(trimmedWebsite)
    ) {
      setOrgError(
        'Please enter a valid website URL (e.g., https://company.com).'
      );
      return;
    }

    setOrgSaving(true);
    try {
      const response = await updateEmployerSettingsApi({
        organization: {
          name: trimmedName,
          contactEmail: trimmedEmail,
          primaryRecruiter: trimmedRecruiter,
          contactPhone: orgForm.contactPhone.trim(),
          website: trimmedWebsite,
          location: orgForm.location.trim(),
          industry: orgForm.industry.trim(),
          organizationSize: orgForm.organizationSize.trim(),
          summary: orgForm.summary.trim(),
        },
      });
      onOrganizationUpdated(response.organization);
      setOrgSuccess(
        'Organization account details saved and synced across your employer workspace.'
      );
    } catch (err) {
      setOrgError(
        err instanceof Error
          ? err.message
          : 'Unable to save organization account details right now.'
      );
    } finally {
      setOrgSaving(false);
    }
  };

  // Helpers for Section B tag lists & toggle pills
  const toggleArrayOption = (
    field: 'preferredEmploymentTypes' | 'preferredWorkArrangements',
    option: string
  ) => {
    setRecruitmentPrefs((prev) => {
      const exists = prev[field].includes(option);
      return {
        ...prev,
        [field]: exists
          ? prev[field].filter((item) => item !== option)
          : [...prev[field], option],
      };
    });
    setRecruitmentSuccess(null);
  };

  const addTagItem = (
    field:
      | 'preferredQualifications'
      | 'preferredSkills'
      | 'preferredHiringLocations',
    raw: string,
    clearInput: () => void
  ) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    setRecruitmentPrefs((prev) => {
      if (
        prev[field].some(
          (item) => item.toLowerCase() === trimmed.toLowerCase()
        )
      ) {
        return prev;
      }
      return {
        ...prev,
        [field]: [...prev[field], trimmed],
      };
    });
    clearInput();
    setRecruitmentSuccess(null);
  };

  const removeTagItem = (
    field:
      | 'preferredQualifications'
      | 'preferredSkills'
      | 'preferredHiringLocations',
    value: string
  ) => {
    setRecruitmentPrefs((prev) => ({
      ...prev,
      [field]: prev[field].filter((item) => item !== value),
    }));
    setRecruitmentSuccess(null);
  };

  // Save Section B: Recruitment Preferences
  const handleSaveRecruitmentPreferences = async (event: React.FormEvent) => {
    event.preventDefault();
    setRecruitmentError(null);
    setRecruitmentSuccess(null);
    setRecruitmentSaving(true);
    try {
      const response = await updateEmployerSettingsApi({
        recruitmentPreferences: recruitmentPrefs,
      });
      setRecruitmentPrefs(response.recruitmentPreferences);
      onOrganizationUpdated(response.organization);
      setRecruitmentSuccess('Recruitment preferences saved successfully.');
    } catch (err) {
      setRecruitmentError(
        err instanceof Error
          ? err.message
          : 'Unable to save recruitment preferences right now.'
      );
    } finally {
      setRecruitmentSaving(false);
    }
  };

  // Save Section C: Notification Preference toggle
  const handleToggleNotificationPref = async (
    key: keyof EmployerNotificationPreferences
  ) => {
    setNotifError(null);
    setNotifSuccess(null);
    const previous = notificationPrefs;
    const next = {
      ...notificationPrefs,
      [key]: !notificationPrefs[key],
    };
    setNotificationPrefs(next);
    setNotifSavingKey(key);
    try {
      const response = await updateEmployerSettingsApi({
        notificationPreferences: { [key]: next[key] },
      });
      setNotificationPrefs(response.notificationPreferences);
      onOrganizationUpdated(response.organization);
      setNotifSuccess('Notification preferences updated.');
    } catch (err) {
      setNotificationPrefs(previous);
      setNotifError(
        err instanceof Error
          ? err.message
          : 'Unable to update notification preferences.'
      );
    } finally {
      setNotifSavingKey(null);
    }
  };

  // Save Section D: Visibility & Privacy controls
  const handleUpdatePrivacy = async (
    patch: Partial<EmployerPrivacySettings>
  ) => {
    setPrivacyError(null);
    setPrivacySuccess(null);
    const previous = privacySettings;
    const next = { ...privacySettings, ...patch };
    setPrivacySettings(next);
    setPrivacySaving(true);
    try {
      const response = await updateEmployerSettingsApi({
        privacySettings: patch,
      });
      setPrivacySettings(response.privacySettings);
      onOrganizationUpdated(response.organization);
      setPrivacySuccess('Privacy and visibility settings updated.');
    } catch (err) {
      setPrivacySettings(previous);
      setPrivacyError(
        err instanceof Error
          ? err.message
          : 'Unable to update privacy settings.'
      );
    } finally {
      setPrivacySaving(false);
    }
  };

  // Save Section D: Change Password
  const handleChangePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!currentPassword) {
      setPasswordError('Please enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    setPasswordSaving(true);
    try {
      await changePasswordApi(
        currentPassword,
        newPassword,
        confirmNewPassword
      );
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordSuccess('Password updated successfully.');
    } catch (err) {
      setPasswordError(
        err instanceof Error
          ? err.message
          : 'Unable to change password right now.'
      );
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await onLogoutToLogin();
    } finally {
      setLoggingOut(false);
      setLogoutDialogOpen(false);
    }
  };

  const inputClass =
    'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition-colors focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100';

  const activeOrgName =
    orgForm.name.trim() || organization?.name || `${user.fullName} Organization`;
  const activeRecruiterRole =
    orgForm.primaryRecruiter.trim() ||
    organization?.primaryRecruiter ||
    user.fullName ||
    'Recruiter';

  return (
    <EmployerShell
      activeRoute="settings"
      user={user}
      organizationName={activeOrgName}
      recruiterRole={activeRecruiterRole}
      headerTitle="Employer Settings"
      vacanciesCount={vacanciesCount}
      applicantsCount={applicantsCount}
      recommendedCandidatesCount={recommendedCandidatesCount}
      onNavigate={onNavigate}
      onNavigateToLanding={onNavigateToLanding}
      onLogout={onLogout}
    >
      {/* Section Jump Strip */}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <nav
          aria-label="Employer settings sections"
          className="flex flex-wrap items-center gap-1.5"
        >
          {[
            { id: 'employer-settings-organization', label: 'Organization Account' },
            { id: 'employer-settings-recruitment', label: 'Recruitment Preferences' },
            { id: 'employer-settings-notifications', label: 'Notifications' },
            { id: 'employer-settings-privacy', label: 'Privacy & Security' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollToSection(item.id)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:border-indigo-200 hover:bg-indigo-50/50 hover:text-indigo-700"
            >
              {item.label}
            </button>
          ))}
        </nav>
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{loadError}</span>
        </div>
      )}

      {/* ================================================================= */}
      {/* A. ORGANIZATION ACCOUNT                                           */}
      {/* ================================================================= */}
      <section
        id="employer-settings-organization"
        aria-labelledby="employer-settings-organization-heading"
        className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-soft sm:p-7"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-5">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="employer-settings-organization-heading"
                className="font-display text-lg font-extrabold text-slate-900 sm:text-xl"
              >
                Organization Account
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
                Manage your company profile, contact details, industry, and
                organization overview.
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {user.status || 'ACTIVE'}
          </span>
        </div>

        {/* Account Information Summary */}
        <dl className="mt-5 grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="font-semibold text-slate-500">Account Type</dt>
            <dd className="mt-1 font-display text-sm font-bold text-slate-900">
              {user.roleLabel || 'Employer'}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-500">Account Email</dt>
            <dd className="mt-1 truncate font-mono text-xs font-semibold text-slate-900">
              {user.email}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-500">Member Since</dt>
            <dd className="mt-1 font-semibold text-slate-900">
              {formatMemberDate(user.createdAt)}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-500">Sign-In Method</dt>
            <dd className="mt-1 font-semibold text-slate-900">
              {hasPasswordAuth ? 'Email & Password' : 'Google Sign-In'}
            </dd>
          </div>
        </dl>

        {loadingSettings ? (
          <div className="mt-6 flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
            Loading organization details...
          </div>
        ) : (
          <form onSubmit={handleSaveOrganizationAccount} className="mt-6 space-y-4">
            {orgError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{orgError}</span>
              </div>
            )}
            {orgSuccess && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{orgSuccess}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="emp-org-name"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Organization / Company Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="emp-org-name"
                  type="text"
                  required
                  value={orgForm.name}
                  onChange={(e) =>
                    setOrgForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="e.g., Shifa International Hospital"
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="emp-org-email"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                >
                  <Mail className="h-3.5 w-3.5 text-slate-400" />
                  Organization Email <span className="text-red-500">*</span>
                </label>
                <input
                  id="emp-org-email"
                  type="email"
                  required
                  value={orgForm.contactEmail}
                  onChange={(e) =>
                    setOrgForm((prev) => ({
                      ...prev,
                      contactEmail: e.target.value,
                    }))
                  }
                  placeholder="careers@company.com"
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="emp-contact-person"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                >
                  <User className="h-3.5 w-3.5 text-slate-400" />
                  Contact Person Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="emp-contact-person"
                  type="text"
                  required
                  value={orgForm.primaryRecruiter}
                  onChange={(e) =>
                    setOrgForm((prev) => ({
                      ...prev,
                      primaryRecruiter: e.target.value,
                    }))
                  }
                  placeholder="e.g., Dr. Tariq Mahmood"
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="emp-contact-phone"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                >
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  Business Contact Number
                </label>
                <input
                  id="emp-contact-phone"
                  type="tel"
                  value={orgForm.contactPhone}
                  onChange={(e) =>
                    setOrgForm((prev) => ({
                      ...prev,
                      contactPhone: e.target.value,
                    }))
                  }
                  placeholder="e.g., +92 51 846 4646"
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="emp-org-website"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                >
                  <Globe className="h-3.5 w-3.5 text-slate-400" />
                  Organization Website
                </label>
                <input
                  id="emp-org-website"
                  type="text"
                  value={orgForm.website}
                  onChange={(e) =>
                    setOrgForm((prev) => ({ ...prev, website: e.target.value }))
                  }
                  placeholder="https://www.company.com"
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="emp-org-location"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                >
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  Company Location
                </label>
                <input
                  id="emp-org-location"
                  type="text"
                  value={orgForm.location}
                  onChange={(e) =>
                    setOrgForm((prev) => ({
                      ...prev,
                      location: e.target.value,
                    }))
                  }
                  placeholder="e.g., Islamabad, Pakistan"
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="emp-org-industry"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Industry
                </label>
                <input
                  id="emp-org-industry"
                  type="text"
                  value={orgForm.industry}
                  onChange={(e) =>
                    setOrgForm((prev) => ({
                      ...prev,
                      industry: e.target.value,
                    }))
                  }
                  placeholder="e.g., Healthcare, Software & IT, Finance"
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="emp-org-size"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Organization Size
                </label>
                <select
                  id="emp-org-size"
                  value={orgForm.organizationSize}
                  onChange={(e) =>
                    setOrgForm((prev) => ({
                      ...prev,
                      organizationSize: e.target.value,
                    }))
                  }
                  className={inputClass}
                >
                  <option value="">Select organization size</option>
                  {ORGANIZATION_SIZE_OPTIONS.filter(Boolean).map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="emp-org-summary"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Company Description
              </label>
              <textarea
                id="emp-org-summary"
                rows={3}
                value={orgForm.summary}
                onChange={(e) =>
                  setOrgForm((prev) => ({ ...prev, summary: e.target.value }))
                }
                placeholder="Describe your organization, mission, and team culture..."
                className={inputClass}
              />
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={orgSaving}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-60 sm:text-sm"
              >
                {orgSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving Organization...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Save Organization Account
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* ================================================================= */}
      {/* B. RECRUITMENT PREFERENCES                                        */}
      {/* ================================================================= */}
      <section
        id="employer-settings-recruitment"
        aria-labelledby="employer-settings-recruitment-heading"
        className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-soft sm:p-7"
      >
        <div className="flex items-start gap-3 border-b border-slate-100 pb-5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-200/70">
            <Briefcase className="h-5 w-5" />
          </div>
          <div>
            <h2
              id="employer-settings-recruitment-heading"
              className="font-display text-lg font-extrabold text-slate-900 sm:text-xl"
            >
              Recruitment Preferences
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
              Set default hiring criteria for candidate experience,
              qualifications, skills, work arrangements, and hiring locations.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSaveRecruitmentPreferences}
          className="mt-6 space-y-5"
        >
          {recruitmentError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{recruitmentError}</span>
            </div>
          )}
          {recruitmentSuccess && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{recruitmentSuccess}</span>
            </div>
          )}

          {/* Preferred Candidate Experience Level */}
          <div className="max-w-md">
            <label
              htmlFor="emp-pref-exp-level"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Preferred Candidate Experience Level
            </label>
            <select
              id="emp-pref-exp-level"
              value={recruitmentPrefs.preferredExperienceLevel}
              onChange={(e) => {
                setRecruitmentPrefs((prev) => ({
                  ...prev,
                  preferredExperienceLevel: e.target.value,
                }));
                setRecruitmentSuccess(null);
              }}
              className={inputClass}
            >
              <option value="">Select experience level</option>
              {EXPERIENCE_LEVEL_OPTIONS.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
          </div>

          {/* Preferred Employment Types & Work Arrangements */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-semibold text-slate-700">
                Preferred Employment Types
              </p>
              <div className="flex flex-wrap gap-2">
                {EMPLOYMENT_TYPE_OPTIONS.map((type) => {
                  const selected =
                    recruitmentPrefs.preferredEmploymentTypes.includes(type);
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() =>
                        toggleArrayOption('preferredEmploymentTypes', type)
                      }
                      aria-pressed={selected}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        selected
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {type}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-slate-700">
                Preferred Work Arrangements
              </p>
              <div className="flex flex-wrap gap-2">
                {WORK_ARRANGEMENT_OPTIONS.map((arr) => {
                  const selected =
                    recruitmentPrefs.preferredWorkArrangements.includes(arr);
                  return (
                    <button
                      key={arr}
                      type="button"
                      onClick={() =>
                        toggleArrayOption('preferredWorkArrangements', arr)
                      }
                      aria-pressed={selected}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        selected
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {arr}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Preferred Qualifications */}
          <div>
            <label
              htmlFor="emp-pref-qual-input"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Preferred Qualifications
            </label>
            <div className="flex flex-wrap gap-1.5">
              {recruitmentPrefs.preferredQualifications.map((q) => (
                <span
                  key={q}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 text-xs font-semibold text-indigo-800"
                >
                  {q}
                  <button
                    type="button"
                    onClick={() => removeTagItem('preferredQualifications', q)}
                    aria-label={`Remove qualification ${q}`}
                    className="rounded-full p-0.5 hover:bg-indigo-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                id="emp-pref-qual-input"
                type="text"
                value={qualificationInput}
                onChange={(e) => setQualificationInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTagItem('preferredQualifications', qualificationInput, () =>
                      setQualificationInput('')
                    );
                  }
                }}
                placeholder="e.g., Bachelor's in Computer Science, BSN..."
                className={inputClass}
              />
              <button
                type="button"
                onClick={() =>
                  addTagItem('preferredQualifications', qualificationInput, () =>
                    setQualificationInput('')
                  )
                }
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {SUGGESTED_QUALIFICATIONS.filter(
                (item) =>
                  !recruitmentPrefs.preferredQualifications.some(
                    (existing) => existing.toLowerCase() === item.toLowerCase()
                  )
              ).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() =>
                    addTagItem('preferredQualifications', item, () => {})
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  <Plus className="h-3 w-3" />
                  {item}
                </button>
              ))}
            </div>
          </div>

          {/* Preferred Skills */}
          <div>
            <label
              htmlFor="emp-pref-skill-input"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Preferred Skills
            </label>
            <div className="flex flex-wrap gap-1.5">
              {recruitmentPrefs.preferredSkills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-2.5 py-1 text-xs font-semibold text-blue-800"
                >
                  {skill}
                  <button
                    type="button"
                    onClick={() => removeTagItem('preferredSkills', skill)}
                    aria-label={`Remove skill ${skill}`}
                    className="rounded-full p-0.5 hover:bg-blue-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                id="emp-pref-skill-input"
                type="text"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTagItem('preferredSkills', skillInput, () =>
                      setSkillInput('')
                    );
                  }
                }}
                placeholder="Add preferred hiring skill (e.g., React, Patient Care, SQL)..."
                className={inputClass}
              />
              <button
                type="button"
                onClick={() =>
                  addTagItem('preferredSkills', skillInput, () =>
                    setSkillInput('')
                  )
                }
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
          </div>

          {/* Preferred Hiring Locations */}
          <div>
            <label
              htmlFor="emp-pref-loc-input"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Preferred Hiring Locations
            </label>
            <div className="flex flex-wrap gap-1.5">
              {recruitmentPrefs.preferredHiringLocations.map((loc) => (
                <span
                  key={loc}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800"
                >
                  {loc}
                  <button
                    type="button"
                    onClick={() =>
                      removeTagItem('preferredHiringLocations', loc)
                    }
                    aria-label={`Remove location ${loc}`}
                    className="rounded-full p-0.5 hover:bg-slate-200"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                id="emp-pref-loc-input"
                type="text"
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTagItem('preferredHiringLocations', locationInput, () =>
                      setLocationInput('')
                    );
                  }
                }}
                placeholder="Add city or region (e.g., Islamabad, Lahore, Remote)..."
                className={inputClass}
              />
              <button
                type="button"
                onClick={() =>
                  addTagItem('preferredHiringLocations', locationInput, () =>
                    setLocationInput('')
                  )
                }
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={recruitmentSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-60 sm:text-sm"
            >
              {recruitmentSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving Preferences...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Save Recruitment Preferences
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* ================================================================= */}
      {/* C. NOTIFICATIONS                                                  */}
      {/* ================================================================= */}
      <section
        id="employer-settings-notifications"
        aria-labelledby="employer-settings-notifications-heading"
        className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-soft sm:p-7"
      >
        <div className="flex items-start gap-3 border-b border-slate-100 pb-5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200/70">
            <Bell className="h-5 w-5" />
          </div>
          <div>
            <h2
              id="employer-settings-notifications-heading"
              className="font-display text-lg font-extrabold text-slate-900 sm:text-xl"
            >
              Notifications
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
              Choose which recruitment alerts and email updates you want to
              receive.
            </p>
          </div>
        </div>

        {notifError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{notifError}</span>
          </div>
        )}
        {notifSuccess && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{notifSuccess}</span>
          </div>
        )}

        <div className="mt-5 divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-slate-50/40">
          {(
            [
              {
                key: 'newApplicantAlerts' as const,
                title: 'New Applicant Notifications',
                description:
                  'Receive alerts immediately when a candidate applies to one of your published vacancies.',
              },
              {
                key: 'newCandidateRecommendations' as const,
                title: 'New Candidate Recommendations',
                description:
                  'Stay notified when newly matched, discoverable candidates fit your active vacancies.',
              },
              {
                key: 'applicationStatusUpdates' as const,
                title: 'Application Status Notifications',
                description:
                  'Track updates when applicants withdraw or when recruitment pipeline stages change.',
              },
              {
                key: 'interviewUpdates' as const,
                title: 'Interview & Recruitment Updates',
                description:
                  'Receive reminders and updates about scheduled candidate interviews and hiring milestones.',
              },
              {
                key: 'emailNotifications' as const,
                title: 'Email Notification Preferences',
                description:
                  'Send summaries of enabled recruitment alerts to your organization contact email.',
              },
            ] as const
          ).map((item) => {
            const checked = notificationPrefs[item.key];
            const isSaving = notifSavingKey === item.key;
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-4 px-4 py-4 sm:px-5"
              >
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-slate-900">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  aria-label={item.title}
                  disabled={isSaving}
                  onClick={() => handleToggleNotificationPref(item.key)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-60 ${
                    checked ? 'bg-indigo-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                      checked ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* ================================================================= */}
      {/* D. PRIVACY AND SECURITY                                           */}
      {/* ================================================================= */}
      <section
        id="employer-settings-privacy"
        aria-labelledby="employer-settings-privacy-heading"
        className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-soft sm:p-7"
      >
        <div className="flex items-start gap-3 border-b border-slate-100 pb-5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h2
              id="employer-settings-privacy-heading"
              className="font-display text-lg font-extrabold text-slate-900 sm:text-xl"
            >
              Privacy &amp; Security
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
              Manage your password, organization profile visibility, account
              security, and active session.
            </p>
          </div>
        </div>

        {/* Organization & Account Visibility */}
        <div className="mt-6 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-indigo-600" />
            <h3 className="font-display text-sm font-bold text-slate-900">
              Organization &amp; Account Visibility
            </h3>
          </div>

          {privacyError && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{privacyError}</span>
            </div>
          )}
          {privacySuccess && (
            <div
              role="status"
              className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{privacySuccess}</span>
            </div>
          )}

          <div className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="emp-profile-visibility"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Organization Profile Visibility
              </label>
              <select
                id="emp-profile-visibility"
                value={privacySettings.profileVisibility}
                disabled={privacySaving}
                onChange={(e) =>
                  handleUpdatePrivacy({
                    profileVisibility: e.target
                      .value as OrganizationProfileVisibility,
                  })
                }
                className={`${inputClass} max-w-md`}
              >
                <option value="public">
                  Public — Visible to all job seekers on Talent Bridge
                </option>
                <option value="applicants_only">
                  Applicants Only — Visible only to candidates who apply
                </option>
                <option value="private">
                  Private — Hidden from public organization listings
                </option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-slate-200/70 pt-4">
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-slate-900">
                  Show Recruiter Contact Details
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  Allow job seekers viewing your vacancies to see your contact
                  person name and business contact details.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={privacySettings.showRecruiterContact}
                aria-label="Show Recruiter Contact Details"
                disabled={privacySaving}
                onClick={() =>
                  handleUpdatePrivacy({
                    showRecruiterContact: !privacySettings.showRecruiterContact,
                  })
                }
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-60 ${
                  privacySettings.showRecruiterContact
                    ? 'bg-indigo-600'
                    : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                    privacySettings.showRecruiterContact
                      ? 'translate-x-5'
                      : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Change Password */}
        <div className="mt-6 rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-indigo-600" />
            <h3 className="font-display text-sm font-bold text-slate-900">
              Change Password
            </h3>
          </div>

          {!hasPasswordAuth ? (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <span>
                Your employer account uses Google Sign-In. Password management
                is handled through your Google account security settings.
              </span>
            </div>
          ) : (
            <form onSubmit={handleChangePassword} className="mt-4 space-y-4">
              {passwordError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{passwordError}</span>
                </div>
              )}
              {passwordSuccess && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{passwordSuccess}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="emp-current-password"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Current Password
                  </label>
                  <input placeholder="Enter your current password"
                    id="emp-current-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="emp-new-password"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    New Password
                  </label>
                  <input placeholder="At least 8 characters"
                    id="emp-new-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="emp-confirm-password"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Confirm New Password
                  </label>
                  <input placeholder="Re-enter your new password"
                    id="emp-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={passwordSaving}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-60 sm:text-sm"
                >
                  {passwordSaving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Updating Password...
                    </>
                  ) : (
                    <>
                      <KeyRound className="h-4 w-4" />
                      Update Password
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Session & Logout */}
        <div className="mt-6 flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:p-5">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900">
              Sign Out of Employer Workspace
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              End your current authenticated session on this browser and return
              to the Login screen.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setLogoutDialogOpen(true)}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-xs font-semibold text-rose-700 shadow-sm transition-colors hover:bg-rose-50 sm:text-sm"
          >
            <LogOut className="h-4 w-4" />
            Log Out
          </button>
        </div>
      </section>

      {/* Logout Confirmation Dialog */}
      {logoutDialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="emp-logout-dialog-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-elevated">
            <h3
              id="emp-logout-dialog-title"
              className="font-display text-lg font-extrabold text-slate-900"
            >
              Log out of Talent Bridge?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Your session will be cleared and you will need to sign in again to
              access your Employer Dashboard and vacancies.
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={loggingOut}
                onClick={() => setLogoutDialogOpen(false)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={loggingOut}
                onClick={handleConfirmLogout}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-rose-700 disabled:opacity-60 sm:text-sm"
              >
                {loggingOut ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Logging out...
                  </>
                ) : (
                  <>
                    <LogOut className="h-4 w-4" />
                    Confirm Log Out
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </EmployerShell>
  );
};

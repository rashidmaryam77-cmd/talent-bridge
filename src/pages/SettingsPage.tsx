import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Eye,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  Save,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { JobSeekerShell } from '../components/JobSeekerShell';
import { EMPLOYMENT_STATUS_OPTIONS } from '../data/jobSeekerProfileData';
import { changePasswordApi } from '../services/authService';
import {
  fetchNotificationPreferences,
  NotificationPreferences,
  updateNotificationPreferencesApi,
} from '../services/notificationsService';
import { AuthenticatedUser } from '../types/auth';
import {
  JobSeekerProfile,
  SeekerDestinationRoute,
  SeekerNavigationContext,
} from '../types/jobSeeker';

interface SettingsPageProps {
  user: AuthenticatedUser;
  profile: JobSeekerProfile;
  recommendedJobsCount?: number;
  applicationsCount?: number;
  onUpdateProfile: (nextProfile: JobSeekerProfile) => Promise<void>;
  onUpdateDiscoverability: (isDiscoverable: boolean) => Promise<void>;
  onDeleteProfileData: () => Promise<void>;
  onDeleteAccount: (
    confirmation: 'DELETE',
    currentPassword?: string
  ) => Promise<void>;
  onLogoutToLogin: () => Promise<void>;
  onNavigate: (
    route: SeekerDestinationRoute,
    context?: SeekerNavigationContext
  ) => void;
  onNavigateToLanding: () => void;
  onLogout: () => void;
}

const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  applicationStatusUpdates: true,
  newJobRecommendations: true,
  relevantJobAlerts: true,
  accountSecurityAlerts: true,
};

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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const SettingsPage: React.FC<SettingsPageProps> = ({
  user,
  profile,
  recommendedJobsCount = 0,
  applicationsCount = 0,
  onUpdateProfile,
  onUpdateDiscoverability,
  onDeleteProfileData,
  onDeleteAccount,
  onLogoutToLogin,
  onNavigate,
  onNavigateToLanding,
  onLogout,
}) => {
  // Section A: Account Management — Profile & Email Form
  const [accountForm, setAccountForm] = useState({
    fullName: profile.personal.fullName || user.fullName || '',
    email: profile.personal.email || user.email || '',
    phone: profile.personal.phone || '',
    location: profile.personal.location || '',
    headline: profile.personal.headline || '',
    currentJobTitle: profile.professional.currentJobTitle || '',
    employmentStatus:
      profile.professional.employmentStatus || EMPLOYMENT_STATUS_OPTIONS[0],
  });
  const [accountSaving, setAccountSaving] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [accountSuccess, setAccountSuccess] = useState<string | null>(null);

  // Section A & D: Change Password Form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  // Section C: Notification Preferences
  const [notificationPrefs, setNotificationPrefs] =
    useState<NotificationPreferences>(DEFAULT_NOTIFICATION_PREFS);
  const [notifLoading, setNotifLoading] = useState(true);
  const [notifSavingKey, setNotifSavingKey] = useState<
    keyof NotificationPreferences | null
  >(null);
  const [notifError, setNotifError] = useState<string | null>(null);
  const [notifSuccess, setNotifSuccess] = useState<string | null>(null);

  // Section D: Privacy & Security — Discoverability & Clear Profile & Delete Account
  const [discoverabilitySaving, setDiscoverabilitySaving] = useState(false);
  const [discoverabilityNotice, setDiscoverabilityNotice] = useState<
    string | null
  >(null);
  const [clearProfileDialogOpen, setClearProfileDialogOpen] = useState(false);
  const [clearingProfile, setClearingProfile] = useState(false);
  const [clearProfileError, setClearProfileError] = useState<string | null>(
    null
  );
  const [clearProfileSuccess, setClearProfileSuccess] = useState<string | null>(
    null
  );

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteAccountError, setDeleteAccountError] = useState<string | null>(
    null
  );

  // Section E: Session Management — Logout Confirmation
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Sync forms when backend profile hydrates or updates
  useEffect(() => {
    setAccountForm({
      fullName: profile.personal.fullName || user.fullName || '',
      email: profile.personal.email || user.email || '',
      phone: profile.personal.phone || '',
      location: profile.personal.location || '',
      headline: profile.personal.headline || '',
      currentJobTitle: profile.professional.currentJobTitle || '',
      employmentStatus:
        profile.professional.employmentStatus || EMPLOYMENT_STATUS_OPTIONS[0],
    });
  }, [profile, user.fullName, user.email]);

  // Load persisted notification preferences
  useEffect(() => {
    let cancelled = false;
    setNotifLoading(true);
    setNotifError(null);
    fetchNotificationPreferences()
      .then((prefs) => {
        if (!cancelled) setNotificationPrefs(prefs);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setNotifError(
            err instanceof Error
              ? err.message
              : 'Unable to load notification preferences.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setNotifLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user.userId]);

  const hasPasswordAuth = user.hasPassword !== false;

  const handleSaveAccountInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (accountSaving) return;
    setAccountError(null);
    setAccountSuccess(null);

    const trimmedName = accountForm.fullName.trim();
    const trimmedEmail = accountForm.email.trim();
    if (trimmedName.length < 2) {
      setAccountError('Full name must be at least 2 characters.');
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setAccountError('Please enter a valid email address.');
      return;
    }

    setAccountSaving(true);
    try {
      const updatedProfile: JobSeekerProfile = {
        ...profile,
        personal: {
          ...profile.personal,
          fullName: trimmedName,
          email: trimmedEmail,
          phone: accountForm.phone.trim(),
          location: accountForm.location.trim(),
          headline: accountForm.headline.trim(),
        },
        professional: {
          ...profile.professional,
          currentJobTitle: accountForm.currentJobTitle.trim(),
          employmentStatus: accountForm.employmentStatus,
        },
      };
      await onUpdateProfile(updatedProfile);
      setAccountSuccess('Account and profile details saved successfully.');
    } catch (err) {
      setAccountError(
        err instanceof Error
          ? err.message
          : 'Unable to save account details right now.'
      );
    } finally {
      setAccountSaving(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordSaving) return;
    setPasswordError(null);
    setPasswordSuccess(null);

    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    setPasswordSaving(true);
    try {
      await changePasswordApi(currentPassword, newPassword, confirmNewPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordSuccess('Password updated securely and audit logged.');
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : 'Unable to update password.'
      );
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleToggleNotificationPref = async (
    key: keyof NotificationPreferences
  ) => {
    if (notifSavingKey) return;
    setNotifError(null);
    setNotifSuccess(null);

    const previous = notificationPrefs;
    const nextValue = !previous[key];
    setNotificationPrefs({ ...previous, [key]: nextValue });
    setNotifSavingKey(key);

    try {
      const saved = await updateNotificationPreferencesApi({ [key]: nextValue });
      setNotificationPrefs(saved);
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

  const handleToggleDiscoverability = async () => {
    if (discoverabilitySaving) return;
    setDiscoverabilityNotice(null);
    setDiscoverabilitySaving(true);
    try {
      const next = !profile.isDiscoverable;
      await onUpdateDiscoverability(next);
      setDiscoverabilityNotice(
        next
          ? 'Your profile is now discoverable to employers for matching vacancies.'
          : 'Employer candidate discovery has been disabled for your profile.'
      );
    } catch (err) {
      setDiscoverabilityNotice(
        err instanceof Error
          ? err.message
          : 'Unable to update discoverability setting.'
      );
    } finally {
      setDiscoverabilitySaving(false);
    }
  };

  const handleConfirmClearProfile = async () => {
    if (clearingProfile) return;
    setClearProfileError(null);
    setClearProfileSuccess(null);
    setClearingProfile(true);
    try {
      await onDeleteProfileData();
      setClearProfileDialogOpen(false);
      setClearProfileSuccess(
        'Saved profile skills, education, experience, certifications, and preferences have been cleared.'
      );
    } catch (err) {
      setClearProfileError(
        err instanceof Error ? err.message : 'Unable to clear profile data.'
      );
    } finally {
      setClearingProfile(false);
    }
  };

  const handleConfirmDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deletingAccount) return;
    setDeleteAccountError(null);

    if (deleteConfirmText.trim() !== 'DELETE') {
      setDeleteAccountError('Please type DELETE in all caps to confirm.');
      return;
    }
    if (hasPasswordAuth && !deletePassword.trim()) {
      setDeleteAccountError('Please enter your current password to confirm.');
      return;
    }

    setDeletingAccount(true);
    try {
      await onDeleteAccount(
        'DELETE',
        hasPasswordAuth ? deletePassword : undefined
      );
      setDeleteDialogOpen(false);
    } catch (err) {
      setDeleteAccountError(
        err instanceof Error
          ? err.message
          : 'Unable to delete your account right now.'
      );
      setDeletingAccount(false);
    }
  };

  const handleConfirmLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await onLogoutToLogin();
    } finally {
      setLoggingOut(false);
      setLogoutDialogOpen(false);
    }
  };

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const inputClass =
    'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition-colors focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100';

  return (
    <JobSeekerShell
      activeRoute="settings"
      user={user}
      profile={profile}
      headerTitle="Account Settings"
      headerSubtitle="Manage your account details, notifications, privacy, security, and session"
      recommendedJobsCount={recommendedJobsCount}
      applicationsCount={applicationsCount}
      onNavigate={onNavigate}
      onNavigateToLanding={onNavigateToLanding}
      onLogout={onLogout}
    >
      {/* Section Jump Strip */}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <nav
          aria-label="Settings sections"
          className="flex flex-wrap items-center gap-1.5"
        >
          {[
            { id: 'settings-account', label: 'Account' },
            { id: 'settings-notifications', label: 'Notifications' },
            { id: 'settings-privacy', label: 'Privacy & Security' },
            { id: 'settings-session', label: 'Session' },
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

      {/* ================================================================= */}
      {/* A. ACCOUNT MANAGEMENT                                             */}
      {/* ================================================================= */}
      <section
        id="settings-account"
        aria-labelledby="settings-account-heading"
        className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-soft sm:p-7"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-5">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="settings-account-heading"
                className="font-display text-lg font-extrabold text-slate-900 sm:text-xl"
              >
                Account Management
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
                View your account details, update personal information and email
                address, and manage your password.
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
              {user.roleLabel}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-500">Registered Email</dt>
            <dd className="mt-1 truncate font-mono text-xs font-semibold text-slate-900">
              {user.email}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-500">Account Created</dt>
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

        {/* Edit Profile & Email Form */}
        <form onSubmit={handleSaveAccountInfo} className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Edit Profile &amp; Email Address
              </h3>
              <p className="text-xs text-slate-500">
                Changes sync directly with your Job Seeker profile and account
                credentials.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
            >
              Edit Education, Experience &amp; Skills
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {accountError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{accountError}</span>
            </div>
          )}
          {accountSuccess && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{accountSuccess}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-full-name"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Full Name *
              </label>
              <input placeholder="e.g., Sarah Ahmed"
                id="settings-full-name"
                type="text"
                required
                value={accountForm.fullName}
                onChange={(e) =>
                  setAccountForm((prev) => ({
                    ...prev,
                    fullName: e.target.value,
                  }))
                }
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="settings-email"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
              >
                <Mail className="h-3.5 w-3.5 text-slate-400" />
                Email Address *
              </label>
              <input placeholder="e.g., name@example.com"
                id="settings-email"
                type="email"
                required
                value={accountForm.email}
                onChange={(e) =>
                  setAccountForm((prev) => ({ ...prev, email: e.target.value }))
                }
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="settings-phone"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Phone Number
              </label>
              <input
                id="settings-phone"
                type="tel"
                placeholder="+92 300 1234567"
                value={accountForm.phone}
                onChange={(e) =>
                  setAccountForm((prev) => ({ ...prev, phone: e.target.value }))
                }
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="settings-location"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                City / Location
              </label>
              <input
                id="settings-location"
                type="text"
                placeholder="e.g., Islamabad, Pakistan"
                value={accountForm.location}
                onChange={(e) =>
                  setAccountForm((prev) => ({
                    ...prev,
                    location: e.target.value,
                  }))
                }
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="settings-job-title"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Current Job Title
              </label>
              <input
                id="settings-job-title"
                type="text"
                placeholder="e.g., Registered Nurse, Frontend Engineer"
                value={accountForm.currentJobTitle}
                onChange={(e) =>
                  setAccountForm((prev) => ({
                    ...prev,
                    currentJobTitle: e.target.value,
                  }))
                }
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="settings-employment-status"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Employment Status
              </label>
              <select
                id="settings-employment-status"
                value={accountForm.employmentStatus}
                onChange={(e) =>
                  setAccountForm((prev) => ({
                    ...prev,
                    employmentStatus: e.target.value,
                  }))
                }
                className={inputClass}
              >
                {EMPLOYMENT_STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="settings-headline"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Professional Headline
              </label>
              <input
                id="settings-headline"
                type="text"
                placeholder="Brief summary of your expertise and career focus"
                value={accountForm.headline}
                onChange={(e) =>
                  setAccountForm((prev) => ({
                    ...prev,
                    headline: e.target.value,
                  }))
                }
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={accountSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
            >
              {accountSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Save Account Details
                </>
              )}
            </button>
          </div>
        </form>

        {/* Change Password Subsection */}
        <div
          id="settings-password"
          className="mt-7 border-t border-slate-100 pt-6"
        >
          <div className="flex items-start gap-2.5">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Change Password
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                {hasPasswordAuth
                  ? 'Update your password with bcrypt hashing and security audit logging.'
                  : 'Your account uses Google Sign-In and does not have a local password.'}
              </p>
            </div>
          </div>

          {hasPasswordAuth && (
            <>
              {passwordError && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{passwordError}</span>
                </div>
              )}
              {passwordSuccess && (
                <div
                  role="status"
                  className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{passwordSuccess}</span>
                </div>
              )}

              <form
                onSubmit={handleSavePassword}
                className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3"
              >
                <div>
                  <label
                    htmlFor="settings-current-password"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Current Password *
                  </label>
                  <input placeholder="Enter your current password"
                    id="settings-current-password"
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="settings-new-password"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    New Password *
                  </label>
                  <input
                    id="settings-new-password"
                    type="password"
                    required
                    minLength={8}
                    placeholder="At least 8 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="settings-confirm-password"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Confirm New Password *
                  </label>
                  <input placeholder="Re-enter your new password"
                    id="settings-confirm-password"
                    type="password"
                    required
                    minLength={8}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div className="flex justify-end sm:col-span-3">
                  <button
                    type="submit"
                    disabled={passwordSaving}
                    className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-semibold text-indigo-700 shadow-sm transition-colors hover:bg-indigo-100 disabled:opacity-60 sm:text-sm"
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
            </>
          )}
        </div>
      </section>

      {/* ================================================================= */}
      {/* B. NOTIFICATIONS                                                  */}
      {/* ================================================================= */}
      <section
        id="settings-notifications"
        aria-labelledby="settings-notifications-heading"
        className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-soft sm:p-7"
      >
        <div className="flex items-start gap-3 border-b border-slate-100 pb-5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-violet-50 text-violet-600 ring-1 ring-violet-200/70">
            <Bell className="h-5 w-5" />
          </div>
          <div>
            <h2
              id="settings-notifications-heading"
              className="font-display text-lg font-extrabold text-slate-900 sm:text-xl"
            >
              Notification Preferences
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
              Choose which platform notifications you want to receive. Changes
              are saved immediately to your account.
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

        {notifLoading ? (
          <div className="mt-5 flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
            Loading your notification preferences...
          </div>
        ) : (
          <div className="mt-5 divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-slate-50/40">
            {(
              [
                {
                  key: 'applicationStatusUpdates' as const,
                  title: 'Job Application Status Updates',
                  description:
                    'Receive in-app notifications when an employer updates your application stage or schedules an interview.',
                },
                {
                  key: 'newJobRecommendations' as const,
                  title: 'New Job Recommendations',
                  description:
                    'Stay informed when new vacancies match your uploaded CV and career profile.',
                },
                {
                  key: 'relevantJobAlerts' as const,
                  title: 'Relevant Job Alerts',
                  description:
                    'Receive alerts for newly posted opportunities in your preferred job categories and locations.',
                },
                {
                  key: 'accountSecurityAlerts' as const,
                  title: 'Important Account-Related Notifications',
                  description:
                    'Notifications regarding password changes, profile updates, and account security activity.',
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
        )}
      </section>

      {/* ================================================================= */}
      {/* D. PRIVACY AND SECURITY                                           */}
      {/* ================================================================= */}
      <section
        id="settings-privacy"
        aria-labelledby="settings-privacy-heading"
        className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-soft sm:p-7"
      >
        <div className="flex items-start gap-3 border-b border-slate-100 pb-5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h2
              id="settings-privacy-heading"
              className="font-display text-lg font-extrabold text-slate-900 sm:text-xl"
            >
              Privacy &amp; Security
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
              Control your profile visibility, review security protections, and
              manage permanent data deletion.
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-4">
          {/* Employer Candidate Discoverability */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <Eye className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
              <div>
                <p className="font-display text-sm font-bold text-slate-900">
                  Employer Candidate Discovery
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                  Allow verified employers to discover your profile when
                  searching for candidates matched to open vacancies.
                </p>
                {discoverabilityNotice && (
                  <p className="mt-1.5 text-xs font-semibold text-indigo-700">
                    {discoverabilityNotice}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={profile.isDiscoverable === true}
              aria-label="Employer Candidate Discovery"
              disabled={discoverabilitySaving}
              onClick={handleToggleDiscoverability}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer self-start rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-60 sm:self-center ${
                profile.isDiscoverable ? 'bg-indigo-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                  profile.isDiscoverable ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Account Security Overview */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 text-xs sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5 text-indigo-950">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <div>
                <p className="font-bold">Active Account Protections</p>
                <p className="mt-0.5 text-indigo-900/80">
                  Protected with HTTP-only session cookies, CSRF protection,
                  bcrypt password hashing, and role-based access enforcement.
                </p>
              </div>
            </div>
            {hasPasswordAuth && (
              <button
                type="button"
                onClick={() => scrollToSection('settings-password')}
                className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 shadow-sm transition-colors hover:bg-indigo-50 sm:self-center"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Change Password
              </button>
            )}
          </div>

          {/* Clear Profile Data */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4 sm:flex-row sm:items-center">
            <div>
              <p className="font-display text-sm font-bold text-slate-900">
                Clear Saved Profile Details
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Remove your saved skills, education, experience, certifications,
                and preferences while keeping your login account active.
              </p>
              {clearProfileSuccess && (
                <p className="mt-1.5 text-xs font-semibold text-emerald-700">
                  {clearProfileSuccess}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setClearProfileError(null);
                setClearProfileDialogOpen(true);
              }}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 shadow-sm transition-colors hover:bg-amber-100/70 sm:self-center"
            >
              Clear Profile Data
            </button>
          </div>

          {/* Danger Zone: Delete Account */}
          <div className="rounded-2xl border-2 border-rose-200 bg-rose-50/60 p-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700 ring-1 ring-rose-200">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <div>
                  <span className="inline-block rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold tracking-wider text-rose-800 uppercase">
                    Danger Zone — Permanent Action
                  </span>
                  <h3 className="mt-1 font-display text-sm font-extrabold text-rose-950">
                    Delete Account Permanently
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-rose-900/85">
                    Permanently deletes your TalentBridge AI account, profile
                    information, uploaded CV file, job matches, saved jobs,
                    applications, and notifications. This action cannot be
                    undone.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setDeleteConfirmText('');
                  setDeletePassword('');
                  setDeleteAccountError(null);
                  setDeleteDialogOpen(true);
                }}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2 sm:self-center sm:text-sm"
              >
                <Trash2 className="h-4 w-4" />
                Delete Account
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* E. SESSION MANAGEMENT                                             */}
      {/* ================================================================= */}
      <section
        id="settings-session"
        aria-labelledby="settings-session-heading"
        className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-soft sm:p-7"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 ring-1 ring-slate-200">
              <LogOut className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="settings-session-heading"
                className="font-display text-lg font-extrabold text-slate-900 sm:text-xl"
              >
                Session Management
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
                Currently signed in as{' '}
                <span className="font-semibold text-slate-900">
                  {user.email}
                </span>
                . Logging out clears your authentication session and redirects
                you to the Login page.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setLogoutDialogOpen(true)}
            className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-rose-200 bg-rose-50 px-5 py-2.5 text-xs font-semibold text-rose-700 shadow-sm transition-colors hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2 sm:self-center sm:text-sm"
          >
            <LogOut className="h-4 w-4" />
            Log Out
          </button>
        </div>
      </section>

      {/* ================================================================= */}
      {/* MODAL: CLEAR PROFILE DATA CONFIRMATION                            */}
      {/* ================================================================= */}
      {clearProfileDialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-profile-dialog-title"
          onClick={() => !clearingProfile && setClearProfileDialogOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-200">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <h3
                  id="clear-profile-dialog-title"
                  className="font-display text-lg font-extrabold text-slate-900"
                >
                  Clear Profile Data?
                </h3>
              </div>
              <button
                type="button"
                disabled={clearingProfile}
                onClick={() => setClearProfileDialogOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              This will clear your saved skills, education, work experience,
              certifications, and job preferences. Your account login and
              existing applications will remain intact.
            </p>

            {clearProfileError && (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
              >
                {clearProfileError}
              </div>
            )}

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={clearingProfile}
                onClick={() => setClearProfileDialogOpen(false)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={clearingProfile}
                onClick={handleConfirmClearProfile}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
              >
                {clearingProfile ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Clearing...
                  </>
                ) : (
                  'Clear Profile Data'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL: DELETE ACCOUNT CONFIRMATION                                */}
      {/* ================================================================= */}
      {deleteDialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-dialog-title"
          onClick={() => !deletingAccount && setDeleteDialogOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-rose-200 bg-white p-6 shadow-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-700 ring-1 ring-rose-200">
                  <Trash2 className="h-5 w-5" />
                </div>
                <h3
                  id="delete-account-dialog-title"
                  className="font-display text-lg font-extrabold text-rose-950"
                >
                  Permanently Delete Account
                </h3>
              </div>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setDeleteDialogOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close delete account dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs leading-relaxed text-rose-900">
              <strong>Warning: This action is permanent and irreversible.</strong>{' '}
              Your account ({user.email}), profile details, uploaded CV,
              applications, saved jobs, match history, and notifications will be
              permanently removed.
            </div>

            <form onSubmit={handleConfirmDeleteAccount} className="mt-4 space-y-3.5">
              {deleteAccountError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{deleteAccountError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="delete-confirm-phrase"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Type <span className="font-mono font-bold text-rose-700">DELETE</span> to confirm *
                </label>
                <input
                  id="delete-confirm-phrase"
                  type="text"
                  required
                  placeholder="DELETE"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  className={inputClass}
                />
              </div>

              {hasPasswordAuth && (
                <div>
                  <label
                    htmlFor="delete-confirm-password"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Enter Your Current Password *
                  </label>
                  <input placeholder="Enter your password to confirm"
                    id="delete-confirm-password"
                    type="password"
                    required
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    className={inputClass}
                  />
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => setDeleteDialogOpen(false)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deletingAccount || deleteConfirmText.trim() !== 'DELETE'}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {deletingAccount ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Deleting Account...
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-3.5 w-3.5" />
                      Permanently Delete
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL: LOG OUT CONFIRMATION                                       */}
      {/* ================================================================= */}
      {logoutDialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-dialog-title"
          onClick={() => !loggingOut && setLogoutDialogOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-rose-200">
                  <LogOut className="h-5 w-5" />
                </div>
                <h3
                  id="logout-dialog-title"
                  className="font-display text-lg font-extrabold text-slate-900"
                >
                  Confirm Log Out
                </h3>
              </div>
              <button
                type="button"
                disabled={loggingOut}
                onClick={() => setLogoutDialogOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close logout dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Are you sure you want to log out of{' '}
              <strong className="text-slate-900">{user.email}</strong>? You will
              be redirected to the Login page and must sign in again to access
              protected screens.
            </p>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={loggingOut}
                onClick={() => setLogoutDialogOpen(false)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={loggingOut}
                onClick={handleConfirmLogout}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-rose-700 disabled:opacity-60"
              >
                {loggingOut ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Logging Out...
                  </>
                ) : (
                  <>
                    <LogOut className="h-3.5 w-3.5" />
                    Log Out
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </JobSeekerShell>
  );
};

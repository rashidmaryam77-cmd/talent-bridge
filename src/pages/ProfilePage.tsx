import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Briefcase,
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  Compass,
  DollarSign,
  Edit3,
  FileText,
  GraduationCap,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { JobSeekerShell } from '../components/JobSeekerShell';
import {
  calculateProfileCompleteness,
  EMPLOYMENT_STATUS_OPTIONS,
  formatYearMonth,
  getUserInitials,
  JOB_TYPE_OPTIONS,
  SUGGESTED_SKILLS,
} from '../data/jobSeekerProfileData';
import { ApiError } from '../services/api';
import { useProfessionalFields } from '../services/professionalFieldsService';
import { AuthenticatedUser } from '../types/auth';
import {
  CertificationEntry,
  EducationEntry,
  JobSeekerProfile,
  SeekerDestinationRoute,
  SeekerNavigationContext,
  WorkExperienceEntry,
} from '../types/jobSeeker';

interface ProfilePageProps {
  user: AuthenticatedUser;
  profile: JobSeekerProfile;
  recommendedJobsCount?: number;
  applicationsCount?: number;
  onUpdateProfile: (nextProfile: JobSeekerProfile) => Promise<void> | void;
  onUpdateDiscoverability: (isDiscoverable: boolean) => Promise<void>;
  onNavigate: (
    route: SeekerDestinationRoute,
    context?: SeekerNavigationContext
  ) => void;
  onNavigateToLanding: () => void;
  onLogout: () => void;
}

type ValidationErrors = Record<string, string>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d][\d\s\-()]{6,22}$/;
const YEAR_REGEX = /^(19\d{2}|20\d{2})$/;

const cloneProfile = (source: JobSeekerProfile): JobSeekerProfile => ({
  isDiscoverable: source.isDiscoverable === true,
  personal: { ...source.personal },
  professional: { ...source.professional },
  education: source.education.map((entry) => ({ ...entry })),
  experience: source.experience.map((entry) => ({ ...entry })),
  skills: [...source.skills],
  certifications: source.certifications.map((entry) => ({ ...entry })),
  preferences: { ...source.preferences },
});

const createId = (prefix: string): string =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

export const ProfilePage: React.FC<ProfilePageProps> = ({
  user,
  profile,
  recommendedJobsCount,
  applicationsCount,
  onUpdateProfile,
  onUpdateDiscoverability,
  onNavigate,
  onNavigateToLanding,
  onLogout,
}) => {
  const fieldCatalog = useProfessionalFields();
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<JobSeekerProfile>(() =>
    cloneProfile(profile)
  );
  const [skillInput, setSkillInput] = useState('');
  const [skillHintError, setSkillHintError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [discoverabilityError, setDiscoverabilityError] = useState<string | null>(null);
  const [isUpdatingDiscoverability, setIsUpdatingDiscoverability] = useState(false);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(
    null
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync draft with incoming saved profile when not actively editing
  useEffect(() => {
    if (!isEditing) {
      setDraft(cloneProfile(profile));
    }
  }, [profile, isEditing]);

  const displayedProfile = isEditing ? draft : profile;
  const completeness = useMemo(
    () => calculateProfileCompleteness(displayedProfile),
    [displayedProfile]
  );

  const availableSuggestedSkills = useMemo(
    () =>
      SUGGESTED_SKILLS.filter(
        (suggested) =>
          !draft.skills.some(
            (existing) => existing.toLowerCase() === suggested.toLowerCase()
          )
      ),
    [draft.skills]
  );

  const clearFieldError = (key: string) => {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleStartEditing = (sectionId?: string) => {
    setDraft(cloneProfile(profile));
    setErrors({});
    setSkillInput('');
    setSkillHintError(null);
    setAvatarError(null);
    setSaveSuccessMessage(null);
    setIsEditing(true);

    if (sectionId) {
      window.setTimeout(() => {
        const el = document.getElementById(sectionId);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  };

  const handleCancelEditing = () => {
    setDraft(cloneProfile(profile));
    setErrors({});
    setSkillInput('');
    setSkillHintError(null);
    setAvatarError(null);
    setIsEditing(false);
  };

  const handleDiscoverabilityChange = async () => {
    setDiscoverabilityError(null);
    setSaveSuccessMessage(null);
    setIsUpdatingDiscoverability(true);
    try {
      await onUpdateDiscoverability(!profile.isDiscoverable);
      setSaveSuccessMessage(
        !profile.isDiscoverable
          ? 'Your discoverability setting is enabled.'
          : 'Your discoverability setting is disabled.'
      );
    } catch (error) {
      setDiscoverabilityError(
        error instanceof ApiError
          ? error.message
          : 'Unable to update discoverability. Please try again.'
      );
    } finally {
      setIsUpdatingDiscoverability(false);
    }
  };

  const validateProfile = (candidate: JobSeekerProfile): ValidationErrors => {
    const nextErrors: ValidationErrors = {};

    // 1. Personal Information
    if (!candidate.personal.fullName.trim()) {
      nextErrors['personal.fullName'] = 'Full name is required.';
    } else if (candidate.personal.fullName.trim().length < 2) {
      nextErrors['personal.fullName'] =
        'Full name must be at least 2 characters.';
    }

    if (!candidate.personal.email.trim()) {
      nextErrors['personal.email'] = 'Email address is required.';
    } else if (!EMAIL_REGEX.test(candidate.personal.email.trim())) {
      nextErrors['personal.email'] =
        'Please enter a valid email address (e.g., name@domain.com).';
    }

    if (!candidate.personal.phone.trim()) {
      nextErrors['personal.phone'] = 'Phone number is required.';
    } else if (!PHONE_REGEX.test(candidate.personal.phone.trim())) {
      nextErrors['personal.phone'] =
        'Please enter a valid phone number (e.g., +92 300 5128490).';
    }

    if (!candidate.personal.location.trim()) {
      nextErrors['personal.location'] = 'Location is required.';
    }

    if (!candidate.personal.headline.trim()) {
      nextErrors['personal.headline'] = 'Professional headline is required.';
    }

    // 2. Professional Information
    if (!candidate.professional.currentJobTitle.trim()) {
      nextErrors['professional.currentJobTitle'] =
        'Current job title is required.';
    }

    if (!candidate.professional.professionalField.trim()) {
      nextErrors['professional.professionalField'] =
        'Please select a professional field.';
    }

    if (!candidate.professional.yearsOfExperience.trim()) {
      nextErrors['professional.yearsOfExperience'] =
        'Years of experience is required.';
    } else {
      const yearsNum = Number(candidate.professional.yearsOfExperience);
      if (Number.isNaN(yearsNum) || yearsNum < 0 || yearsNum > 60) {
        nextErrors['professional.yearsOfExperience'] =
          'Enter a valid number of years between 0 and 60.';
      }
    }

    if (!candidate.professional.employmentStatus.trim()) {
      nextErrors['professional.employmentStatus'] =
        'Please select your employment status.';
    }

    if (!candidate.professional.preferredJobType.trim()) {
      nextErrors['professional.preferredJobType'] =
        'Please select a preferred job type.';
    }

    // 3. Education
    candidate.education.forEach((edu, index) => {
      if (!edu.degree.trim()) {
        nextErrors[`education.${index}.degree`] = 'Degree is required.';
      }
      if (!edu.institution.trim()) {
        nextErrors[`education.${index}.institution`] =
          'Institution name is required.';
      }
      if (!edu.fieldOfStudy.trim()) {
        nextErrors[`education.${index}.fieldOfStudy`] =
          'Field of study is required.';
      }
      if (!edu.graduationYear.trim()) {
        nextErrors[`education.${index}.graduationYear`] =
          'Graduation year is required.';
      } else if (!YEAR_REGEX.test(edu.graduationYear.trim())) {
        nextErrors[`education.${index}.graduationYear`] =
          'Enter a 4-digit year (e.g., 2023).';
      }
    });

    // 4. Work Experience
    candidate.experience.forEach((exp, index) => {
      if (!exp.jobTitle.trim()) {
        nextErrors[`experience.${index}.jobTitle`] = 'Job title is required.';
      }
      if (!exp.organization.trim()) {
        nextErrors[`experience.${index}.organization`] =
          'Organization name is required.';
      }
      if (!exp.startDate.trim()) {
        nextErrors[`experience.${index}.startDate`] = 'Start date is required.';
      }
      if (!exp.isCurrent && !exp.endDate.trim()) {
        nextErrors[`experience.${index}.endDate`] =
          'End date is required unless currently working here.';
      } else if (
        !exp.isCurrent &&
        exp.startDate.trim() &&
        exp.endDate.trim() &&
        exp.endDate < exp.startDate
      ) {
        nextErrors[`experience.${index}.endDate`] =
          'End date cannot be earlier than start date.';
      }
      if (!exp.responsibilities.trim()) {
        nextErrors[`experience.${index}.responsibilities`] =
          'Please describe your key responsibilities.';
      }
    });

    // 5. Skills
    if (candidate.skills.length === 0) {
      nextErrors.skills =
        'Add at least one professional skill to enable AI opportunity matching.';
    }

    // 6. Certifications
    candidate.certifications.forEach((cert, index) => {
      if (!cert.name.trim()) {
        nextErrors[`certifications.${index}.name`] =
          'Certification name is required.';
      }
      if (!cert.issuingOrganization.trim()) {
        nextErrors[`certifications.${index}.issuingOrganization`] =
          'Issuing organization is required.';
      }
      if (!cert.issueDate.trim()) {
        nextErrors[`certifications.${index}.issueDate`] =
          'Issue date is required.';
      }
    });

    // 7. Job Preferences
    if (!candidate.preferences.preferredLocation.trim()) {
      nextErrors['preferences.preferredLocation'] =
        'Preferred location is required.';
    }
    if (!candidate.preferences.preferredField.trim()) {
      nextErrors['preferences.preferredField'] =
        'Preferred professional field is required.';
    }
    if (!candidate.preferences.preferredEmploymentType.trim()) {
      nextErrors['preferences.preferredEmploymentType'] =
        'Preferred employment type is required.';
    }

    return nextErrors;
  };

  const handleSaveProfile = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (isSaving) return;

    const validationErrors = validateProfile(draft);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setSaveSuccessMessage(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setErrors({});
    setSaveError(null);
    setSaveSuccessMessage(null);
    setIsSaving(true);

    const sanitized: JobSeekerProfile = {
      isDiscoverable: profile.isDiscoverable === true,
      personal: {
        ...draft.personal,
        fullName: draft.personal.fullName.trim(),
        email: draft.personal.email.trim(),
        phone: draft.personal.phone.trim(),
        location: draft.personal.location.trim(),
        headline: draft.personal.headline.trim(),
      },
      professional: {
        ...draft.professional,
        currentJobTitle: draft.professional.currentJobTitle.trim(),
        yearsOfExperience: draft.professional.yearsOfExperience.trim(),
      },
      education: draft.education.map((edu) => ({
        ...edu,
        degree: edu.degree.trim(),
        institution: edu.institution.trim(),
        fieldOfStudy: edu.fieldOfStudy.trim(),
        graduationYear: edu.graduationYear.trim(),
      })),
      experience: draft.experience.map((exp) => ({
        ...exp,
        jobTitle: exp.jobTitle.trim(),
        organization: exp.organization.trim(),
        endDate: exp.isCurrent ? '' : exp.endDate.trim(),
        responsibilities: exp.responsibilities.trim(),
      })),
      skills: draft.skills.map((s) => s.trim()).filter(Boolean),
      certifications: draft.certifications.map((cert) => ({
        ...cert,
        name: cert.name.trim(),
        issuingOrganization: cert.issuingOrganization.trim(),
      })),
      preferences: {
        ...draft.preferences,
        preferredLocation: draft.preferences.preferredLocation.trim(),
        expectedSalary: draft.preferences.expectedSalary.trim(),
      },
    };

    try {
      await onUpdateProfile(sanitized);
      setDraft(cloneProfile(sanitized));
      setIsEditing(false);
      setSaveSuccessMessage(
        'Profile changes saved to the database. Your updated qualifications are now synced across your Dashboard, CV workspace, and AI matching profile.'
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Unable to save profile changes. Please try again.';
      setSaveError(message);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsSaving(false);
    }
  };

  // Avatar file preview upload
  const handleAvatarFileChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setAvatarError('Please select a valid image file (PNG, JPG, or WebP).');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setAvatarError('Profile image must be smaller than 2 MB.');
      return;
    }

    setAvatarError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraft((prev) => ({
          ...prev,
          personal: { ...prev.personal, avatarDataUrl: reader.result as string },
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  // Education CRUD
  const handleAddEducation = () => {
    const newEntry: EducationEntry = {
      id: createId('edu'),
      degree: '',
      institution: '',
      fieldOfStudy: '',
      graduationYear: '',
    };
    setDraft((prev) => ({
      ...prev,
      education: [...prev.education, newEntry],
    }));
  };

  const handleUpdateEducation = (
    index: number,
    field: keyof EducationEntry,
    value: string
  ) => {
    setDraft((prev) => ({
      ...prev,
      education: prev.education.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item
      ),
    }));
    clearFieldError(`education.${index}.${field}`);
  };

  const handleRemoveEducation = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      education: prev.education.filter((item) => item.id !== id),
    }));
    setErrors((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((key) => {
        if (key.startsWith('education.')) delete next[key];
      });
      return next;
    });
  };

  // Work Experience CRUD
  const handleAddExperience = () => {
    const newEntry: WorkExperienceEntry = {
      id: createId('exp'),
      jobTitle: '',
      organization: '',
      startDate: '',
      endDate: '',
      isCurrent: false,
      responsibilities: '',
    };
    setDraft((prev) => ({
      ...prev,
      experience: [...prev.experience, newEntry],
    }));
  };

  const handleUpdateExperience = <K extends keyof WorkExperienceEntry>(
    index: number,
    field: K,
    value: WorkExperienceEntry[K]
  ) => {
    setDraft((prev) => ({
      ...prev,
      experience: prev.experience.map((item, idx) => {
        if (idx !== index) return item;
        const updated = { ...item, [field]: value };
        if (field === 'isCurrent' && value === true) {
          updated.endDate = '';
        }
        return updated;
      }),
    }));
    clearFieldError(`experience.${index}.${String(field)}`);
    if (field === 'isCurrent') {
      clearFieldError(`experience.${index}.endDate`);
    }
  };

  const handleRemoveExperience = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      experience: prev.experience.filter((item) => item.id !== id),
    }));
    setErrors((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((key) => {
        if (key.startsWith('experience.')) delete next[key];
      });
      return next;
    });
  };

  // Skills CRUD
  const handleAddSkill = (rawSkill?: string) => {
    const candidateSkill = (rawSkill ?? skillInput).trim();
    if (!candidateSkill) {
      setSkillHintError('Enter a skill name before clicking Add.');
      return;
    }

    const exists = draft.skills.some(
      (existing) => existing.toLowerCase() === candidateSkill.toLowerCase()
    );
    if (exists) {
      setSkillHintError(`"${candidateSkill}" is already listed in your skills.`);
      return;
    }

    setDraft((prev) => ({
      ...prev,
      skills: [...prev.skills, candidateSkill],
    }));
    if (!rawSkill) {
      setSkillInput('');
    }
    setSkillHintError(null);
    clearFieldError('skills');
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setDraft((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s !== skillToRemove),
    }));
  };

  // Certifications CRUD
  const handleAddCertification = () => {
    const newEntry: CertificationEntry = {
      id: createId('cert'),
      name: '',
      issuingOrganization: '',
      issueDate: '',
    };
    setDraft((prev) => ({
      ...prev,
      certifications: [...prev.certifications, newEntry],
    }));
  };

  const handleUpdateCertification = (
    index: number,
    field: keyof CertificationEntry,
    value: string
  ) => {
    setDraft((prev) => ({
      ...prev,
      certifications: prev.certifications.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item
      ),
    }));
    clearFieldError(`certifications.${index}.${field}`);
  };

  const handleRemoveCertification = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      certifications: prev.certifications.filter((item) => item.id !== id),
    }));
    setErrors((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((key) => {
        if (key.startsWith('certifications.')) delete next[key];
      });
      return next;
    });
  };

  const inputClass = (hasError: boolean) =>
    `w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 ${
      hasError
        ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
        : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
    }`;

  const errorCount = Object.keys(errors).length;

  return (
    <JobSeekerShell
      activeRoute="profile"
      user={user}
      profile={profile}
      headerTitle="My Profile"
      headerSubtitle={`${displayedProfile.professional.currentJobTitle || 'Job Seeker'} • ${displayedProfile.personal.location || 'Manage your professional credentials'}`}
      recommendedJobsCount={recommendedJobsCount}
      applicationsCount={applicationsCount}
      onNavigate={onNavigate}
      onNavigateToLanding={onNavigateToLanding}
      onLogout={onLogout}
    >
      {/* Top Quick Navigation & Edit/Save Action Bar */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('overview')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:border-slate-300 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </button>

          <button
            type="button"
            onClick={() => onNavigate('cv')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:border-indigo-200 hover:bg-indigo-50/50 hover:text-indigo-700"
          >
            <FileText className="h-3.5 w-3.5 text-indigo-600" />
            My CV
          </button>

          <button
            type="button"
            onClick={() => onNavigate('recommended-jobs')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:border-indigo-200 hover:bg-indigo-50/50 hover:text-indigo-700"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            Recommended Jobs
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          {isEditing ? (
            <>
              <button
                type="button"
                onClick={handleCancelEditing}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-50 sm:text-sm"
              >
                <X className="h-4 w-4" />
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleSaveProfile()}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-70 sm:text-sm"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Save Changes
                  </>
                )}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => handleStartEditing()}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
            >
              <Edit3 className="h-4 w-4" />
              Edit Profile
            </button>
          )}
        </div>
      </div>

      {/* Success Notification */}
      {saveSuccessMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-3.5 text-sm text-emerald-900 shadow-sm"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <span className="text-xs leading-relaxed font-medium sm:text-sm">
              {saveSuccessMessage}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSaveSuccessMessage(null)}
            className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
            aria-label="Dismiss success notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* API Save Error Notification */}
      {saveError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3.5 text-sm text-red-900 shadow-sm"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <span className="text-xs leading-relaxed font-medium sm:text-sm">
              {saveError}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSaveError(null)}
            className="rounded-lg p-1 text-red-700 hover:bg-red-100"
            aria-label="Dismiss save error"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <section
        aria-labelledby="discoverability-heading"
        className="flex flex-col gap-4 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="max-w-2xl">
          <h2 id="discoverability-heading" className="font-display text-base font-bold text-slate-900">
            Employer discoverability
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
            When enabled, employers can see limited professional profile information in candidate recommendations. Your contact details and CV are not shown there. This setting is off until you choose to enable it.
          </p>
          {discoverabilityError && (
            <p role="alert" className="mt-2 text-xs font-medium text-red-700">
              {discoverabilityError}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className="text-xs font-semibold text-slate-700">
            {profile.isDiscoverable ? 'Enabled' : 'Disabled'}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={profile.isDiscoverable}
            aria-label="Allow employers to discover my professional profile"
            disabled={isUpdatingDiscoverability}
            onClick={() => void handleDiscoverabilityChange()}
            className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors disabled:cursor-wait disabled:opacity-60 ${profile.isDiscoverable ? 'bg-indigo-600' : 'bg-slate-300'}`}
          >
            <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${profile.isDiscoverable ? 'translate-x-6' : 'translate-x-1'}`} />
          </button>
        </div>
      </section>

      {/* Validation Error Summary */}
      {errorCount > 0 && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3.5 text-xs leading-relaxed text-red-900 shadow-sm sm:text-sm"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <div>
            <p className="font-bold">
              Please fix {errorCount} validation{' '}
              {errorCount === 1 ? 'issue' : 'issues'} before saving your
              profile.
            </p>
            <p className="mt-0.5 text-xs text-red-700">
              Fields highlighted in red require valid entries.
            </p>
          </div>
        </div>
      )}

      {/* Profile Completeness Indicator Card */}
      <section
        aria-labelledby="profile-completeness-heading"
        className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6"
      >
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200/70">
                <Sparkles className="h-3.5 w-3.5" />
                Profile Completeness
              </span>
              <span className="font-mono text-sm font-bold text-indigo-700">
                {completeness.percentage}% Complete
              </span>
              <span className="text-xs text-slate-500">
                ({completeness.completedCount} of {completeness.totalCount}{' '}
                profile signals)
              </span>
            </div>

            <h2
              id="profile-completeness-heading"
              className="mt-2 font-display text-base font-bold text-slate-900 sm:text-lg"
            >
              {completeness.percentage === 100
                ? 'Your professional profile is complete and ready for AI matching'
                : 'Keep your profile complete for accurate AI eligibility & match scores'}
            </h2>

            <div className="mt-3 max-w-2xl">
              <div
                role="progressbar"
                aria-valuenow={completeness.percentage}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Profile completeness"
                className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-blue-600 to-violet-600 transition-all duration-500"
                  style={{ width: `${completeness.percentage}%` }}
                />
              </div>
            </div>

            {completeness.missingItems.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {completeness.missingItems.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200/80 bg-amber-50/70 px-2.5 py-1 text-xs font-medium text-amber-900"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                    {item}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50/60 px-3.5 py-2.5 text-xs text-indigo-900 lg:max-w-xs">
            <ShieldCheck className="h-4 w-4 shrink-0 text-indigo-600" />
            <span>
              Structured profile data is reused by CV extraction &amp;
              explainable job matching.
            </span>
          </div>
        </div>
      </section>

      {/* MAIN PROFILE FORM / VIEW SECTIONS */}
      <form onSubmit={handleSaveProfile} noValidate className="space-y-6">
        {/* SECTION 1 — PERSONAL INFORMATION */}
        <section
          id="section-personal"
          aria-labelledby="heading-personal"
          className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <User className="h-4 w-4" />
              </div>
              <div>
                <h2
                  id="heading-personal"
                  className="font-display text-base font-bold text-slate-900 sm:text-lg"
                >
                  1. Personal Information
                </h2>
                <p className="text-xs text-slate-500">
                  Identity, contact details, headline, and profile photo
                </p>
              </div>
            </div>

            {!isEditing && (
              <button
                type="button"
                onClick={() => handleStartEditing('section-personal')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
              >
                Edit
              </button>
            )}
          </div>

          {/* Avatar Row */}
          <div className="mt-5 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            {displayedProfile.personal.avatarDataUrl ? (
              <img
                src={displayedProfile.personal.avatarDataUrl}
                alt={displayedProfile.personal.fullName}
                className="h-20 w-20 rounded-2xl object-cover shadow-sm ring-2 ring-indigo-100"
              />
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-600 font-display text-2xl font-bold text-white shadow-sm">
                {getUserInitials(displayedProfile.personal.fullName)}
              </div>
            )}

            <div className="min-w-0 flex-1">
              {!isEditing ? (
                <>
                  <h3 className="font-display text-xl font-extrabold text-slate-900">
                    {displayedProfile.personal.fullName}
                  </h3>
                  <p className="mt-0.5 text-sm font-medium text-indigo-700">
                    {displayedProfile.personal.headline}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 text-slate-400" />
                      {displayedProfile.personal.email}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      {displayedProfile.personal.phone}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      {displayedProfile.personal.location}
                    </span>
                  </div>
                </>
              ) : (
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    Profile Picture / Avatar
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Upload a PNG, JPG, or WebP photo (max 2 MB), or keep your
                    initials avatar.
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarFileChange}
                      className="hidden"
                      aria-label="Upload profile photo"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
                    >
                      <Camera className="h-3.5 w-3.5 text-indigo-600" />
                      {draft.personal.avatarDataUrl
                        ? 'Change Photo'
                        : 'Upload Photo'}
                    </button>
                    {draft.personal.avatarDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            personal: { ...prev.personal, avatarDataUrl: null },
                          }))
                        }
                        className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        Remove Photo
                      </button>
                    )}
                  </div>
                  {avatarError && (
                    <p className="mt-1.5 text-xs font-medium text-red-600">
                      {avatarError}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {isEditing && (
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-full-name"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="profile-full-name"
                  type="text"
                  value={draft.personal.fullName}
                  onChange={(e) => {
                    setDraft((prev) => ({
                      ...prev,
                      personal: { ...prev.personal, fullName: e.target.value },
                    }));
                    clearFieldError('personal.fullName');
                  }}
                  placeholder="e.g., Sarah Ahmed"
                  className={inputClass(Boolean(errors['personal.fullName']))}
                />
                {errors['personal.fullName'] && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {errors['personal.fullName']}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="profile-email"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Email Address <span className="text-red-500">*</span>
                </label>
                <input
                  id="profile-email"
                  type="email"
                  value={draft.personal.email}
                  onChange={(e) => {
                    setDraft((prev) => ({
                      ...prev,
                      personal: { ...prev.personal, email: e.target.value },
                    }));
                    clearFieldError('personal.email');
                  }}
                  placeholder="name@domain.com"
                  className={inputClass(Boolean(errors['personal.email']))}
                />
                {errors['personal.email'] && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {errors['personal.email']}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="profile-phone"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Phone Number <span className="text-red-500">*</span>
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  value={draft.personal.phone}
                  onChange={(e) => {
                    setDraft((prev) => ({
                      ...prev,
                      personal: { ...prev.personal, phone: e.target.value },
                    }));
                    clearFieldError('personal.phone');
                  }}
                  placeholder="+92 300 5128490"
                  className={inputClass(Boolean(errors['personal.phone']))}
                />
                {errors['personal.phone'] && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {errors['personal.phone']}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="profile-location"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Location <span className="text-red-500">*</span>
                </label>
                <input
                  id="profile-location"
                  type="text"
                  value={draft.personal.location}
                  onChange={(e) => {
                    setDraft((prev) => ({
                      ...prev,
                      personal: { ...prev.personal, location: e.target.value },
                    }));
                    clearFieldError('personal.location');
                  }}
                  placeholder="e.g., Islamabad, Pakistan"
                  className={inputClass(Boolean(errors['personal.location']))}
                />
                {errors['personal.location'] && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {errors['personal.location']}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="profile-headline"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Professional Headline <span className="text-red-500">*</span>
                </label>
                <input
                  id="profile-headline"
                  type="text"
                  value={draft.personal.headline}
                  onChange={(e) => {
                    setDraft((prev) => ({
                      ...prev,
                      personal: { ...prev.personal, headline: e.target.value },
                    }));
                    clearFieldError('personal.headline');
                  }}
                  placeholder="e.g., Registered Nurse or Full-Stack Software Engineer"
                  className={inputClass(Boolean(errors['personal.headline']))}
                />
                {errors['personal.headline'] && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {errors['personal.headline']}
                  </p>
                )}
              </div>
            </div>
          )}
        </section>

        {/* SECTION 2 — PROFESSIONAL INFORMATION */}
        <section
          id="section-professional"
          aria-labelledby="heading-professional"
          className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Briefcase className="h-4 w-4" />
              </div>
              <div>
                <h2
                  id="heading-professional"
                  className="font-display text-base font-bold text-slate-900 sm:text-lg"
                >
                  2. Professional Information
                </h2>
                <p className="text-xs text-slate-500">
                  Current role, career field, experience level, and availability
                </p>
              </div>
            </div>

            {!isEditing && (
              <button
                type="button"
                onClick={() => handleStartEditing('section-professional')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
              >
                Edit
              </button>
            )}
          </div>

          {!isEditing ? (
            <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5">
                <dt className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Current Job Title
                </dt>
                <dd className="mt-1 text-sm font-bold text-slate-900">
                  {displayedProfile.professional.currentJobTitle}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5">
                <dt className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Professional Field
                </dt>
                <dd className="mt-1 text-sm font-bold text-slate-900">
                  {displayedProfile.professional.professionalField}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5">
                <dt className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Years of Experience
                </dt>
                <dd className="mt-1 text-sm font-bold text-slate-900">
                  {displayedProfile.professional.yearsOfExperience}{' '}
                  {displayedProfile.professional.yearsOfExperience === '1'
                    ? 'year'
                    : 'years'}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5">
                <dt className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Employment Status
                </dt>
                <dd className="mt-1 text-sm font-bold text-slate-900">
                  {displayedProfile.professional.employmentStatus}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5">
                <dt className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Preferred Job Type
                </dt>
                <dd className="mt-1 text-sm font-bold text-slate-900">
                  {displayedProfile.professional.preferredJobType}
                </dd>
              </div>
            </dl>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label
                  htmlFor="prof-job-title"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Current Job Title <span className="text-red-500">*</span>
                </label>
                <input
                  id="prof-job-title"
                  type="text"
                  value={draft.professional.currentJobTitle}
                  onChange={(e) => {
                    setDraft((prev) => ({
                      ...prev,
                      professional: {
                        ...prev.professional,
                        currentJobTitle: e.target.value,
                      },
                    }));
                    clearFieldError('professional.currentJobTitle');
                  }}
                  placeholder="e.g., Registered Nurse or Software Engineer"
                  className={inputClass(
                    Boolean(errors['professional.currentJobTitle'])
                  )}
                />
                {errors['professional.currentJobTitle'] && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {errors['professional.currentJobTitle']}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="prof-field"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Professional Field <span className="text-red-500">*</span>
                </label>
                <select
                  id="prof-field"
                  value={draft.professional.professionalField}
                  onChange={(e) => {
                    setDraft((prev) => ({
                      ...prev,
                      professional: {
                        ...prev.professional,
                        professionalField: e.target.value,
                      },
                    }));
                    clearFieldError('professional.professionalField');
                  }}
                  className={inputClass(
                    Boolean(errors['professional.professionalField'])
                  )}
                >
                  <option value="">{fieldCatalog.placeholder}</option>
                  {profile.professional.professionalField && !fieldCatalog.names.includes(profile.professional.professionalField) && (
                    <option value={profile.professional.professionalField}>
                      {profile.professional.professionalField} (saved)
                    </option>
                  )}
                  {fieldCatalog.names.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                {fieldCatalog.error && <p role="alert" className="mt-1 text-xs text-red-600">{fieldCatalog.error}</p>}
                {errors['professional.professionalField'] && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {errors['professional.professionalField']}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="prof-years"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Years of Experience <span className="text-red-500">*</span>
                </label>
                <input
                  id="prof-years"
                  type="number"
                  min={0}
                  max={60}
                  value={draft.professional.yearsOfExperience}
                  onChange={(e) => {
                    setDraft((prev) => ({
                      ...prev,
                      professional: {
                        ...prev.professional,
                        yearsOfExperience: e.target.value,
                      },
                    }));
                    clearFieldError('professional.yearsOfExperience');
                  }}
                  placeholder="e.g., 3"
                  className={inputClass(
                    Boolean(errors['professional.yearsOfExperience'])
                  )}
                />
                {errors['professional.yearsOfExperience'] && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {errors['professional.yearsOfExperience']}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="prof-status"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Employment Status <span className="text-red-500">*</span>
                </label>
                <select
                  id="prof-status"
                  value={draft.professional.employmentStatus}
                  onChange={(e) => {
                    setDraft((prev) => ({
                      ...prev,
                      professional: {
                        ...prev.professional,
                        employmentStatus: e.target.value,
                      },
                    }));
                    clearFieldError('professional.employmentStatus');
                  }}
                  className={inputClass(
                    Boolean(errors['professional.employmentStatus'])
                  )}
                >
                  <option value="">Select status</option>
                  {EMPLOYMENT_STATUS_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                {errors['professional.employmentStatus'] && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {errors['professional.employmentStatus']}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="prof-job-type"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Preferred Job Type <span className="text-red-500">*</span>
                </label>
                <select
                  id="prof-job-type"
                  value={draft.professional.preferredJobType}
                  onChange={(e) => {
                    setDraft((prev) => ({
                      ...prev,
                      professional: {
                        ...prev.professional,
                        preferredJobType: e.target.value,
                      },
                    }));
                    clearFieldError('professional.preferredJobType');
                  }}
                  className={inputClass(
                    Boolean(errors['professional.preferredJobType'])
                  )}
                >
                  <option value="">Select job type</option>
                  {JOB_TYPE_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                {errors['professional.preferredJobType'] && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {errors['professional.preferredJobType']}
                  </p>
                )}
              </div>
            </div>
          )}
        </section>

        {/* SECTION 3 — EDUCATION */}
        <section
          id="section-education"
          aria-labelledby="heading-education"
          className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                <GraduationCap className="h-4 w-4" />
              </div>
              <div>
                <h2
                  id="heading-education"
                  className="font-display text-base font-bold text-slate-900 sm:text-lg"
                >
                  3. Education
                </h2>
                <p className="text-xs text-slate-500">
                  Academic degrees, institutions, and graduation years
                </p>
              </div>
            </div>

            {isEditing ? (
              <button
                type="button"
                onClick={handleAddEducation}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Education
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleStartEditing('section-education')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
              >
                Edit
              </button>
            )}
          </div>

          {displayedProfile.education.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
              No education records added yet.
              {isEditing && ' Click "Add Education" above to add your degree.'}
            </div>
          ) : !isEditing ? (
            <div className="mt-5 space-y-3">
              {displayedProfile.education.map((edu) => (
                <div
                  key={edu.id}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      {edu.degree}
                    </h3>
                    <p className="mt-0.5 text-xs font-medium text-slate-700">
                      {edu.institution} • {edu.fieldOfStudy}
                    </p>
                  </div>
                  <span className="inline-flex w-fit items-center gap-1 rounded-full bg-white px-3 py-1 font-mono text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
                    <Calendar className="h-3 w-3 text-indigo-500" />
                    Class of {edu.graduationYear}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {draft.education.map((edu, index) => (
                <div
                  key={edu.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                      Education Entry #{index + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveEducation(edu.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50"
                      aria-label={`Remove education entry ${index + 1}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor={`edu-degree-${index}`}
                        className="mb-1 block text-xs font-semibold text-slate-700"
                      >
                        Degree <span className="text-red-500">*</span>
                      </label>
                      <input
                        id={`edu-degree-${index}`}
                        type="text"
                        value={edu.degree}
                        onChange={(e) =>
                          handleUpdateEducation(index, 'degree', e.target.value)
                        }
                        placeholder="e.g., Bachelor of Science in Nursing (BSN)"
                        className={inputClass(
                          Boolean(errors[`education.${index}.degree`])
                        )}
                      />
                      {errors[`education.${index}.degree`] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {errors[`education.${index}.degree`]}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`edu-institution-${index}`}
                        className="mb-1 block text-xs font-semibold text-slate-700"
                      >
                        Institution <span className="text-red-500">*</span>
                      </label>
                      <input
                        id={`edu-institution-${index}`}
                        type="text"
                        value={edu.institution}
                        onChange={(e) =>
                          handleUpdateEducation(
                            index,
                            'institution',
                            e.target.value
                          )
                        }
                        placeholder="e.g., Shifa College of Nursing, Islamabad"
                        className={inputClass(
                          Boolean(errors[`education.${index}.institution`])
                        )}
                      />
                      {errors[`education.${index}.institution`] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {errors[`education.${index}.institution`]}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`edu-field-${index}`}
                        className="mb-1 block text-xs font-semibold text-slate-700"
                      >
                        Field of Study <span className="text-red-500">*</span>
                      </label>
                      <input
                        id={`edu-field-${index}`}
                        type="text"
                        value={edu.fieldOfStudy}
                        onChange={(e) =>
                          handleUpdateEducation(
                            index,
                            'fieldOfStudy',
                            e.target.value
                          )
                        }
                        placeholder="e.g., Nursing & Clinical Sciences"
                        className={inputClass(
                          Boolean(errors[`education.${index}.fieldOfStudy`])
                        )}
                      />
                      {errors[`education.${index}.fieldOfStudy`] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {errors[`education.${index}.fieldOfStudy`]}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`edu-year-${index}`}
                        className="mb-1 block text-xs font-semibold text-slate-700"
                      >
                        Graduation Year <span className="text-red-500">*</span>
                      </label>
                      <input
                        id={`edu-year-${index}`}
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={edu.graduationYear}
                        onChange={(e) =>
                          handleUpdateEducation(
                            index,
                            'graduationYear',
                            e.target.value
                          )
                        }
                        placeholder="e.g., 2023"
                        className={inputClass(
                          Boolean(errors[`education.${index}.graduationYear`])
                        )}
                      />
                      {errors[`education.${index}.graduationYear`] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {errors[`education.${index}.graduationYear`]}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 4 — WORK EXPERIENCE */}
        <section
          id="section-experience"
          aria-labelledby="heading-experience"
          className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Building2 className="h-4 w-4" />
              </div>
              <div>
                <h2
                  id="heading-experience"
                  className="font-display text-base font-bold text-slate-900 sm:text-lg"
                >
                  4. Work Experience
                </h2>
                <p className="text-xs text-slate-500">
                  Roles, organizations, timelines, and key responsibilities
                </p>
              </div>
            </div>

            {isEditing ? (
              <button
                type="button"
                onClick={handleAddExperience}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Experience
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleStartEditing('section-experience')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
              >
                Edit
              </button>
            )}
          </div>

          {displayedProfile.experience.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
              No work experience entries added yet.
              {isEditing && ' Click "Add Experience" above to add a role.'}
            </div>
          ) : !isEditing ? (
            <div className="mt-5 space-y-3.5">
              {displayedProfile.experience.map((exp) => (
                <div
                  key={exp.id}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4"
                >
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                    <div>
                      <h3 className="font-display text-sm font-bold text-slate-900">
                        {exp.jobTitle}
                      </h3>
                      <p className="mt-0.5 text-xs font-semibold text-indigo-700">
                        {exp.organization}
                      </p>
                    </div>
                    <span className="inline-flex w-fit items-center gap-1 rounded-full bg-white px-3 py-1 font-mono text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
                      <Calendar className="h-3 w-3 text-indigo-500" />
                      {formatYearMonth(exp.startDate)} –{' '}
                      {exp.isCurrent ? 'Present' : formatYearMonth(exp.endDate)}
                    </span>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                    {exp.responsibilities}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {draft.experience.map((exp, index) => (
                <div
                  key={exp.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                      Experience Entry #{index + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveExperience(exp.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50"
                      aria-label={`Remove experience entry ${index + 1}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor={`exp-title-${index}`}
                        className="mb-1 block text-xs font-semibold text-slate-700"
                      >
                        Job Title <span className="text-red-500">*</span>
                      </label>
                      <input
                        id={`exp-title-${index}`}
                        type="text"
                        value={exp.jobTitle}
                        onChange={(e) =>
                          handleUpdateExperience(
                            index,
                            'jobTitle',
                            e.target.value
                          )
                        }
                        placeholder="e.g., Registered Nurse or Software Engineer"
                        className={inputClass(
                          Boolean(errors[`experience.${index}.jobTitle`])
                        )}
                      />
                      {errors[`experience.${index}.jobTitle`] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {errors[`experience.${index}.jobTitle`]}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`exp-org-${index}`}
                        className="mb-1 block text-xs font-semibold text-slate-700"
                      >
                        Organization <span className="text-red-500">*</span>
                      </label>
                      <input
                        id={`exp-org-${index}`}
                        type="text"
                        value={exp.organization}
                        onChange={(e) =>
                          handleUpdateExperience(
                            index,
                            'organization',
                            e.target.value
                          )
                        }
                        placeholder="e.g., Acme Corp or City Medical Center"
                        className={inputClass(
                          Boolean(errors[`experience.${index}.organization`])
                        )}
                      />
                      {errors[`experience.${index}.organization`] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {errors[`experience.${index}.organization`]}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`exp-start-${index}`}
                        className="mb-1 block text-xs font-semibold text-slate-700"
                      >
                        Start Date <span className="text-red-500">*</span>
                      </label>
                      <input
                        id={`exp-start-${index}`}
                        type="month"
                        value={exp.startDate}
                        onChange={(e) =>
                          handleUpdateExperience(
                            index,
                            'startDate',
                            e.target.value
                          )
                        }
                        className={inputClass(
                          Boolean(errors[`experience.${index}.startDate`])
                        )}
                      />
                      {errors[`experience.${index}.startDate`] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {errors[`experience.${index}.startDate`]}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`exp-end-${index}`}
                        className="mb-1 block text-xs font-semibold text-slate-700"
                      >
                        End Date{' '}
                        {!exp.isCurrent && (
                          <span className="text-red-500">*</span>
                        )}
                      </label>
                      <input
                        id={`exp-end-${index}`}
                        type="month"
                        value={exp.endDate}
                        disabled={exp.isCurrent}
                        onChange={(e) =>
                          handleUpdateExperience(
                            index,
                            'endDate',
                            e.target.value
                          )
                        }
                        className={inputClass(
                          Boolean(errors[`experience.${index}.endDate`])
                        )}
                      />
                      <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                        <input
                          type="checkbox"
                          checked={exp.isCurrent}
                          onChange={(e) =>
                            handleUpdateExperience(
                              index,
                              'isCurrent',
                              e.target.checked
                            )
                          }
                          className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>Currently working here</span>
                      </label>
                      {errors[`experience.${index}.endDate`] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {errors[`experience.${index}.endDate`]}
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor={`exp-desc-${index}`}
                        className="mb-1 block text-xs font-semibold text-slate-700"
                      >
                        Description of Responsibilities{' '}
                        <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        id={`exp-desc-${index}`}
                        rows={3}
                        value={exp.responsibilities}
                        onChange={(e) =>
                          handleUpdateExperience(
                            index,
                            'responsibilities',
                            e.target.value
                          )
                        }
                        placeholder="Summarize key responsibilities, achievements, and outcomes..."
                        className={inputClass(
                          Boolean(
                            errors[`experience.${index}.responsibilities`]
                          )
                        )}
                      />
                      {errors[`experience.${index}.responsibilities`] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {errors[`experience.${index}.responsibilities`]}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 5 — SKILLS */}
        <section
          id="section-skills"
          aria-labelledby="heading-skills"
          className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Tag className="h-4 w-4" />
              </div>
              <div>
                <h2
                  id="heading-skills"
                  className="font-display text-base font-bold text-slate-900 sm:text-lg"
                >
                  5. Skills
                </h2>
                <p className="text-xs text-slate-500">
                  Core technical, domain, and professional competencies matched against
                  vacancies
                </p>
              </div>
            </div>

            {!isEditing && (
              <button
                type="button"
                onClick={() => handleStartEditing('section-skills')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
              >
                Edit
              </button>
            )}
          </div>

          <div className="mt-5">
            {displayedProfile.skills.length === 0 ? (
              <p className="text-xs text-slate-500">No skills added yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {displayedProfile.skills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200/80 bg-indigo-50/80 px-3 py-1.5 text-xs font-semibold text-indigo-800"
                  >
                    <span>{skill}</span>
                    {isEditing && (
                      <button
                        type="button"
                        onClick={() => handleRemoveSkill(skill)}
                        aria-label={`Remove skill ${skill}`}
                        className="rounded-full p-0.5 text-indigo-500 transition-colors hover:bg-indigo-200/70 hover:text-indigo-900"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </span>
                ))}
              </div>
            )}

            {errors.skills && (
              <p className="mt-2 text-xs font-medium text-red-600">
                {errors.skills}
              </p>
            )}

            {isEditing && (
              <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="profile-skill-input"
                    type="text"
                    value={skillInput}
                    onChange={(e) => {
                      setSkillInput(e.target.value);
                      setSkillHintError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSkill();
                      }
                    }}
                    placeholder="Type a skill (e.g., ICU Monitoring, Python, Project Management) and click Add"
                    aria-label="Add new skill"
                    className={inputClass(Boolean(skillHintError))}
                  />
                  <button
                    type="button"
                    onClick={() => handleAddSkill()}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
                  >
                    <Plus className="h-4 w-4" />
                    Add Skill
                  </button>
                </div>

                {skillHintError && (
                  <p className="text-xs font-medium text-red-600">
                    {skillHintError}
                  </p>
                )}

                {availableSuggestedSkills.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500">
                      Quick add suggested skills:
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {availableSuggestedSkills.slice(0, 6).map((suggested) => (
                        <button
                          key={suggested}
                          type="button"
                          onClick={() => handleAddSkill(suggested)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                        >
                          <Plus className="h-3 w-3" />
                          {suggested}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* SECTION 6 — CERTIFICATIONS */}
        <section
          id="section-certifications"
          aria-labelledby="heading-certifications"
          className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <Award className="h-4 w-4" />
              </div>
              <div>
                <h2
                  id="heading-certifications"
                  className="font-display text-base font-bold text-slate-900 sm:text-lg"
                >
                  6. Certifications
                </h2>
                <p className="text-xs text-slate-500">
                  Licenses, credentials, and professional
                  certifications
                </p>
              </div>
            </div>

            {isEditing ? (
              <button
                type="button"
                onClick={handleAddCertification}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Certification
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleStartEditing('section-certifications')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
              >
                Edit
              </button>
            )}
          </div>

          {displayedProfile.certifications.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
              No certifications added yet.
              {isEditing &&
                ' Click "Add Certification" above to list your licenses or credentials.'}
            </div>
          ) : !isEditing ? (
            <div className="mt-5 space-y-3">
              {displayedProfile.certifications.map((cert) => (
                <div
                  key={cert.id}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      {cert.name}
                    </h3>
                    <p className="mt-0.5 text-xs font-medium text-slate-600">
                      Issued by {cert.issuingOrganization}
                    </p>
                  </div>
                  <span className="inline-flex w-fit items-center gap-1 rounded-full bg-white px-3 py-1 font-mono text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
                    <Calendar className="h-3 w-3 text-amber-500" />
                    Issued {formatYearMonth(cert.issueDate)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {draft.certifications.map((cert, index) => (
                <div
                  key={cert.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                      Certification Entry #{index + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveCertification(cert.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50"
                      aria-label={`Remove certification entry ${index + 1}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor={`cert-name-${index}`}
                        className="mb-1 block text-xs font-semibold text-slate-700"
                      >
                        Certification Name{' '}
                        <span className="text-red-500">*</span>
                      </label>
                      <input
                        id={`cert-name-${index}`}
                        type="text"
                        value={cert.name}
                        onChange={(e) =>
                          handleUpdateCertification(
                            index,
                            'name',
                            e.target.value
                          )
                        }
                        placeholder="e.g., Basic Life Support (BLS)"
                        className={inputClass(
                          Boolean(errors[`certifications.${index}.name`])
                        )}
                      />
                      {errors[`certifications.${index}.name`] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {errors[`certifications.${index}.name`]}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`cert-org-${index}`}
                        className="mb-1 block text-xs font-semibold text-slate-700"
                      >
                        Issuing Organization{' '}
                        <span className="text-red-500">*</span>
                      </label>
                      <input
                        id={`cert-org-${index}`}
                        type="text"
                        value={cert.issuingOrganization}
                        onChange={(e) =>
                          handleUpdateCertification(
                            index,
                            'issuingOrganization',
                            e.target.value
                          )
                        }
                        placeholder="e.g., American Heart Association"
                        className={inputClass(
                          Boolean(
                            errors[
                              `certifications.${index}.issuingOrganization`
                            ]
                          )
                        )}
                      />
                      {errors[
                        `certifications.${index}.issuingOrganization`
                      ] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {
                            errors[
                              `certifications.${index}.issuingOrganization`
                            ]
                          }
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`cert-date-${index}`}
                        className="mb-1 block text-xs font-semibold text-slate-700"
                      >
                        Issue Date <span className="text-red-500">*</span>
                      </label>
                      <input
                        id={`cert-date-${index}`}
                        type="month"
                        value={cert.issueDate}
                        onChange={(e) =>
                          handleUpdateCertification(
                            index,
                            'issueDate',
                            e.target.value
                          )
                        }
                        className={inputClass(
                          Boolean(errors[`certifications.${index}.issueDate`])
                        )}
                      />
                      {errors[`certifications.${index}.issueDate`] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {errors[`certifications.${index}.issueDate`]}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 7 — JOB PREFERENCES */}
        <section
          id="section-preferences"
          aria-labelledby="heading-preferences"
          className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Compass className="h-4 w-4" />
              </div>
              <div>
                <h2
                  id="heading-preferences"
                  className="font-display text-base font-bold text-slate-900 sm:text-lg"
                >
                  7. Job Preferences
                </h2>
                <p className="text-xs text-slate-500">
                  Target location, field, employment type, and optional salary
                  expectation
                </p>
              </div>
            </div>

            {!isEditing && (
              <button
                type="button"
                onClick={() => handleStartEditing('section-preferences')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
              >
                Edit
              </button>
            )}
          </div>

          {!isEditing ? (
            <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5">
                <dt className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Preferred Location
                </dt>
                <dd className="mt-1 text-sm font-bold text-slate-900">
                  {displayedProfile.preferences.preferredLocation}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5">
                <dt className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Preferred Field
                </dt>
                <dd className="mt-1 text-sm font-bold text-slate-900">
                  {displayedProfile.preferences.preferredField}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5">
                <dt className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Preferred Employment Type
                </dt>
                <dd className="mt-1 text-sm font-bold text-slate-900">
                  {displayedProfile.preferences.preferredEmploymentType}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5">
                <dt className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Expected Salary
                </dt>
                <dd className="mt-1 text-sm font-bold text-slate-900">
                  {displayedProfile.preferences.expectedSalary || (
                    <span className="font-normal text-slate-400">
                      Not specified (Optional)
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="pref-location"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Preferred Location <span className="text-red-500">*</span>
                </label>
                <input
                  id="pref-location"
                  type="text"
                  value={draft.preferences.preferredLocation}
                  onChange={(e) => {
                    setDraft((prev) => ({
                      ...prev,
                      preferences: {
                        ...prev.preferences,
                        preferredLocation: e.target.value,
                      },
                    }));
                    clearFieldError('preferences.preferredLocation');
                  }}
                  placeholder="e.g., Islamabad, Pakistan"
                  className={inputClass(
                    Boolean(errors['preferences.preferredLocation'])
                  )}
                />
                {errors['preferences.preferredLocation'] && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {errors['preferences.preferredLocation']}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="pref-field"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Preferred Professional Field{' '}
                  <span className="text-red-500">*</span>
                </label>
                <select
                  id="pref-field"
                  value={draft.preferences.preferredField}
                  onChange={(e) => {
                    setDraft((prev) => ({
                      ...prev,
                      preferences: {
                        ...prev.preferences,
                        preferredField: e.target.value,
                      },
                    }));
                    clearFieldError('preferences.preferredField');
                  }}
                  className={inputClass(
                    Boolean(errors['preferences.preferredField'])
                  )}
                >
                  <option value="">{fieldCatalog.placeholder}</option>
                  {profile.preferences.preferredField && !fieldCatalog.names.includes(profile.preferences.preferredField) && (
                    <option value={profile.preferences.preferredField}>
                      {profile.preferences.preferredField} (saved)
                    </option>
                  )}
                  {fieldCatalog.names.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                {errors['preferences.preferredField'] && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {errors['preferences.preferredField']}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="pref-employment-type"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Preferred Employment Type{' '}
                  <span className="text-red-500">*</span>
                </label>
                <select
                  id="pref-employment-type"
                  value={draft.preferences.preferredEmploymentType}
                  onChange={(e) => {
                    setDraft((prev) => ({
                      ...prev,
                      preferences: {
                        ...prev.preferences,
                        preferredEmploymentType: e.target.value,
                      },
                    }));
                    clearFieldError('preferences.preferredEmploymentType');
                  }}
                  className={inputClass(
                    Boolean(errors['preferences.preferredEmploymentType'])
                  )}
                >
                  <option value="">Select employment type</option>
                  {JOB_TYPE_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                {errors['preferences.preferredEmploymentType'] && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {errors['preferences.preferredEmploymentType']}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="pref-salary"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Expected Salary{' '}
                  <span className="font-normal text-slate-400">(Optional)</span>
                </label>
                <div className="relative">
                  <DollarSign className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="pref-salary"
                    type="text"
                    value={draft.preferences.expectedSalary}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        preferences: {
                          ...prev.preferences,
                          expectedSalary: e.target.value,
                        },
                      }))
                    }
                    placeholder="e.g., PKR 120,000 – 150,000 / mo"
                    className={`${inputClass(false)} pl-10`}
                  />
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Bottom Sticky/Footer Action Bar while Editing */}
        {isEditing && (
          <div className="flex flex-col-reverse items-stretch justify-between gap-3 rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-elevated sm:flex-row sm:items-center sm:px-6">
            <p className="text-xs text-slate-500">
              Unsaved edits are kept in draft until you click{' '}
              <strong className="text-slate-700">Save Changes</strong>.
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleCancelEditing}
                disabled={isSaving}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-70"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving Changes...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Save Changes
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </form>
    </JobSeekerShell>
  );
};

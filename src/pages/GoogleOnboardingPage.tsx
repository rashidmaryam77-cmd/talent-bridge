import React, { useState } from 'react';
import {
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Loader2,
  LogOut,
  MapPin,
  UserCheck,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { ApiError } from '../services/api';
import { completeGoogleOnboardingApi } from '../services/authService';
import { useProfessionalFields } from '../services/professionalFieldsService';
import type { AuthenticatedUser } from '../types/auth';

type AccountRole = 'JOB_SEEKER' | 'EMPLOYER';

interface GoogleOnboardingPageProps {
  user: AuthenticatedUser;
  initialRole?: AccountRole | null;
  onComplete: (user: AuthenticatedUser) => void;
  onLogout: () => void;
}

const EXPERIENCE_RANGES = [
  'Less than 1 year',
  '1–2 years',
  '3–5 years',
  '6–9 years',
  '10+ years',
];

const ORGANIZATION_TYPES = [
  'Hospital / Clinic',
  'Technology Company',
  'Engineering Firm',
  'University / School',
  'Financial Institution',
  'Other Organization',
];

export const GoogleOnboardingPage: React.FC<GoogleOnboardingPageProps> = ({
  user,
  initialRole = null,
  onComplete,
  onLogout,
}) => {
  const fieldCatalog = useProfessionalFields();
  const [role, setRole] = useState<AccountRole | null>(initialRole);
  const [jobSeeker, setJobSeeker] = useState({
    professionalField: '',
    currentTitle: '',
    yearsOfExperience: '',
    location: '',
  });
  const [employer, setEmployer] = useState({
    organizationName: '',
    organizationType: '',
    organizationLocation: '',
    recruiterTitle: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const clearError = (key: string) => {
    setErrors((prev) => {
      if (!prev[key] && !prev.form) return prev;
      const next = { ...prev };
      delete next[key];
      delete next.form;
      return next;
    });
  };

  const inputClass = (hasError: boolean) =>
    `w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition-colors focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
        : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
    }`;

  const validate = (): Record<string, string> => {
    const next: Record<string, string> = {};
    if (!role) {
      next.role = 'Please select your account type to continue.';
      return next;
    }

    if (role === 'JOB_SEEKER') {
      if (!jobSeeker.professionalField) {
        next.professionalField = 'Please select your professional field.';
      }
      if (!jobSeeker.currentTitle.trim()) {
        next.currentTitle = 'Please enter your current position or title.';
      }
      if (!jobSeeker.yearsOfExperience) {
        next.yearsOfExperience = 'Please select your experience range.';
      }
      if (!jobSeeker.location.trim()) {
        next.location = 'Please enter your city or location.';
      }
    } else {
      if (!employer.organizationName.trim()) {
        next.organizationName = 'Organization name is required.';
      }
      if (!employer.organizationType) {
        next.organizationType = 'Please select your organization type.';
      }
      if (!employer.organizationLocation.trim()) {
        next.organizationLocation = 'Organization location is required.';
      }
      if (!employer.recruiterTitle.trim()) {
        next.recruiterTitle = 'Please enter your position or title.';
      }
    }

    return next;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const response = await completeGoogleOnboardingApi({
        role: role!,
        ...(role === 'JOB_SEEKER'
          ? {
              jobSeeker: {
                professionalField: jobSeeker.professionalField.trim(),
                currentTitle: jobSeeker.currentTitle.trim(),
                yearsOfExperience: jobSeeker.yearsOfExperience.trim(),
                location: jobSeeker.location.trim(),
              },
            }
          : {
              employer: {
                organizationName: employer.organizationName.trim(),
                organizationType: employer.organizationType.trim(),
                organizationLocation: employer.organizationLocation.trim(),
                recruiterTitle: employer.recruiterTitle.trim(),
              },
            }),
      });
      setIsSubmitting(false);
      onComplete(response.user);
    } catch (err) {
      setIsSubmitting(false);
      const message =
        err instanceof ApiError
          ? err.message
          : 'Unable to save your role details right now. Please try again.';
      setErrors({ form: message });
    }
  };

  return (
    <div className="bg-hero-mesh relative min-h-screen overflow-x-clip">
      <div className="bg-subtle-grid pointer-events-none absolute inset-0 opacity-50" />

      <header className="relative z-10 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <BrandLogo />
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-8 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200/80">
            Signed in with Google • {user.email}
          </span>
          <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Complete your Role Details
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Welcome, {user.fullName}! Choose your account type and fill in your
            details to enter your workspace.
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-elevated sm:p-9">
          <form onSubmit={handleSubmit} noValidate className="space-y-8">
            {/* Step 1: Role Selection */}
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                1. Choose your account type
              </h2>
              <div
                className="mt-4 grid gap-4 sm:grid-cols-2"
                role="radiogroup"
                aria-label="Account type"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={role === 'JOB_SEEKER'}
                  onClick={() => {
                    setRole('JOB_SEEKER');
                    setErrors({});
                  }}
                  className={`flex flex-col items-start rounded-2xl border p-5 text-left transition-all ${
                    role === 'JOB_SEEKER'
                      ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-600/20 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                        role === 'JOB_SEEKER'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-indigo-50 text-indigo-600'
                      }`}
                    >
                      <UserCheck className="h-5 w-5" />
                    </div>
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                        role === 'JOB_SEEKER'
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {role === 'JOB_SEEKER' && <Check className="h-3.5 w-3.5" />}
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-base font-bold text-slate-900">
                    Job Seeker
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Upload your CV, discover matched roles, and track applications.
                  </p>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={role === 'EMPLOYER'}
                  onClick={() => {
                    setRole('EMPLOYER');
                    setErrors({});
                  }}
                  className={`flex flex-col items-start rounded-2xl border p-5 text-left transition-all ${
                    role === 'EMPLOYER'
                      ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-600/20 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                        role === 'EMPLOYER'
                          ? 'bg-gradient-to-br from-indigo-600 to-blue-600 text-white'
                          : 'bg-blue-50 text-blue-600'
                      }`}
                    >
                      <Briefcase className="h-5 w-5" />
                    </div>
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                        role === 'EMPLOYER'
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {role === 'EMPLOYER' && <Check className="h-3.5 w-3.5" />}
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-base font-bold text-slate-900">
                    Employer / Recruiter
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Publish vacancies, inspect candidate matches, and manage hiring.
                  </p>
                </button>
              </div>
              {errors.role && (
                <p role="alert" className="mt-2 text-xs font-medium text-red-600">
                  {errors.role}
                </p>
              )}
            </div>

            {/* Step 2: Role-Specific Details */}
            {role === 'JOB_SEEKER' && (
              <div className="space-y-5 border-t border-slate-100 pt-6">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  2. Your professional profile details
                </h2>

                <div>
                  <label
                    htmlFor="onboard-seeker-field"
                    className="mb-1.5 block text-sm font-semibold text-slate-700"
                  >
                    Current professional field{' '}
                    <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="onboard-seeker-field"
                    value={jobSeeker.professionalField}
                    onChange={(e) => {
                      setJobSeeker((prev) => ({
                        ...prev,
                        professionalField: e.target.value,
                      }));
                      clearError('professionalField');
                    }}
                    className={inputClass(Boolean(errors.professionalField))}
                  >
                    <option value="">{fieldCatalog.placeholder}</option>
                    {fieldCatalog.names.map((field) => (
                      <option key={field} value={field}>
                        {field}
                      </option>
                    ))}
                  </select>
                  {errors.professionalField && (
                    <p className="mt-1.5 text-xs font-medium text-red-600">
                      {errors.professionalField}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="onboard-seeker-title"
                    className="mb-1.5 block text-sm font-semibold text-slate-700"
                  >
                    Current position or professional title{' '}
                    <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Briefcase className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      id="onboard-seeker-title"
                      type="text"
                      placeholder="e.g., Registered Nurse (ICU) or Software Engineer"
                      value={jobSeeker.currentTitle}
                      onChange={(e) => {
                        setJobSeeker((prev) => ({
                          ...prev,
                          currentTitle: e.target.value,
                        }));
                        clearError('currentTitle');
                      }}
                      className={`${inputClass(Boolean(errors.currentTitle))} pl-10`}
                    />
                  </div>
                  {errors.currentTitle && (
                    <p className="mt-1.5 text-xs font-medium text-red-600">
                      {errors.currentTitle}
                    </p>
                  )}
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="onboard-seeker-exp"
                      className="mb-1.5 block text-sm font-semibold text-slate-700"
                    >
                      Years of experience <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="onboard-seeker-exp"
                      value={jobSeeker.yearsOfExperience}
                      onChange={(e) => {
                        setJobSeeker((prev) => ({
                          ...prev,
                          yearsOfExperience: e.target.value,
                        }));
                        clearError('yearsOfExperience');
                      }}
                      className={inputClass(Boolean(errors.yearsOfExperience))}
                    >
                      <option value="">Select experience level</option>
                      {EXPERIENCE_RANGES.map((range) => (
                        <option key={range} value={range}>
                          {range}
                        </option>
                      ))}
                    </select>
                    {errors.yearsOfExperience && (
                      <p className="mt-1.5 text-xs font-medium text-red-600">
                        {errors.yearsOfExperience}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="onboard-seeker-loc"
                      className="mb-1.5 block text-sm font-semibold text-slate-700"
                    >
                      Location <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <MapPin className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                      <input
                        id="onboard-seeker-loc"
                        type="text"
                        placeholder="e.g., Boston, MA"
                        value={jobSeeker.location}
                        onChange={(e) => {
                          setJobSeeker((prev) => ({
                            ...prev,
                            location: e.target.value,
                          }));
                          clearError('location');
                        }}
                        className={`${inputClass(Boolean(errors.location))} pl-10`}
                      />
                    </div>
                    {errors.location && (
                      <p className="mt-1.5 text-xs font-medium text-red-600">
                        {errors.location}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {role === 'EMPLOYER' && (
              <div className="space-y-5 border-t border-slate-100 pt-6">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  2. Your organization &amp; recruiter details
                </h2>

                <div>
                  <label
                    htmlFor="onboard-org-name"
                    className="mb-1.5 block text-sm font-semibold text-slate-700"
                  >
                    Organization name <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      id="onboard-org-name"
                      type="text"
                      placeholder="e.g., your organization"
                      value={employer.organizationName}
                      onChange={(e) => {
                        setEmployer((prev) => ({
                          ...prev,
                          organizationName: e.target.value,
                        }));
                        clearError('organizationName');
                      }}
                      className={`${inputClass(Boolean(errors.organizationName))} pl-10`}
                    />
                  </div>
                  {errors.organizationName && (
                    <p className="mt-1.5 text-xs font-medium text-red-600">
                      {errors.organizationName}
                    </p>
                  )}
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="onboard-org-type"
                      className="mb-1.5 block text-sm font-semibold text-slate-700"
                    >
                      Organization type <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="onboard-org-type"
                      value={employer.organizationType}
                      onChange={(e) => {
                        setEmployer((prev) => ({
                          ...prev,
                          organizationType: e.target.value,
                        }));
                        clearError('organizationType');
                      }}
                      className={inputClass(Boolean(errors.organizationType))}
                    >
                      <option value="">Select organization type</option>
                      {ORGANIZATION_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                    {errors.organizationType && (
                      <p className="mt-1.5 text-xs font-medium text-red-600">
                        {errors.organizationType}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="onboard-org-loc"
                      className="mb-1.5 block text-sm font-semibold text-slate-700"
                    >
                      Organization location{' '}
                      <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <MapPin className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                      <input
                        id="onboard-org-loc"
                        type="text"
                        placeholder="e.g., Boston, MA"
                        value={employer.organizationLocation}
                        onChange={(e) => {
                          setEmployer((prev) => ({
                            ...prev,
                            organizationLocation: e.target.value,
                          }));
                          clearError('organizationLocation');
                        }}
                        className={`${inputClass(
                          Boolean(errors.organizationLocation)
                        )} pl-10`}
                      />
                    </div>
                    {errors.organizationLocation && (
                      <p className="mt-1.5 text-xs font-medium text-red-600">
                        {errors.organizationLocation}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="onboard-recruiter-title"
                    className="mb-1.5 block text-sm font-semibold text-slate-700"
                  >
                    Your position / title{' '}
                    <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Briefcase className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      id="onboard-recruiter-title"
                      type="text"
                      placeholder="e.g., Talent Acquisition Lead or HR Manager"
                      value={employer.recruiterTitle}
                      onChange={(e) => {
                        setEmployer((prev) => ({
                          ...prev,
                          recruiterTitle: e.target.value,
                        }));
                        clearError('recruiterTitle');
                      }}
                      className={`${inputClass(Boolean(errors.recruiterTitle))} pl-10`}
                    />
                  </div>
                  {errors.recruiterTitle && (
                    <p className="mt-1.5 text-xs font-medium text-red-600">
                      {errors.recruiterTitle}
                    </p>
                  )}
                </div>
              </div>
            )}

            {errors.form && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
              >
                {errors.form}
              </div>
            )}

            <div className="flex justify-end border-t border-slate-100 pt-6">
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-70"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    Continue to Dashboard
                    <CheckCircle2 className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
};

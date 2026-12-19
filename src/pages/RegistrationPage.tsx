import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MapPin,
  ShieldCheck,
  Sparkles,
  User,
  UserCheck,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { GoogleAuthSection } from '../components/GoogleAuthSection';
import { ApiError } from '../services/api';
import { registerUser } from '../services/authService';
import { useProfessionalFields } from '../services/professionalFieldsService';
import type { AuthenticatedUser } from '../types/auth';

type AccountRole = 'JOB_SEEKER' | 'EMPLOYER';

interface JobSeekerDetails {
  professionalField: string;
  currentTitle: string;
  yearsOfExperience: string;
  location: string;
}

interface EmployerDetails {
  organizationName: string;
  organizationType: string;
  organizationLocation: string;
  recruiterTitle: string;
}

interface RegistrationFormState {
  role: AccountRole | null;
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  jobSeeker: JobSeekerDetails;
  employer: EmployerDetails;
}

type ValidationErrors = Record<string, string>;

interface RegistrationPageProps {
  onBackToHome: () => void;
  onNavigateToLogin: (notice?: string) => void;
  onLoginSuccess?: (user: AuthenticatedUser, rememberMe: boolean) => void;
  onGoogleOnboarding?: (
    user: AuthenticatedUser,
    preferredRole?: 'JOB_SEEKER' | 'EMPLOYER' | null
  ) => void;
  initialPrefill?: {
    fullName?: string;
    email?: string;
    notice?: string;
  } | null;
}

const STEPS = [
  { id: 1, label: 'Account Type' },
  { id: 2, label: 'Basic Info' },
  { id: 3, label: 'Role Details' },
  { id: 4, label: 'Review & Create' },
];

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

const INITIAL_FORM_STATE: RegistrationFormState = {
  role: null,
  fullName: '',
  email: '',
  password: '',
  confirmPassword: '',
  jobSeeker: {
    professionalField: '',
    currentTitle: '',
    yearsOfExperience: '',
    location: '',
  },
  employer: {
    organizationName: '',
    organizationType: '',
    organizationLocation: '',
    recruiterTitle: '',
  },
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

export const RegistrationPage: React.FC<RegistrationPageProps> = ({
  onBackToHome,
  onNavigateToLogin,
  onLoginSuccess,
  onGoogleOnboarding,
  initialPrefill = null,
}) => {
  const fieldCatalog = useProfessionalFields();
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [formData, setFormData] = useState<RegistrationFormState>(() => ({
    ...INITIAL_FORM_STATE,
    fullName: initialPrefill?.fullName || '',
    email: initialPrefill?.email || '',
  }));
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const clearFieldError = (fieldKey: string) => {
    setErrors((prev) => {
      if (!prev[fieldKey]) return prev;
      const updated = { ...prev };
      delete updated[fieldKey];
      return updated;
    });
  };

  const handleOpenLogin = () => {
    onNavigateToLogin();
  };

  const validateStep = (step: number): ValidationErrors => {
    const nextErrors: ValidationErrors = {};

    if (step === 1) {
      if (!formData.role) {
        nextErrors.role =
          'Please select whether you are registering as a Job Seeker or an Employer / Recruiter.';
      }
    }

    if (step === 2) {
      if (!formData.fullName.trim()) {
        nextErrors.fullName = 'Full name is required.';
      } else if (formData.fullName.trim().length < 2) {
        nextErrors.fullName = 'Full name must be at least 2 characters.';
      }

      if (!formData.email.trim()) {
        nextErrors.email = 'Email address is required.';
      } else if (!EMAIL_REGEX.test(formData.email.trim())) {
        nextErrors.email = 'Please enter a valid email address (e.g., name@domain.com).';
      }

      if (!formData.password) {
        nextErrors.password = 'Password is required.';
      } else if (formData.password.length < MIN_PASSWORD_LENGTH) {
        nextErrors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
      }

      if (!formData.confirmPassword) {
        nextErrors.confirmPassword = 'Please confirm your password.';
      } else if (formData.confirmPassword !== formData.password) {
        nextErrors.confirmPassword = 'Passwords do not match.';
      }
    }

    if (step === 3) {
      if (formData.role === 'JOB_SEEKER') {
        if (!formData.jobSeeker.professionalField) {
          nextErrors.professionalField = 'Please select your professional field.';
        }
        if (!formData.jobSeeker.currentTitle.trim()) {
          nextErrors.currentTitle =
            'Please enter your current position or professional title.';
        }
        if (!formData.jobSeeker.yearsOfExperience) {
          nextErrors.yearsOfExperience = 'Please select your years of experience.';
        }
        if (!formData.jobSeeker.location.trim()) {
          nextErrors.location = 'Please enter your current city or region.';
        }
      } else if (formData.role === 'EMPLOYER') {
        if (!formData.employer.organizationName.trim()) {
          nextErrors.organizationName = 'Organization name is required.';
        }
        if (!formData.employer.organizationType) {
          nextErrors.organizationType = 'Please select your organization type.';
        }
        if (!formData.employer.organizationLocation.trim()) {
          nextErrors.organizationLocation = 'Organization location is required.';
        }
        if (!formData.employer.recruiterTitle.trim()) {
          nextErrors.recruiterTitle = 'Please enter your position or title.';
        }
      }
    }

    return nextErrors;
  };

  const handleNext = () => {
    const stepErrors = validateStep(currentStep);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      return;
    }
    setErrors({});
    setCurrentStep((prev) => Math.min(prev + 1, 4));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBack = () => {
    setErrors({});
    setCurrentStep((prev) => Math.max(prev - 1, 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleJumpToStep = (step: number) => {
    setErrors({});
    setCurrentStep(step);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRoleSelect = (role: AccountRole) => {
    setFormData((prev) => ({ ...prev, role }));
    clearFieldError('role');
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    // Validate steps 1-3 defensively before submission
    for (const step of [1, 2, 3]) {
      const stepErrors = validateStep(step);
      if (Object.keys(stepErrors).length > 0) {
        setErrors(stepErrors);
        setCurrentStep(step);
        return;
      }
    }

    if (!formData.role) return;

    setErrors({});
    setIsSubmitting(true);

    try {
      const isSeeker = formData.role === 'JOB_SEEKER';
      const response = await registerUser({
        role: formData.role,
        fullName: formData.fullName.trim(),
        email: formData.email.trim(),
        password: formData.password,
        confirmPassword: formData.confirmPassword,
        jobSeeker: isSeeker
          ? {
              professionalField: formData.jobSeeker.professionalField.trim(),
              currentTitle: formData.jobSeeker.currentTitle.trim(),
              yearsOfExperience: formData.jobSeeker.yearsOfExperience.trim(),
              location: formData.jobSeeker.location.trim(),
            }
          : undefined,
        employer: !isSeeker
          ? {
              organizationName: formData.employer.organizationName.trim(),
              organizationType: formData.employer.organizationType.trim(),
              organizationLocation:
                formData.employer.organizationLocation.trim(),
              recruiterTitle: formData.employer.recruiterTitle.trim(),
            }
          : undefined,
      });

      setIsSubmitting(false);
      if (response.user && onLoginSuccess) {
        onLoginSuccess(response.user, false);
        return;
      }
      setIsSubmitted(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setIsSubmitting(false);
      if (err instanceof ApiError && err.status === 409) {
        setErrors({ email: err.message, form: err.message });
        setCurrentStep(2);
      } else if (err instanceof ApiError) {
        setErrors({ form: err.message });
      } else {
        setErrors({
          form: 'Unable to create your account right now. Please try again.',
        });
      }
    }
  };

  const handleResetDemo = () => {
    setFormData(INITIAL_FORM_STATE);
    setErrors({});
    setCurrentStep(1);
    setIsSubmitted(false);
  };

  const inputBaseClass = (hasError: boolean) =>
    `w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition-colors focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
        : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
    }`;

  return (
    <div className="bg-hero-mesh relative flex min-h-screen flex-col">
      <div className="bg-subtle-grid pointer-events-none fixed inset-0 opacity-50" />

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={onBackToHome}
            className="text-left focus:outline-none"
            aria-label="Return to TalentBridge AI Landing Page"
          >
            <BrandLogo />
          </button>

          <div className="flex items-center gap-3 sm:gap-5">
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Back to Home</span>
              <span className="sm:hidden">Home</span>
            </button>

            <div className="h-4 w-px bg-slate-200" aria-hidden="true" />

            <button
              type="button"
              onClick={handleOpenLogin}
              className="text-sm font-semibold text-indigo-600 transition-colors hover:text-indigo-800"
            >
              <span className="hidden sm:inline">Already have an account? </span>
              Login
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-14">
        {isSubmitted ? (
          /* Account registration success state */
          <section
            aria-live="polite"
            className="rounded-3xl border border-slate-200/90 bg-white p-8 text-center shadow-elevated sm:p-10"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
              <CheckCircle2 className="h-8 w-8" />
            </div>

            <div className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" />
              {formData.role === 'JOB_SEEKER'
                ? 'Job Seeker Account Created'
                : 'Employer Account Created'}
            </div>

            <h1 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Welcome to TalentBridge AI, {formData.fullName}!
            </h1>

            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-slate-600 sm:text-base">
              Your account for{' '}
              <span className="font-semibold text-slate-800">{formData.email}</span>{' '}
              is ready.
              {formData.role === 'JOB_SEEKER'
                ? ' Next, you will be able to upload your CV for AI extraction and review explainable job match scores.'
                : ` Next, you will be able to manage ${formData.employer.organizationName}'s vacancies and review matched candidates.`}
            </p>

            {/* Quick Recap Card */}
            <div className="mx-auto mt-7 max-w-md rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 text-left text-xs text-slate-600">
              <div className="flex items-center justify-between py-1">
                <span className="font-medium text-slate-500">Account Role</span>
                <span className="font-semibold text-slate-900">
                  {formData.role === 'JOB_SEEKER'
                    ? 'Job Seeker'
                    : 'Employer / Recruiter'}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200/70 py-1.5">
                <span className="font-medium text-slate-500">
                  {formData.role === 'JOB_SEEKER'
                    ? 'Professional Field'
                    : 'Organization'}
                </span>
                <span className="font-semibold text-slate-900">
                  {formData.role === 'JOB_SEEKER'
                    ? formData.jobSeeker.professionalField
                    : formData.employer.organizationName}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200/70 py-1.5">
                <span className="font-medium text-slate-500">Location</span>
                <span className="font-semibold text-slate-900">
                  {formData.role === 'JOB_SEEKER'
                    ? formData.jobSeeker.location
                    : formData.employer.organizationLocation}
                </span>
              </div>
            </div>

            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={handleOpenLogin}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md"
              >
                Continue to Login
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onBackToHome}
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
              >
                Return to Landing Page
              </button>
            </div>

            <button
              type="button"
              onClick={handleResetDemo}
              className="mt-5 text-xs font-medium text-slate-500 underline-offset-2 hover:text-indigo-600 hover:underline"
            >
              Register another test account
            </button>
          </section>
        ) : (
          /* Multi-Step Registration Workflow */
          <div>
            {/* Header */}
            <div className="mb-8 text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-white/90 px-3.5 py-1 text-xs font-semibold text-indigo-700 shadow-sm">
                <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                <span>Create Your TalentBridge AI Account</span>
              </div>
              <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                Get started in 4 quick steps
              </h1>
              <p className="mt-2 text-sm text-slate-600 sm:text-base">
                Set up your Job Seeker or Employer profile for transparent,
                AI-assisted opportunity matching.
              </p>
            </div>

            {/* Step Progress Indicator */}
            <nav aria-label="Registration progress" className="mb-8">
              <ol className="grid grid-cols-4 gap-2 sm:gap-4">
                {STEPS.map((step) => {
                  const isCompleted = currentStep > step.id;
                  const isActive = currentStep === step.id;
                  return (
                    <li key={step.id} className="relative flex flex-col items-center">
                      <div className="flex w-full items-center">
                        <div
                          className={`h-1 flex-1 rounded-full transition-colors ${
                            step.id === 1
                              ? 'bg-transparent'
                              : isCompleted || isActive
                                ? 'bg-indigo-600'
                                : 'bg-slate-200'
                          }`}
                        />
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold transition-all ${
                            isCompleted
                              ? 'bg-indigo-600 text-white shadow-sm'
                              : isActive
                                ? 'bg-indigo-600 text-white ring-4 ring-indigo-100'
                                : 'border border-slate-300 bg-white text-slate-500'
                          }`}
                          aria-current={isActive ? 'step' : undefined}
                        >
                          {isCompleted ? (
                            <Check className="h-4 w-4" />
                          ) : (
                            `0${step.id}`
                          )}
                        </div>
                        <div
                          className={`h-1 flex-1 rounded-full transition-colors ${
                            step.id === 4
                              ? 'bg-transparent'
                              : isCompleted
                                ? 'bg-indigo-600'
                                : 'bg-slate-200'
                          }`}
                        />
                      </div>
                      <span
                        className={`mt-2 text-center text-[11px] font-semibold sm:text-xs ${
                          isActive
                            ? 'text-indigo-700'
                            : isCompleted
                              ? 'text-slate-800'
                              : 'text-slate-400'
                        }`}
                      >
                        {step.label}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </nav>

            {initialPrefill?.notice && (
              <div
                role="status"
                className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900"
              >
                {initialPrefill.notice}
              </div>
            )}

            {/* Step Card Container */}
            <form
              onSubmit={handleCreateAccount}
              noValidate
              className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-elevated sm:p-8"
            >
              {/* STEP 1 — ACCOUNT TYPE */}
              {currentStep === 1 && (
                <div>
                  <div className="mb-6">
                    <span className="text-xs font-bold tracking-wider text-indigo-600 uppercase">
                      Step 1 of 4
                    </span>
                    <h2 className="mt-1 font-display text-xl font-bold text-slate-900 sm:text-2xl">
                      Choose your account type
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      Select how you will use TalentBridge AI. You can change this
                      before creating your account.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2" role="radiogroup" aria-label="Account type">
                    {/* Job Seeker Card */}
                    <button
                      type="button"
                      role="radio"
                      aria-checked={formData.role === 'JOB_SEEKER'}
                      onClick={() => handleRoleSelect('JOB_SEEKER')}
                      className={`group relative flex flex-col items-start rounded-2xl border p-5 text-left transition-all ${
                        formData.role === 'JOB_SEEKER'
                          ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-600/20 shadow-sm'
                          : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <div
                          className={`flex h-12 w-12 items-center justify-center rounded-xl transition-colors ${
                            formData.role === 'JOB_SEEKER'
                              ? 'bg-indigo-600 text-white'
                              : 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100'
                          }`}
                        >
                          <UserCheck className="h-6 w-6" />
                        </div>
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                            formData.role === 'JOB_SEEKER'
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {formData.role === 'JOB_SEEKER' && (
                            <Check className="h-3.5 w-3.5" />
                          )}
                        </span>
                      </div>

                      <h3 className="mt-4 font-display text-lg font-bold text-slate-900">
                        Job Seeker
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                        Upload your CV, inspect AI-extracted skills, discover matched
                        roles with transparent explanations, and track applications.
                      </p>
                      <span className="mt-4 inline-flex items-center rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200/70">
                        For Candidates &amp; Professionals
                      </span>
                    </button>

                    {/* Employer / Recruiter Card */}
                    <button
                      type="button"
                      role="radio"
                      aria-checked={formData.role === 'EMPLOYER'}
                      onClick={() => handleRoleSelect('EMPLOYER')}
                      className={`group relative flex flex-col items-start rounded-2xl border p-5 text-left transition-all ${
                        formData.role === 'EMPLOYER'
                          ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-600/20 shadow-sm'
                          : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <div
                          className={`flex h-12 w-12 items-center justify-center rounded-xl transition-colors ${
                            formData.role === 'EMPLOYER'
                              ? 'bg-gradient-to-br from-indigo-600 to-blue-600 text-white'
                              : 'bg-blue-50 text-blue-600 group-hover:bg-blue-100'
                          }`}
                        >
                          <Briefcase className="h-6 w-6" />
                        </div>
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                            formData.role === 'EMPLOYER'
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {formData.role === 'EMPLOYER' && (
                            <Check className="h-3.5 w-3.5" />
                          )}
                        </span>
                      </div>

                      <h3 className="mt-4 font-display text-lg font-bold text-slate-900">
                        Employer / Recruiter
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                        Publish vacancies, structure requirements with AI, inspect
                        evidence-backed candidate matches, and manage your pipeline.
                      </p>
                      <span className="mt-4 inline-flex items-center rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-700 ring-1 ring-blue-200/70">
                        For Organizations &amp; Hiring Teams
                      </span>
                    </button>
                  </div>

                  {errors.role && (
                    <p
                      role="alert"
                      className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
                    >
                      {errors.role}
                    </p>
                  )}
                </div>
              )}

              {/* STEP 2 — BASIC ACCOUNT INFORMATION */}
              {currentStep === 2 && (
                <div>
                  <div className="mb-6">
                    <span className="text-xs font-bold tracking-wider text-indigo-600 uppercase">
                      Step 2 of 4
                    </span>
                    <h2 className="mt-1 font-display text-xl font-bold text-slate-900 sm:text-2xl">
                      Basic account information
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      Enter your name, email address, and create a secure password.
                    </p>
                  </div>

                  <div className="space-y-5">
                    {/* Full Name */}
                    <div>
                      <label
                        htmlFor="reg-full-name"
                        className="mb-1.5 block text-sm font-semibold text-slate-700"
                      >
                        Full name <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                        <input
                          id="reg-full-name"
                          type="text"
                          autoComplete="name"
                          placeholder="e.g., Sarah Jenkins"
                          value={formData.fullName}
                          onChange={(e) => {
                            setFormData((prev) => ({
                              ...prev,
                              fullName: e.target.value,
                            }));
                            clearFieldError('fullName');
                          }}
                          aria-invalid={Boolean(errors.fullName)}
                          className={`${inputBaseClass(Boolean(errors.fullName))} pl-10`}
                        />
                      </div>
                      {errors.fullName && (
                        <p className="mt-1.5 text-xs font-medium text-red-600">
                          {errors.fullName}
                        </p>
                      )}
                    </div>

                    {/* Email */}
                    <div>
                      <label
                        htmlFor="reg-email"
                        className="mb-1.5 block text-sm font-semibold text-slate-700"
                      >
                        Email address <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                        <input
                          id="reg-email"
                          type="email"
                          autoComplete="email"
                          placeholder="e.g., sarah.jenkins@example.com"
                          value={formData.email}
                          onChange={(e) => {
                            setFormData((prev) => ({
                              ...prev,
                              email: e.target.value,
                            }));
                            clearFieldError('email');
                          }}
                          aria-invalid={Boolean(errors.email)}
                          className={`${inputBaseClass(Boolean(errors.email))} pl-10`}
                        />
                      </div>
                      {errors.email && (
                        <p className="mt-1.5 text-xs font-medium text-red-600">
                          {errors.email}
                        </p>
                      )}
                    </div>

                    {/* Password & Confirm Password */}
                    <div className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="reg-password"
                          className="mb-1.5 block text-sm font-semibold text-slate-700"
                        >
                          Password <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                          <input
                            id="reg-password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            placeholder="At least 8 characters"
                            value={formData.password}
                            onChange={(e) => {
                              setFormData((prev) => ({
                                ...prev,
                                password: e.target.value,
                              }));
                              clearFieldError('password');
                            }}
                            aria-invalid={Boolean(errors.password)}
                            className={`${inputBaseClass(Boolean(errors.password))} pl-10 pr-10`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                          >
                            {showPassword ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                        {errors.password ? (
                          <p className="mt-1.5 text-xs font-medium text-red-600">
                            {errors.password}
                          </p>
                        ) : (
                          <p className="mt-1.5 text-[11px] text-slate-500">
                            Minimum {MIN_PASSWORD_LENGTH} characters.
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="reg-confirm-password"
                          className="mb-1.5 block text-sm font-semibold text-slate-700"
                        >
                          Confirm password <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                          <input
                            id="reg-confirm-password"
                            type={showConfirmPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            placeholder="Re-enter your password"
                            value={formData.confirmPassword}
                            onChange={(e) => {
                              setFormData((prev) => ({
                                ...prev,
                                confirmPassword: e.target.value,
                              }));
                              clearFieldError('confirmPassword');
                            }}
                            aria-invalid={Boolean(errors.confirmPassword)}
                            className={`${inputBaseClass(
                              Boolean(errors.confirmPassword)
                            )} pl-10 pr-10`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword((prev) => !prev)}
                            className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                            aria-label={
                              showConfirmPassword
                                ? 'Hide confirm password'
                                : 'Show confirm password'
                            }
                          >
                            {showConfirmPassword ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                        {errors.confirmPassword && (
                          <p className="mt-1.5 text-xs font-medium text-red-600">
                            {errors.confirmPassword}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3 — ROLE-SPECIFIC INFORMATION */}
              {currentStep === 3 && (
                <div>
                  <div className="mb-6">
                    <span className="text-xs font-bold tracking-wider text-indigo-600 uppercase">
                      Step 3 of 4
                    </span>
                    <h2 className="mt-1 font-display text-xl font-bold text-slate-900 sm:text-2xl">
                      {formData.role === 'JOB_SEEKER'
                        ? 'Your professional profile details'
                        : 'Your organization & recruiter details'}
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      {formData.role === 'JOB_SEEKER'
                        ? 'This helps tailor AI opportunity matching to your field and experience.'
                        : 'Tell us about your organization so candidates know who is hiring.'}
                    </p>
                  </div>

                  {formData.role === 'JOB_SEEKER' ? (
                    <div className="space-y-5">
                      <div>
                        <label
                          htmlFor="seeker-field"
                          className="mb-1.5 block text-sm font-semibold text-slate-700"
                        >
                          Current professional field{' '}
                          <span className="text-red-500">*</span>
                        </label>
                        <select
                          id="seeker-field"
                          value={formData.jobSeeker.professionalField}
                          onChange={(e) => {
                            setFormData((prev) => ({
                              ...prev,
                              jobSeeker: {
                                ...prev.jobSeeker,
                                professionalField: e.target.value,
                              },
                            }));
                            clearFieldError('professionalField');
                          }}
                          aria-invalid={Boolean(errors.professionalField)}
                          className={inputBaseClass(Boolean(errors.professionalField))}
                        >
                          <option value="">{fieldCatalog.placeholder}</option>
                          {fieldCatalog.names.map((field) => (
                            <option key={field} value={field}>
                              {field}
                            </option>
                          ))}
                        </select>
                        {fieldCatalog.error && <p role="alert" className="mt-1 text-xs text-red-600">{fieldCatalog.error}</p>}
                        {errors.professionalField && (
                          <p className="mt-1.5 text-xs font-medium text-red-600">
                            {errors.professionalField}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="seeker-title"
                          className="mb-1.5 block text-sm font-semibold text-slate-700"
                        >
                          Current position or professional title{' '}
                          <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <Briefcase className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                          <input
                            id="seeker-title"
                            type="text"
                            placeholder="e.g., Registered Nurse (ICU) or Software Engineer"
                            value={formData.jobSeeker.currentTitle}
                            onChange={(e) => {
                              setFormData((prev) => ({
                                ...prev,
                                jobSeeker: {
                                  ...prev.jobSeeker,
                                  currentTitle: e.target.value,
                                },
                              }));
                              clearFieldError('currentTitle');
                            }}
                            aria-invalid={Boolean(errors.currentTitle)}
                            className={`${inputBaseClass(Boolean(errors.currentTitle))} pl-10`}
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
                            htmlFor="seeker-experience"
                            className="mb-1.5 block text-sm font-semibold text-slate-700"
                          >
                            Years of experience{' '}
                            <span className="text-red-500">*</span>
                          </label>
                          <select
                            id="seeker-experience"
                            value={formData.jobSeeker.yearsOfExperience}
                            onChange={(e) => {
                              setFormData((prev) => ({
                                ...prev,
                                jobSeeker: {
                                  ...prev.jobSeeker,
                                  yearsOfExperience: e.target.value,
                                },
                              }));
                              clearFieldError('yearsOfExperience');
                            }}
                            aria-invalid={Boolean(errors.yearsOfExperience)}
                            className={inputBaseClass(
                              Boolean(errors.yearsOfExperience)
                            )}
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
                            htmlFor="seeker-location"
                            className="mb-1.5 block text-sm font-semibold text-slate-700"
                          >
                            Location <span className="text-red-500">*</span>
                          </label>
                          <div className="relative">
                            <MapPin className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                            <input
                              id="seeker-location"
                              type="text"
                              placeholder="e.g., Boston, MA"
                              value={formData.jobSeeker.location}
                              onChange={(e) => {
                                setFormData((prev) => ({
                                  ...prev,
                                  jobSeeker: {
                                    ...prev.jobSeeker,
                                    location: e.target.value,
                                  },
                                }));
                                clearFieldError('location');
                              }}
                              aria-invalid={Boolean(errors.location)}
                              className={`${inputBaseClass(Boolean(errors.location))} pl-10`}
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
                  ) : (
                    <div className="space-y-5">
                      <div>
                        <label
                          htmlFor="employer-org-name"
                          className="mb-1.5 block text-sm font-semibold text-slate-700"
                        >
                          Organization name <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <Building2 className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                          <input
                            id="employer-org-name"
                            type="text"
                            placeholder="e.g., your organization"
                            value={formData.employer.organizationName}
                            onChange={(e) => {
                              setFormData((prev) => ({
                                ...prev,
                                employer: {
                                  ...prev.employer,
                                  organizationName: e.target.value,
                                },
                              }));
                              clearFieldError('organizationName');
                            }}
                            aria-invalid={Boolean(errors.organizationName)}
                            className={`${inputBaseClass(
                              Boolean(errors.organizationName)
                            )} pl-10`}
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
                            htmlFor="employer-org-type"
                            className="mb-1.5 block text-sm font-semibold text-slate-700"
                          >
                            Organization type <span className="text-red-500">*</span>
                          </label>
                          <select
                            id="employer-org-type"
                            value={formData.employer.organizationType}
                            onChange={(e) => {
                              setFormData((prev) => ({
                                ...prev,
                                employer: {
                                  ...prev.employer,
                                  organizationType: e.target.value,
                                },
                              }));
                              clearFieldError('organizationType');
                            }}
                            aria-invalid={Boolean(errors.organizationType)}
                            className={inputBaseClass(
                              Boolean(errors.organizationType)
                            )}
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
                            htmlFor="employer-org-location"
                            className="mb-1.5 block text-sm font-semibold text-slate-700"
                          >
                            Organization location{' '}
                            <span className="text-red-500">*</span>
                          </label>
                          <div className="relative">
                            <MapPin className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                            <input
                              id="employer-org-location"
                              type="text"
                              placeholder="e.g., Boston, MA"
                              value={formData.employer.organizationLocation}
                              onChange={(e) => {
                                setFormData((prev) => ({
                                  ...prev,
                                  employer: {
                                    ...prev.employer,
                                    organizationLocation: e.target.value,
                                  },
                                }));
                                clearFieldError('organizationLocation');
                              }}
                              aria-invalid={Boolean(errors.organizationLocation)}
                              className={`${inputBaseClass(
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
                          htmlFor="employer-recruiter-title"
                          className="mb-1.5 block text-sm font-semibold text-slate-700"
                        >
                          Your position / title{' '}
                          <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <Briefcase className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                          <input
                            id="employer-recruiter-title"
                            type="text"
                            placeholder="e.g., Talent Acquisition Lead or HR Manager"
                            value={formData.employer.recruiterTitle}
                            onChange={(e) => {
                              setFormData((prev) => ({
                                ...prev,
                                employer: {
                                  ...prev.employer,
                                  recruiterTitle: e.target.value,
                                },
                              }));
                              clearFieldError('recruiterTitle');
                            }}
                            aria-invalid={Boolean(errors.recruiterTitle)}
                            className={`${inputBaseClass(
                              Boolean(errors.recruiterTitle)
                            )} pl-10`}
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
                </div>
              )}

              {/* STEP 4 — REVIEW AND CREATE ACCOUNT */}
              {currentStep === 4 && (
                <div>
                  <div className="mb-6">
                    <span className="text-xs font-bold tracking-wider text-indigo-600 uppercase">
                      Step 4 of 4
                    </span>
                    <h2 className="mt-1 font-display text-xl font-bold text-slate-900 sm:text-2xl">
                      Review and create your account
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      Confirm your details below. You can jump back to any step to
                      make edits before submitting.
                    </p>
                  </div>

                  <div className="space-y-4">
                    {/* Summary: Account Type */}
                    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                          Account Type
                        </h3>
                        <button
                          type="button"
                          onClick={() => handleJumpToStep(1)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                      </div>
                      <p className="mt-2 font-display text-sm font-bold text-slate-900">
                        {formData.role === 'JOB_SEEKER'
                          ? 'Job Seeker'
                          : 'Employer / Recruiter'}
                      </p>
                    </div>

                    {/* Summary: Basic Information */}
                    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                          Basic Information
                        </h3>
                        <button
                          type="button"
                          onClick={() => handleJumpToStep(2)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                      </div>
                      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                        <div>
                          <dt className="text-xs text-slate-500">Full Name</dt>
                          <dd className="font-semibold text-slate-900">
                            {formData.fullName}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-slate-500">Email Address</dt>
                          <dd className="font-semibold text-slate-900">
                            {formData.email}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-slate-500">Password</dt>
                          <dd className="font-mono text-xs font-semibold text-slate-700">
                            {'•'.repeat(Math.min(formData.password.length, 12))} (Set)
                          </dd>
                        </div>
                      </dl>
                    </div>

                    {/* Summary: Role-Specific Details */}
                    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                          {formData.role === 'JOB_SEEKER'
                            ? 'Job Seeker Profile Details'
                            : 'Organization & Recruiter Details'}
                        </h3>
                        <button
                          type="button"
                          onClick={() => handleJumpToStep(3)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                      </div>

                      {formData.role === 'JOB_SEEKER' ? (
                        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                          <div>
                            <dt className="text-xs text-slate-500">
                              Professional Field
                            </dt>
                            <dd className="font-semibold text-slate-900">
                              {formData.jobSeeker.professionalField}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-slate-500">
                              Position / Title
                            </dt>
                            <dd className="font-semibold text-slate-900">
                              {formData.jobSeeker.currentTitle}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-slate-500">
                              Years of Experience
                            </dt>
                            <dd className="font-semibold text-slate-900">
                              {formData.jobSeeker.yearsOfExperience}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-slate-500">Location</dt>
                            <dd className="font-semibold text-slate-900">
                              {formData.jobSeeker.location}
                            </dd>
                          </div>
                        </dl>
                      ) : (
                        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                          <div>
                            <dt className="text-xs text-slate-500">
                              Organization Name
                            </dt>
                            <dd className="font-semibold text-slate-900">
                              {formData.employer.organizationName}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-slate-500">
                              Organization Type
                            </dt>
                            <dd className="font-semibold text-slate-900">
                              {formData.employer.organizationType}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-slate-500">
                              Organization Location
                            </dt>
                            <dd className="font-semibold text-slate-900">
                              {formData.employer.organizationLocation}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-slate-500">
                              Recruiter Position / Title
                            </dt>
                            <dd className="font-semibold text-slate-900">
                              {formData.employer.recruiterTitle}
                            </dd>
                          </div>
                        </dl>
                      )}
                    </div>

                    {/* Ethical AI & Security Note */}
                    <div className="flex items-start gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 py-3 text-xs text-indigo-900">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                      <span>
                        TalentBridge AI uses explainable, evidence-based matching and
                        never automatically rejects or hires candidates. Your password
                        is securely hashed and stored in the platform database.
                      </span>
                    </div>

                    {errors.form && (
                      <div
                        role="alert"
                        className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
                      >
                        {errors.form}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Step Action Footer */}
              <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-6">
                {currentStep > 1 ? (
                  <button
                    type="button"
                    onClick={handleBack}
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-50"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onBackToHome}
                    className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-500 transition-colors hover:text-slate-800"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Cancel
                  </button>
                )}

                {currentStep < 4 ? (
                  <button
                    key="step-next-btn"
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
                  >
                    Next
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    key="step-submit-btn"
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-70"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Creating Account...
                      </>
                    ) : (
                      <>
                        Create Account
                        <CheckCircle2 className="h-4 w-4" />
                      </>
                    )}
                  </button>
                )}
              </div>
            </form>

            {currentStep === 1 && (
              <GoogleAuthSection
                mode="register"
                selectedRole={formData.role ?? undefined}
                disabled={isSubmitting}
                onSuccess={(response) => {
                  if (
                    (response.isNewUser || response.needsRoleDetails) &&
                    onGoogleOnboarding
                  ) {
                    onGoogleOnboarding(response.user, formData.role);
                    return;
                  }
                  onLoginSuccess?.(response.user, true);
                }}
                onAccountExists={(message) => onNavigateToLogin(message)}
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCheck2,
  FlaskConical,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Shield,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import {
  DEFAULT_PROTOTYPE_ACCOUNTS,
  loadAllPrototypeAccounts,
  MockPrototypeAccount,
} from '../data/mockUsersData';
import { AuthenticatedUser, UserRole } from '../types/auth';
import { PlaceholderAction } from '../types/landing';

interface LoginPageProps {
  onBackToHome: () => void;
  onNavigateToRegister: () => void;
  onLoginSuccess: (user: AuthenticatedUser, rememberMe: boolean) => void;
  onOpenPlaceholder: (action: PlaceholderAction) => void;
  redirectNotice?: string | null;
}

interface LoginFormErrors {
  email?: string;
  password?: string;
  form?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REMEMBERED_EMAIL_STORAGE_KEY = 'talentbridge_remembered_email';

const PROTOTYPE_DEMO_ACCOUNTS: MockPrototypeAccount[] =
  DEFAULT_PROTOTYPE_ACCOUNTS;

const getRoleBadgeClasses = (role: UserRole): string => {
  switch (role) {
    case 'job_seeker':
      return 'bg-indigo-50 text-indigo-700 ring-indigo-200/80';
    case 'employer':
      return 'bg-blue-50 text-blue-700 ring-blue-200/80';
    case 'admin':
      return 'bg-violet-50 text-violet-700 ring-violet-200/80';
  }
};

const getRoleIcon = (role: UserRole) => {
  switch (role) {
    case 'job_seeker':
      return Briefcase;
    case 'employer':
      return Building2;
    case 'admin':
      return Shield;
  }
};

export const LoginPage: React.FC<LoginPageProps> = ({
  onBackToHome,
  onNavigateToRegister,
  onLoginSuccess,
  onOpenPlaceholder,
  redirectNotice,
}) => {
  const [email, setEmail] = useState<string>(() => {
    try {
      return window.localStorage.getItem(REMEMBERED_EMAIL_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState<string>('');
  const [rememberMe, setRememberMe] = useState<boolean>(() => {
    try {
      return Boolean(window.localStorage.getItem(REMEMBERED_EMAIL_STORAGE_KEY));
    } catch {
      return false;
    }
  });
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [errors, setErrors] = useState<LoginFormErrors>({});
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [authenticatedUser, setAuthenticatedUser] =
    useState<AuthenticatedUser | null>(null);

  const authTimerRef = useRef<number | null>(null);
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (authTimerRef.current !== null) {
        window.clearTimeout(authTimerRef.current);
      }
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const clearError = (field: keyof LoginFormErrors) => {
    setErrors((prev) => {
      if (!prev[field] && !prev.form) return prev;
      const next = { ...prev };
      delete next[field];
      delete next.form;
      return next;
    });
  };

  const validateForm = (): LoginFormErrors => {
    const nextErrors: LoginFormErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      nextErrors.email = 'Email address is required.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      nextErrors.email =
        'Please enter a valid email address (e.g., name@domain.com).';
    }

    if (!password) {
      nextErrors.password = 'Password is required.';
    }

    return nextErrors;
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isLoading || authenticatedUser) return;

    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setIsLoading(true);

    const normalizedEmail = email.trim().toLowerCase();

    // Simulated authentication latency for prototype feedback
    authTimerRef.current = window.setTimeout(() => {
      const allAccounts = loadAllPrototypeAccounts();
      const matchedAccount = allAccounts.find(
        (account) =>
          account.email.toLowerCase() === normalizedEmail &&
          account.password === password
      );

      if (!matchedAccount) {
        setIsLoading(false);
        setErrors({
          form: 'Invalid email address or password. Please verify your credentials or use one of the prototype demo accounts below.',
        });
        return;
      }

      try {
        if (rememberMe) {
          window.localStorage.setItem(
            REMEMBERED_EMAIL_STORAGE_KEY,
            matchedAccount.email
          );
        } else {
          window.localStorage.removeItem(REMEMBERED_EMAIL_STORAGE_KEY);
        }
      } catch {
        // Ignore storage restrictions in private browsing environments
      }

      const sessionUser: AuthenticatedUser = {
        id: matchedAccount.id,
        fullName: matchedAccount.fullName,
        email: matchedAccount.email,
        role: matchedAccount.role,
        roleLabel: matchedAccount.roleLabel,
        organizationOrField: matchedAccount.organizationOrField,
        targetDashboardFile: matchedAccount.targetDashboardFile,
        targetRoute: matchedAccount.targetRoute,
      };

      setIsLoading(false);
      setAuthenticatedUser(sessionUser);

      // Brief confirmation before role-based dashboard redirection
      redirectTimerRef.current = window.setTimeout(() => {
        onLoginSuccess(sessionUser, rememberMe);
      }, 900);
    }, 650);
  };

  const handleFillDemoAccount = (account: MockPrototypeAccount) => {
    if (isLoading || authenticatedUser) return;
    setEmail(account.email);
    setPassword(account.password);
    setErrors({});
  };

  const handleForgotPassword = () => {
    onOpenPlaceholder({
      title: 'Forgot Password',
      subtitle: 'Temporary Prototype Placeholder',
      targetScreen: '/forgot-password',
      description:
        'Password recovery and email reset verification are not yet implemented in this frontend prototype. Please sign in using one of the prototype demo credentials provided on the Login page.',
      closeLabel: 'Back to Login',
    });
  };

  const inputBaseClass = (hasError: boolean) =>
    `w-full rounded-xl border bg-white py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 ${
      hasError
        ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
        : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 lg:grid lg:grid-cols-12">
      {/* LEFT PANEL — Brand Identity, Welcome Copy & AI Recruitment Graphic */}
      <aside className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white lg:col-span-5 xl:col-span-6">
        {/* Decorative ambient glow & subtle grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundSize: '32px 32px',
            backgroundImage:
              'linear-gradient(to right, rgba(148, 163, 184, 0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.22) 1px, transparent 1px)',
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-indigo-500/25 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 right-0 h-80 w-80 rounded-full bg-blue-500/20 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative z-10 flex h-full flex-col justify-between px-6 py-7 sm:px-10 sm:py-10 lg:px-12 lg:py-12">
          {/* Top Brand Logo (navigates to Landing Page) */}
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={onBackToHome}
              className="rounded-xl text-left transition-opacity hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:ring-offset-2 focus:ring-offset-slate-900"
              aria-label="Return to TalentBridge AI Landing Page"
            >
              <BrandLogo variant="light" />
            </button>

            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Home
            </button>
          </div>

          {/* Center Welcome Copy + Decorative AI Recruitment Graphic */}
          <div className="my-7 lg:my-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-xs font-semibold text-indigo-200">
              <Sparkles className="h-3.5 w-3.5 text-indigo-300" />
              <span>AI Talent &amp; Opportunity Matching</span>
            </div>

            <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl xl:text-[2.65rem] xl:leading-[1.12]">
              Welcome Back
            </h1>

            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-300 sm:text-base">
              Sign in to review evidence-backed job matches, manage recruitment
              pipelines, or oversee platform governance—all from your
              role-specific workspace.
            </p>

            {/* Decorative AI Recruitment & Matching Illustration Card */}
            <div
              className="mt-8 hidden rounded-2xl border border-white/10 bg-white/[0.06] p-5 shadow-2xl backdrop-blur-md md:block"
              aria-hidden="true"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  <span className="text-[11px] font-semibold tracking-wider text-indigo-200 uppercase">
                    Explainable Matching Engine
                  </span>
                </div>
                <span className="rounded-md bg-indigo-500/25 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-200 ring-1 ring-indigo-400/30">
                  94% Verified Fit
                </span>
              </div>

              {/* Visual Node Graph: CV -> AI Score -> Opportunity */}
              <div className="mt-4 grid grid-cols-11 items-center gap-2">
                {/* Node 1: Candidate CV */}
                <div className="col-span-4 rounded-xl border border-white/10 bg-slate-900/70 p-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300">
                    <FileCheck2 className="h-4 w-4" />
                  </div>
                  <p className="mt-2 text-xs font-semibold text-white">
                    Structured CV
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Skills &amp; licenses
                  </p>
                </div>

                {/* Connector */}
                <div className="col-span-3 flex flex-col items-center justify-center">
                  <svg
                    className="h-10 w-full text-indigo-400"
                    viewBox="0 0 96 40"
                    fill="none"
                  >
                    <path
                      d="M4 20H92"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeDasharray="4 4"
                      strokeOpacity="0.6"
                    />
                    <circle
                      cx="48"
                      cy="20"
                      r="14"
                      fill="url(#loginCoreGrad)"
                      fillOpacity="0.95"
                    />
                    <path
                      d="M43 20l3 3 7-7"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <defs>
                      <linearGradient
                        id="loginCoreGrad"
                        x1="34"
                        y1="6"
                        x2="62"
                        y2="34"
                        gradientUnits="userSpaceOnUse"
                      >
                        <stop stopColor="#6366F1" />
                        <stop offset="1" stopColor="#2563EB" />
                      </linearGradient>
                    </defs>
                  </svg>
                  <span className="mt-0.5 font-mono text-[10px] font-medium text-indigo-300">
                    AI Scoring
                  </span>
                </div>

                {/* Node 2: Opportunity */}
                <div className="col-span-4 rounded-xl border border-white/10 bg-slate-900/70 p-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/20 text-blue-300">
                    <UserCheck className="h-4 w-4" />
                  </div>
                  <p className="mt-2 text-xs font-semibold text-white">
                    Role Shortlist
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Human-reviewed
                  </p>
                </div>
              </div>

              {/* Evidence Chips */}
              <div className="mt-4 flex flex-wrap gap-2">
                {[
                  'Evidence-Backed Criteria',
                  'Role-Based Portals',
                  'Zero Auto-Rejections',
                ].map((chip) => (
                  <span
                    key={chip}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200"
                  >
                    <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                    {chip}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom Platform Trust Statement */}
          <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-xs leading-relaxed text-slate-300">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
            <span>
              <strong className="font-semibold text-white">
                Human-in-the-Loop Guarantee:
              </strong>{' '}
              TalentBridge AI explains every match score transparently and keeps
              final hiring decisions strictly under human control.
            </span>
          </div>
        </div>
      </aside>

      {/* RIGHT PANEL — Login Form & Prototype Demo Credentials */}
      <main className="bg-hero-mesh relative flex flex-1 flex-col justify-between px-4 py-8 sm:px-8 sm:py-10 lg:col-span-7 lg:px-12 xl:col-span-6">
        <div className="bg-subtle-grid pointer-events-none absolute inset-0 opacity-45" />

        {/* Top Navigation Row (Desktop / Tablet) */}
        <div className="relative z-10 mx-auto hidden w-full max-w-md items-center justify-between lg:flex">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-white/80 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </button>

          <button
            type="button"
            onClick={onNavigateToRegister}
            className="text-sm font-semibold text-indigo-600 transition-colors hover:text-indigo-800"
          >
            Create an account
          </button>
        </div>

        {/* Centered Login Card + Prototype Credentials */}
        <div className="relative z-10 mx-auto my-auto w-full max-w-md py-4 lg:py-8">
          {/* Route protection notice (if redirected from protected dashboard route) */}
          {redirectNotice && !authenticatedUser && (
            <div
              role="status"
              className="mb-4 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs leading-relaxed text-amber-900 shadow-sm"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{redirectNotice}</span>
            </div>
          )}

          {/* Main Login Form Card */}
          <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-elevated sm:p-8">
            <div className="mb-6">
              <p className="text-xs font-bold tracking-wider text-indigo-600 uppercase">
                Account Sign In
              </p>
              <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-slate-900">
                Sign in to TalentBridge AI
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Enter your email and password to access your dashboard.
              </p>
            </div>

            {/* Simulated Authentication Success Banner */}
            {authenticatedUser && (
              <div
                role="status"
                aria-live="polite"
                className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-sm text-emerald-900"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  <div className="min-w-0 flex-1">
                    <p className="font-display font-bold text-emerald-950">
                      Login successful — Welcome, {authenticatedUser.fullName}!
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                      Authenticated as{' '}
                      <span className="font-semibold">
                        {authenticatedUser.roleLabel}
                      </span>
                      . Redirecting to{' '}
                      <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-900">
                        {authenticatedUser.targetDashboardFile}
                      </code>
                      ...
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        onLoginSuccess(authenticatedUser, rememberMe)
                      }
                      className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 underline-offset-2 hover:text-emerald-900 hover:underline"
                    >
                      Go to dashboard now
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Authentication Error Alert */}
            {errors.form && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs leading-relaxed text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{errors.form}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              {/* Email Input */}
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Email address <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@organization.com"
                    value={email}
                    disabled={isLoading || Boolean(authenticatedUser)}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearError('email');
                    }}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={
                      errors.email ? 'login-email-error' : undefined
                    }
                    className={`${inputBaseClass(Boolean(errors.email))} pl-10 pr-3.5`}
                  />
                </div>
                {errors.email && (
                  <p
                    id="login-email-error"
                    className="mt-1.5 text-xs font-medium text-red-600"
                  >
                    {errors.email}
                  </p>
                )}
              </div>

              {/* Password Input with Show/Hide Control */}
              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    disabled={isLoading || Boolean(authenticatedUser)}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearError('password');
                    }}
                    aria-invalid={Boolean(errors.password)}
                    aria-describedby={
                      errors.password ? 'login-password-error' : undefined
                    }
                    className={`${inputBaseClass(Boolean(errors.password))} pl-10 pr-11`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    disabled={isLoading || Boolean(authenticatedUser)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p
                    id="login-password-error"
                    className="mt-1.5 text-xs font-medium text-red-600"
                  >
                    {errors.password}
                  </p>
                )}
              </div>

              {/* Remember Me + Forgot Password Row */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="login-remember"
                  className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-600 select-none"
                >
                  <input
                    id="login-remember"
                    type="checkbox"
                    checked={rememberMe}
                    disabled={isLoading || Boolean(authenticatedUser)}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1"
                  />
                  <span>Remember me</span>
                </label>

                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-sm font-semibold text-indigo-600 transition-colors hover:text-indigo-800 focus:outline-none focus:underline"
                >
                  Forgot Password?
                </button>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading || Boolean(authenticatedUser)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : authenticatedUser ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Signed In — Redirecting...
                  </>
                ) : (
                  <>
                    Login
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            {/* OR Divider */}
            <div className="relative my-6" role="separator">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-white px-3 text-xs font-semibold tracking-wider text-slate-400 uppercase">
                  OR
                </span>
              </div>
            </div>

            {/* Create an Account Link */}
            <div className="text-center">
              <p className="text-sm text-slate-600">
                New to TalentBridge AI?{' '}
                <button
                  type="button"
                  onClick={onNavigateToRegister}
                  className="font-semibold text-indigo-600 transition-colors hover:text-indigo-800 hover:underline focus:outline-none focus:underline"
                >
                  Create an account
                </button>
              </p>
            </div>
          </div>

          {/* Prototype Demo Credentials Card */}
          <section
            aria-label="Prototype demo credentials"
            className="mt-5 rounded-2xl border border-indigo-200/80 bg-white/90 p-4 shadow-soft backdrop-blur-sm sm:p-5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <FlaskConical className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display text-xs font-bold tracking-wide text-slate-900 uppercase">
                    Prototype Demo Credentials
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Simulated authentication — role is determined by account
                  </p>
                </div>
              </div>
              <span className="shrink-0 whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200">
                Prototype Only
              </span>
            </div>

            <div className="mt-3 space-y-2">
              {PROTOTYPE_DEMO_ACCOUNTS.map((account) => {
                const RoleIcon = getRoleIcon(account.role);
                return (
                  <div
                    key={account.id}
                    className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2.5 transition-colors hover:border-indigo-200 hover:bg-white sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ${getRoleBadgeClasses(
                            account.role
                          )}`}
                        >
                          <RoleIcon className="h-3 w-3" />
                          {account.roleLabel}
                        </span>
                        <span className="truncate text-[11px] text-slate-500">
                          → {account.targetDashboardFile.replace('.tsx', '')}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[11px] text-slate-700">
                        <span className="truncate">{account.email}</span>
                        <span className="text-slate-300" aria-hidden="true">
                          |
                        </span>
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <KeyRound className="h-3 w-3 text-slate-400" />
                          {account.password}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleFillDemoAccount(account)}
                      disabled={isLoading || Boolean(authenticatedUser)}
                      className="shrink-0 self-start rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm transition-colors hover:border-indigo-300 hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 sm:self-center"
                    >
                      Use
                    </button>
                  </div>
                );
              })}
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
              Click <strong className="font-semibold text-slate-700">Use</strong>{' '}
              to populate the form, then click{' '}
              <strong className="font-semibold text-slate-700">Login</strong>.
              These demo accounts are placeholders for prototype testing and
              will be replaced by real backend authentication.
            </p>
          </section>
        </div>

        {/* Subtle Footer Note */}
        <div className="relative z-10 mx-auto mt-4 flex w-full max-w-md items-center justify-between text-xs text-slate-500">
          <span>&copy; {new Date().getFullYear()} TalentBridge AI</span>
          <span>Screen 3 — Login Prototype</span>
        </div>
      </main>
    </div>
  );
};

import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { ApiError } from '../services/api';
import { requestPasswordResetApi } from '../services/authService';

interface ForgotPasswordPageProps {
  onBackToHome: () => void;
  onBackToLogin: () => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ForgotPasswordPage: React.FC<ForgotPasswordPageProps> = ({
  onBackToHome,
  onBackToLogin,
}) => {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmed = email.trim();
    if (!trimmed) {
      setEmailError('Email address is required.');
      return;
    }
    if (!EMAIL_REGEX.test(trimmed)) {
      setEmailError(
        'Please enter a valid email address (e.g., name@domain.com).'
      );
      return;
    }

    setEmailError(null);
    setFormError(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const response = await requestPasswordResetApi(trimmed.toLowerCase());
      setSuccessMessage(
        response.message ||
          'If an account exists for that email address, a password reset link has been sent.'
      );
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Unable to process your request right now. Please try again.';
      setFormError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 lg:grid lg:grid-cols-12">
      {/* LEFT PANEL — Brand Identity */}
      <aside className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white lg:col-span-5 xl:col-span-6">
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
              onClick={onBackToLogin}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Login
            </button>
          </div>

          <div className="my-10 lg:my-auto lg:py-12">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-xs font-semibold text-indigo-200">
              <Sparkles className="h-3.5 w-3.5 text-indigo-300" />
              <span>Account Security &amp; Recovery</span>
            </div>

            <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl xl:text-[2.65rem] xl:leading-[1.12]">
              Recover Your Account
            </h1>

            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-300 sm:text-base">
              Password reset links are cryptographically generated, single-use,
              and expire automatically after 30 minutes to keep your account
              protected.
            </p>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-xs leading-relaxed text-slate-300">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
            <span>
              <strong className="font-semibold text-white">
                Google Sign-In Accounts:
              </strong>{' '}
              If you registered exclusively with Google, continue using the
              Google Sign-In button on the login screen.
            </span>
          </div>
        </div>
      </aside>

      {/* RIGHT PANEL — Forgot Password Form */}
      <main className="relative flex flex-1 flex-col justify-between px-4 py-8 sm:px-8 lg:col-span-7 lg:px-12 xl:col-span-6">
        <div className="relative z-10 mx-auto flex w-full max-w-md items-center justify-between">
          <button
            type="button"
            onClick={onBackToLogin}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Login
          </button>
        </div>

        <div className="relative z-10 mx-auto my-auto w-full max-w-md py-6 lg:py-8">
          <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-elevated sm:p-8">
            <div className="mb-6">
              <p className="text-xs font-bold tracking-wider text-indigo-600 uppercase">
                Password Recovery
              </p>
              <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-slate-900">
                Forgot Password?
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Enter your registered email address and we&apos;ll send you a
                link to reset your password.
              </p>
            </div>

            {successMessage ? (
              <div className="space-y-5">
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-sm text-emerald-900"
                >
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                    <div className="min-w-0 flex-1">
                      <p className="font-display font-bold text-emerald-950">
                        Check your email
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-emerald-800 sm:text-sm">
                        {successMessage}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    onClick={onBackToLogin}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Login
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSuccessMessage(null);
                      setFormError(null);
                    }}
                    className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
                  >
                    Try another email
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-5">
                {formError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs leading-relaxed text-red-800 sm:text-sm"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    <span>{formError}</span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="forgot-email"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Registered Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      id="forgot-email"
                      type="email"
                      autoComplete="email"
                      required
                      disabled={isSubmitting}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (emailError) setEmailError(null);
                        if (formError) setFormError(null);
                      }}
                      placeholder="you@example.com"
                      className={`w-full rounded-xl border bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-50 ${
                        emailError
                          ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                          : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
                      }`}
                    />
                  </div>
                  {emailError && (
                    <p className="mt-1.5 text-xs font-medium text-red-600">
                      {emailError}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Sending Reset Link...
                    </>
                  ) : (
                    <>
                      Send Reset Link
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>

                <div className="border-t border-slate-100 pt-4 text-center">
                  <button
                    type="button"
                    onClick={onBackToLogin}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 transition-colors hover:text-indigo-800 sm:text-sm"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back to Login
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        <p className="mx-auto w-full max-w-md text-center text-xs text-slate-400">
          Protected by single-use expiring verification tokens.
        </p>
      </main>
    </div>
  );
};

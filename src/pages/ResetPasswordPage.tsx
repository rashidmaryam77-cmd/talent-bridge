import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { ApiError } from '../services/api';
import { resetPasswordApi, verifyResetTokenApi } from '../services/authService';

interface ResetPasswordPageProps {
  token: string;
  onBackToHome: () => void;
  onBackToLogin: (successNotice?: string) => void;
  onRequestNewLink: () => void;
}

export const ResetPasswordPage: React.FC<ResetPasswordPageProps> = ({
  token,
  onBackToHome,
  onBackToLogin,
  onRequestNewLink,
}) => {
  const [verifying, setVerifying] = useState(true);
  const [tokenError, setTokenError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  useEffect(() => {
    let active = true;
    const trimmed = token.trim();
    if (!trimmed) {
      setTokenError(
        'This password reset link is missing a verification token. Please request a new reset link.'
      );
      setVerifying(false);
      return;
    }

    setVerifying(true);
    setTokenError(null);
    verifyResetTokenApi(trimmed)
      .then(() => {
        if (active) setTokenError(null);
      })
      .catch((err) => {
        if (!active) return;
        const msg =
          err instanceof ApiError
            ? err.message
            : 'This password reset link is invalid or has expired. Please request a new reset link.';
        setTokenError(msg);
      })
      .finally(() => {
        if (active) setVerifying(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const passwordStrength = useMemo(() => {
    const lengthOk = newPassword.length >= 8;
    const hasLetter = /[A-Za-z]/.test(newPassword);
    const hasNumber = /\d/.test(newPassword);
    const hasSymbol = /[^A-Za-z0-9]/.test(newPassword);
    const matches =
      Boolean(confirmNewPassword) && newPassword === confirmNewPassword;

    let score = 0;
    if (lengthOk) score += 1;
    if (hasLetter) score += 1;
    if (hasNumber) score += 1;
    if (hasSymbol || newPassword.length >= 12) score += 1;

    const label =
      !newPassword
        ? ''
        : score <= 1
          ? 'Weak'
          : score === 2
            ? 'Fair'
            : score === 3
              ? 'Good'
              : 'Strong';

    return { lengthOk, hasLetter, hasNumber, matches, score, label };
  }, [newPassword, confirmNewPassword]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting || resetDone) return;

    if (newPassword.length < 8) {
      setFormError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword.length > 128) {
      setFormError('New password cannot exceed 128 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setFormError('New password and confirmation do not match.');
      return;
    }

    setFormError(null);
    setIsSubmitting(true);

    try {
      const response = await resetPasswordApi(
        token.trim(),
        newPassword,
        confirmNewPassword
      );
      setResetDone(true);
      const notice =
        response.message ||
        'Your password has been reset successfully. Please sign in with your new password.';
      window.setTimeout(() => {
        onBackToLogin(notice);
      }, 900);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Unable to reset your password right now. Please try again.';
      if (
        message.toLowerCase().includes('expired') ||
        message.toLowerCase().includes('already been used') ||
        message.toLowerCase().includes('invalid')
      ) {
        setTokenError(message);
      } else {
        setFormError(message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const strengthColor =
    passwordStrength.score <= 1
      ? 'bg-rose-500'
      : passwordStrength.score === 2
        ? 'bg-amber-500'
        : passwordStrength.score === 3
          ? 'bg-blue-500'
          : 'bg-emerald-500';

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
              onClick={() => onBackToLogin()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Login
            </button>
          </div>

          <div className="my-10 lg:my-auto lg:py-12">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-xs font-semibold text-indigo-200">
              <Sparkles className="h-3.5 w-3.5 text-indigo-300" />
              <span>Verified Password Reset</span>
            </div>

            <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl xl:text-[2.65rem] xl:leading-[1.12]">
              Create a New Password
            </h1>

            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-300 sm:text-base">
              Choose a strong password of at least 8 characters. Once saved,
              this reset link is permanently invalidated and you can sign in
              immediately.
            </p>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-xs leading-relaxed text-slate-300">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
            <span>
              <strong className="font-semibold text-white">
                End-to-End Hashing:
              </strong>{' '}
              Passwords are salted and hashed with bcrypt before being stored in
              TalentBridge AI.
            </span>
          </div>
        </div>
      </aside>

      {/* RIGHT PANEL — Reset Password Card */}
      <main className="relative flex flex-1 flex-col justify-between px-4 py-8 sm:px-8 lg:col-span-7 lg:px-12 xl:col-span-6">
        <div className="relative z-10 mx-auto flex w-full max-w-md items-center justify-between">
          <button
            type="button"
            onClick={() => onBackToLogin()}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Login
          </button>
        </div>

        <div className="relative z-10 mx-auto my-auto w-full max-w-md py-6 lg:py-8">
          <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-elevated sm:p-8">
            {verifying ? (
              <div className="py-10 text-center">
                <Loader2 className="mx-auto h-8 w-8 animate-spin text-indigo-600" />
                <h2 className="mt-4 font-display text-lg font-extrabold text-slate-900">
                  Verifying reset link...
                </h2>
                <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                  Confirming that your verification token is valid and active.
                </p>
              </div>
            ) : tokenError ? (
              <div className="space-y-5">
                <div>
                  <p className="text-xs font-bold tracking-wider text-rose-600 uppercase">
                    Link Verification Failed
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-slate-900">
                    Reset Link Unavailable
                  </h2>
                </div>

                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3.5 text-xs leading-relaxed text-red-800 sm:text-sm"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <span>{tokenError}</span>
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    onClick={onRequestNewLink}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md"
                  >
                    Request a New Reset Link
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onBackToLogin()}
                    className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
                  >
                    Back to Login
                  </button>
                </div>
              </div>
            ) : resetDone ? (
              <div className="space-y-5 py-4">
                <div
                  role="status"
                  className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-sm text-emerald-900"
                >
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                    <div>
                      <p className="font-display font-bold text-emerald-950">
                        Password Reset Complete
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-emerald-800 sm:text-sm">
                        Your password has been updated. Redirecting you to Sign
                        In...
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="mb-6">
                  <p className="text-xs font-bold tracking-wider text-indigo-600 uppercase">
                    Reset Password
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-slate-900">
                    Set a New Password
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600">
                    Enter and confirm your new password below.
                  </p>
                </div>

                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                  {formError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs leading-relaxed text-red-800 sm:text-sm"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                      <span>{formError}</span>
                    </div>
                  )}

                  {/* New Password */}
                  <div>
                    <label
                      htmlFor="reset-new-password"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      New Password
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                      <input
                        id="reset-new-password"
                        type={showNewPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={8}
                        disabled={isSubmitting}
                        value={newPassword}
                        onChange={(e) => {
                          setNewPassword(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        placeholder="At least 8 characters"
                        className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition-colors focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        aria-label={
                          showNewPassword
                            ? 'Hide new password'
                            : 'Show new password'
                        }
                        className="absolute right-3 top-2.5 rounded p-0.5 text-slate-400 hover:text-slate-700"
                      >
                        {showNewPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>

                    {/* Password Strength Indicator */}
                    {newPassword && (
                      <div className="mt-2.5 space-y-2">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-medium text-slate-500">
                            Password strength
                          </span>
                          <span className="font-bold text-slate-700">
                            {passwordStrength.label}
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-1">
                          {[1, 2, 3, 4].map((level) => (
                            <div
                              key={level}
                              className={`h-1.5 rounded-full transition-colors ${
                                passwordStrength.score >= level
                                  ? strengthColor
                                  : 'bg-slate-200'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Confirm New Password */}
                  <div>
                    <label
                      htmlFor="reset-confirm-password"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                      <input
                        id="reset-confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={8}
                        disabled={isSubmitting}
                        value={confirmNewPassword}
                        onChange={(e) => {
                          setConfirmNewPassword(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        placeholder="Re-enter your new password"
                        className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition-colors focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={
                          showConfirmPassword
                            ? 'Hide confirm password'
                            : 'Show confirm password'
                        }
                        className="absolute right-3 top-2.5 rounded p-0.5 text-slate-400 hover:text-slate-700"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Validation checklist */}
                  <ul className="space-y-1 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs">
                    <li
                      className={`flex items-center gap-2 ${
                        passwordStrength.lengthOk
                          ? 'font-medium text-emerald-700'
                          : 'text-slate-500'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5 shrink-0" />
                      At least 8 characters long
                    </li>
                    <li
                      className={`flex items-center gap-2 ${
                        passwordStrength.matches
                          ? 'font-medium text-emerald-700'
                          : 'text-slate-500'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5 shrink-0" />
                      Passwords match
                    </li>
                  </ul>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Resetting Password...
                      </>
                    ) : (
                      <>
                        Reset Password
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>

        <p className="mx-auto w-full max-w-md text-center text-xs text-slate-400">
          Your reset link expires automatically once used.
        </p>
      </main>
    </div>
  );
};

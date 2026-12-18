import React, { useState } from 'react';
import { GoogleLogin, type CredentialResponse } from '@react-oauth/google';
import { AlertCircle, Loader2 } from 'lucide-react';
import { ApiError } from '../services/api';
import {
  loginWithGoogle,
  type GoogleAuthResponse,
} from '../services/authService';

interface GoogleAuthSectionProps {
  mode: 'login' | 'register';
  selectedRole?: 'JOB_SEEKER' | 'EMPLOYER';
  rememberMe?: boolean;
  disabled?: boolean;
  onSuccess: (response: GoogleAuthResponse) => void;
  onAccountNotFound?: (info: {
    message: string;
    email?: string;
    name?: string;
  }) => void;
  onAccountExists?: (message: string) => void;
}

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || '';

const GoogleMark: React.FC = () => (
  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
    />
    <path
      fill="#34A853"
      d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
    />
    <path
      fill="#EA4335"
      d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
    />
  </svg>
);

export const GoogleAuthSection: React.FC<GoogleAuthSectionProps> = ({
  mode,
  selectedRole,
  rememberMe = true,
  disabled = false,
  onSuccess,
  onAccountNotFound,
  onAccountExists,
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accountExistsMessage, setAccountExistsMessage] = useState<string | null>(
    null
  );
  const [showSetupNotice, setShowSetupNotice] = useState(false);

  const label =
    mode === 'register' ? 'Sign up with Google' : 'Sign in with Google';
  const intent: 'login' | 'signup' = mode === 'register' ? 'signup' : 'login';

  const handleGoogleSuccess = async (
    credentialResponse: CredentialResponse
  ) => {
    if (!credentialResponse.credential) {
      setError('Google did not return a valid sign-in credential.');
      return;
    }

    setError(null);
    setAccountExistsMessage(null);
    setIsLoading(true);
    try {
      const response = await loginWithGoogle(
        credentialResponse.credential,
        intent,
        selectedRole,
        rememberMe
      );
      setIsLoading(false);
      onSuccess(response);
    } catch (err) {
      setIsLoading(false);
      if (err instanceof ApiError) {
        const code =
          typeof err.data?.code === 'string' ? err.data.code : undefined;

        if (
          mode === 'login' &&
          (err.status === 404 || code === 'ACCOUNT_NOT_FOUND')
        ) {
          const email =
            typeof err.data?.email === 'string' ? err.data.email : undefined;
          const name =
            typeof err.data?.name === 'string' ? err.data.name : undefined;
          setError(err.message);
          onAccountNotFound?.({ message: err.message, email, name });
          return;
        }

        if (
          mode === 'register' &&
          (err.status === 409 || code === 'ACCOUNT_EXISTS')
        ) {
          setAccountExistsMessage(err.message);
          return;
        }

        setError(err.message);
        return;
      }

      setError('Unable to continue with Google right now. Please try again.');
    }
  };

  return (
    <div className="mt-5">
      <div className="relative my-5" role="separator">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-slate-200" />
        </div>
        <div className="relative flex justify-center">
          <span className="bg-white px-3 text-xs font-semibold tracking-wider text-slate-400 uppercase">
            OR
          </span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {accountExistsMessage && (
        <div
          role="alert"
          className="mb-3 flex items-start justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>{accountExistsMessage}</span>
          </div>
          {onAccountExists && (
            <button
              type="button"
              onClick={() => onAccountExists(accountExistsMessage)}
              className="shrink-0 font-semibold text-indigo-700 underline hover:text-indigo-900"
            >
              Sign in
            </button>
          )}
        </div>
      )}

      {showSetupNotice && (
        <div
          role="status"
          className="mb-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>Google Client ID not configured in .env</span>
        </div>
      )}

      <div
        className={`flex justify-center ${
          disabled || isLoading ? 'pointer-events-none opacity-60' : ''
        }`}
      >
        {isLoading ? (
          <div className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-sm font-semibold text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
            Verifying Google account...
          </div>
        ) : googleClientId ? (
          <GoogleLogin
            onSuccess={(res) => void handleGoogleSuccess(res)}
            onError={() =>
              setError('Google Sign-In was cancelled or failed. Please try again.')
            }
            theme="outline"
            size="large"
            shape="rectangular"
            text={mode === 'register' ? 'signup_with' : 'signin_with'}
            width="320"
          />
        ) : (
          <button
            type="button"
            disabled={disabled}
            onClick={() => setShowSetupNotice(true)}
            className="inline-flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <GoogleMark />
            <span>{label}</span>
          </button>
        )}
      </div>
    </div>
  );
};

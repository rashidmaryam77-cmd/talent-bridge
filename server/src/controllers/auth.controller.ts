import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import {
  authenticateUser,
  authenticateWithGoogle,
  changeAccountPassword,
  completeGoogleOnboarding,
  deleteUserAccount,
  recordAuthAuditEvent,
  registerAccount,
  requestPasswordReset,
  resetPasswordWithToken,
  verifyPasswordResetToken,
} from '../services/auth.service.js';
import {
  clearAuthCookie,
  generateCsrfToken,
  setAuthCookie,
  setCsrfCookie,
} from '../utils/jwt.js';
import type {
  ChangePasswordInput,
  DeleteAccountInput,
  ForgotPasswordInput,
  GoogleAuthInput,
  GoogleOnboardingInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from '../validators/auth.validator.js';

function ensureCsrfCookie(req: Request, res: Response): string {
  const existing = req.cookies?.[env.CSRF_COOKIE_NAME];
  if (typeof existing === 'string' && existing.length >= 32) {
    return existing;
  }
  const token = generateCsrfToken();
  setCsrfCookie(res, token);
  return token;
}

export const getCsrfToken = (req: Request, res: Response): void => {
  const csrfToken = ensureCsrfCookie(req, res);
  res.status(200).json({
    status: 'ok',
    csrfToken,
  });
};

export const register = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await registerAccount(req.body as RegisterInput);

    const token = signAuthTokenWrapper(user.userId, user.email, user.role, false);
    setAuthCookie(res, token, false);

    const csrfToken = generateCsrfToken();
    setCsrfCookie(res, csrfToken);

    await recordAuthAuditEvent(user.userId, 'USER_LOGGED_IN');

    res.status(201).json({
      status: 'ok',
      message: 'Account registered successfully.',
      user,
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const body = req.body as LoginInput;
    const user = await authenticateUser(body);

    const token = signAuthTokenWrapper(user.userId, user.email, user.role, body.rememberMe);
    setAuthCookie(res, token, body.rememberMe);

    const csrfToken = generateCsrfToken();
    setCsrfCookie(res, csrfToken);

    res.status(200).json({
      status: 'ok',
      message: 'Signed in successfully.',
      user,
    });
  } catch (error) {
    next(error);
  }
};

export const googleAuth = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const body = req.body as GoogleAuthInput;
    const result = await authenticateWithGoogle(body);

    if (result.outcome === 'ACCOUNT_NOT_FOUND') {
      res.status(404).json({
        status: 'error',
        error:
          'No account found for this Google email. Please create an account first.',
        message:
          'No account found for this Google email. Please create an account first.',
        code: 'ACCOUNT_NOT_FOUND',
        email: result.email,
        name: result.name,
      });
      return;
    }

    if (result.outcome === 'ACCOUNT_EXISTS') {
      res.status(409).json({
        status: 'error',
        error:
          'An account with this Google email already exists. Please sign in instead.',
        message:
          'An account with this Google email already exists. Please sign in instead.',
        code: 'ACCOUNT_EXISTS',
      });
      return;
    }

    const token = signAuthTokenWrapper(
      result.user.userId,
      result.user.email,
      result.user.role,
      body.rememberMe
    );
    setAuthCookie(res, token, body.rememberMe);

    const csrfToken = generateCsrfToken();
    setCsrfCookie(res, csrfToken);

    res.status(200).json({
      status: 'ok',
      message: 'Signed in successfully.',
      token,
      user: result.user,
      isNewUser: result.isNewUser,
      needsRoleDetails: result.needsRoleDetails,
    });
  } catch (error) {
    next(error);
  }
};

export const googleOnboarding = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const body = req.body as GoogleOnboardingInput;
    const user = await completeGoogleOnboarding(req.user!.userId, body);

    const token = signAuthTokenWrapper(user.userId, user.email, user.role, true);
    setAuthCookie(res, token, true);

    const csrfToken = generateCsrfToken();
    setCsrfCookie(res, csrfToken);

    res.status(200).json({
      status: 'ok',
      message: 'Onboarding completed successfully.',
      token,
      user,
    });
  } catch (error) {
    next(error);
  }
};

export const logout = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  clearAuthCookie(res);
  try {
    if (req.user) {
      await recordAuthAuditEvent(req.user.userId, 'USER_LOGGED_OUT');
    }
    res.status(200).json({
      status: 'ok',
      message: 'Logged out successfully.',
    });
  } catch (error) {
    next(error);
  }
};

export const me = (req: Request, res: Response): void => {
  ensureCsrfCookie(req, res);
  res.status(200).json({
    status: 'ok',
    user: req.user,
  });
};

export const checkRoleAccess = (req: Request, res: Response): void => {
  res.status(200).json({
    status: 'ok',
    role: req.user?.role,
    message: `Authorized as ${req.user?.role}.`,
  });
};

export const updatePassword = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    await changeAccountPassword(
      req.user!.userId,
      req.body as ChangePasswordInput
    );
    res.status(200).json({
      status: 'ok',
      message: 'Password updated successfully.',
    });
  } catch (error) {
    next(error);
  }
};

export const deleteAccount = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    await deleteUserAccount(
      req.user!.userId,
      req.body as DeleteAccountInput
    );
    clearAuthCookie(res);
    res.status(200).json({
      status: 'ok',
      message: 'Your account and associated personal data have been permanently deleted.',
    });
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    await requestPasswordReset(req.body as ForgotPasswordInput);
    res.status(200).json({
      status: 'ok',
      message:
        'If an account exists for that email address, a password reset link has been sent. Please check your inbox and spam folder.',
    });
  } catch (error) {
    next(error);
  }
};

export const verifyResetToken = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = String(req.query.token || '');
    await verifyPasswordResetToken(token);
    res.status(200).json({
      status: 'ok',
      valid: true,
    });
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    await resetPasswordWithToken(req.body as ResetPasswordInput);
    res.status(200).json({
      status: 'ok',
      message:
        'Your password has been reset successfully. You can now sign in with your new password.',
    });
  } catch (error) {
    next(error);
  }
};

import { signAuthToken as signAuthTokenWrapper } from '../utils/jwt.js';

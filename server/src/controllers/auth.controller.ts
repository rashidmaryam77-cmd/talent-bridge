import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import {
  authenticateUser,
  changeAccountPassword,
  recordAuthAuditEvent,
  registerAccount,
} from '../services/auth.service.js';
import {
  clearAuthCookie,
  generateCsrfToken,
  setAuthCookie,
  setCsrfCookie,
} from '../utils/jwt.js';
import type {
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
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
    ensureCsrfCookie(req, res);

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

import { signAuthToken as signAuthTokenWrapper } from '../utils/jwt.js';

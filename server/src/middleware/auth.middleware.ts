import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { buildSafeUser, isAccountActive } from '../services/auth.service.js';
import { USER_ROLES, type UserRole } from '../types/auth.js';
import { clearAuthCookie, verifyAuthToken } from '../utils/jwt.js';

export const requireAuth = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = req.cookies?.[env.AUTH_COOKIE_NAME];
    if (typeof token !== 'string' || !token) {
      res.status(401).json({
        status: 'error',
        message: 'Authentication required. Please sign in.',
      });
      return;
    }

    const payload = verifyAuthToken(token);
    const userId = Number(payload.sub);
    if (!Number.isInteger(userId) || userId <= 0) {
      clearAuthCookie(res);
      res.status(401).json({
        status: 'error',
        message: 'Invalid authentication session.',
      });
      return;
    }

    const user = await buildSafeUser(userId);
    if (!user) {
      clearAuthCookie(res);
      res.status(401).json({
        status: 'error',
        message: 'Authenticated account no longer exists.',
      });
      return;
    }

    if (!isAccountActive(user.status)) {
      clearAuthCookie(res);
      res.status(403).json({
        status: 'error',
        message: 'This account is currently disabled or inactive.',
      });
      return;
    }

    req.user = user;
    next();
  } catch {
    clearAuthCookie(res);
    res.status(401).json({
      status: 'error',
      message: 'Session expired or invalid. Please sign in again.',
    });
  }
};

export const requireRoles =
  (...allowedRoles: UserRole[]) =>
  (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        status: 'error',
        message: 'Authentication required.',
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        status: 'error',
        message: 'Access denied. You do not have permission for this resource.',
      });
      return;
    }

    next();
  };

export const requireJobSeeker = requireRoles(USER_ROLES.JOB_SEEKER);
export const requireEmployer = requireRoles(USER_ROLES.EMPLOYER);
export const requireAdmin = requireRoles(USER_ROLES.ADMIN);

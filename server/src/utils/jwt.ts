import crypto from 'node:crypto';
import type { Response } from 'express';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { AuthJwtPayload, UserRole } from '../types/auth.js';

const DEFAULT_COOKIE_MAX_AGE_MS = 8 * 60 * 60 * 1000; // 8 hours
const REMEMBER_ME_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function signAuthToken(
  userId: number,
  email: string,
  role: UserRole,
  rememberMe = false
): string {
  const payload: AuthJwtPayload = {
    sub: String(userId),
    email,
    role,
  };
  const expiresIn = (
    rememberMe ? '7d' : env.JWT_EXPIRES_IN
  ) as SignOptions['expiresIn'];
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn });
}

export function verifyAuthToken(token: string): AuthJwtPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET);
  if (typeof decoded !== 'object' || decoded === null) {
    throw new Error('Invalid token payload');
  }
  const { sub, role, email } = decoded as Partial<AuthJwtPayload>;
  if (!sub || !role || !email) {
    throw new Error('Incomplete token payload');
  }
  return { sub, role, email };
}

export function setAuthCookie(
  res: Response,
  token: string,
  rememberMe = false
): void {
  res.cookie(env.AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: rememberMe
      ? REMEMBER_ME_COOKIE_MAX_AGE_MS
      : DEFAULT_COOKIE_MAX_AGE_MS,
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(env.AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  });
}

export function generateCsrfToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function setCsrfCookie(res: Response, csrfToken: string): void {
  res.cookie(env.CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false, // Must be readable by frontend to send back in X-CSRF-Token header
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: REMEMBER_ME_COOKIE_MAX_AGE_MS,
  });
}

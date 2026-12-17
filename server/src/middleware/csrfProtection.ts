import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Protects cookie-authenticated state-changing requests against CSRF using:
 * 1. Origin / Referer allowlist verification
 * 2. Double-submit cookie (`tb_csrf_token`) vs `X-CSRF-Token` header verification
 */
export const csrfProtection = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (!STATE_CHANGING_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  // Only enforce CSRF when an authentication cookie is present on the request.
  const hasAuthCookie = Boolean(req.cookies?.[env.AUTH_COOKIE_NAME]);
  if (!hasAuthCookie) {
    next();
    return;
  }

  const originHeader = req.get('origin');
  const refererHeader = req.get('referer');

  if (originHeader) {
    if (!env.CORS_ORIGINS.includes(originHeader)) {
      res.status(403).json({
        status: 'error',
        message: 'Cross-site request blocked by origin policy.',
      });
      return;
    }
  } else if (refererHeader) {
    const matchesAllowedOrigin = env.CORS_ORIGINS.some((allowed) =>
      refererHeader.startsWith(allowed)
    );
    if (!matchesAllowedOrigin) {
      res.status(403).json({
        status: 'error',
        message: 'Cross-site request blocked by referer policy.',
      });
      return;
    }
  }

  const csrfCookie = req.cookies?.[env.CSRF_COOKIE_NAME];
  const csrfHeader = req.get('x-csrf-token');

  if (
    typeof csrfCookie !== 'string' ||
    typeof csrfHeader !== 'string' ||
    !csrfCookie ||
    !csrfHeader ||
    !timingSafeEqualString(csrfCookie, csrfHeader)
  ) {
    res.status(403).json({
      status: 'error',
      message: 'Invalid or missing CSRF token.',
    });
    return;
  }

  next();
};

import { Router } from 'express';
import {
  checkRoleAccess,
  deleteAccount,
  forgotPassword,
  getCsrfToken,
  googleAuth,
  googleOnboarding,
  login,
  logout,
  me,
  register,
  resetPassword,
  updatePassword,
  verifyResetToken,
} from '../controllers/auth.controller.js';
import {
  requireAdmin,
  requireAuth,
  requireEmployer,
  requireJobSeeker,
} from '../middleware/auth.middleware.js';
import { csrfProtection } from '../middleware/csrfProtection.js';
import {
  forgotPasswordRateLimiter,
  loginRateLimiter,
  registerRateLimiter,
  resetPasswordRateLimiter,
} from '../middleware/rateLimiter.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  changePasswordSchema,
  deleteAccountSchema,
  forgotPasswordSchema,
  googleAuthSchema,
  googleOnboardingSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyResetTokenSchema,
} from '../validators/auth.validator.js';

const router = Router();

router.get('/csrf-token', getCsrfToken);
router.post(
  '/register',
  registerRateLimiter,
  validateRequest(registerSchema),
  register
);
router.post('/login', loginRateLimiter, validateRequest(loginSchema), login);
router.post(
  '/forgot-password',
  forgotPasswordRateLimiter,
  validateRequest(forgotPasswordSchema),
  forgotPassword
);
router.get(
  '/reset-password/verify',
  resetPasswordRateLimiter,
  validateRequest(verifyResetTokenSchema),
  verifyResetToken
);
router.post(
  '/reset-password',
  resetPasswordRateLimiter,
  validateRequest(resetPasswordSchema),
  resetPassword
);
router.post('/google', loginRateLimiter, validateRequest(googleAuthSchema), googleAuth);
router.post(
  '/google/onboarding',
  csrfProtection,
  requireAuth,
  validateRequest(googleOnboardingSchema),
  googleOnboarding
);
router.post('/logout', csrfProtection, requireAuth, logout);
router.get('/me', requireAuth, me);
router.patch(
  '/password',
  csrfProtection,
  requireAuth,
  validateRequest(changePasswordSchema),
  updatePassword
);
router.delete(
  '/account',
  csrfProtection,
  requireAuth,
  validateRequest(deleteAccountSchema),
  deleteAccount
);

// Role-based access verification endpoints
router.get('/access/job-seeker', requireAuth, requireJobSeeker, checkRoleAccess);
router.get('/access/employer', requireAuth, requireEmployer, checkRoleAccess);
router.get('/access/admin', requireAuth, requireAdmin, checkRoleAccess);

export default router;

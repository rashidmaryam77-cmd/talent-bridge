import { Router } from 'express';
import {
  deleteProfile,
  getProfile,
  updateDiscoverability,
  updateProfile,
} from '../controllers/profile.controller.js';
import {
  requireAuth,
  requireJobSeeker,
} from '../middleware/auth.middleware.js';
import { csrfProtection } from '../middleware/csrfProtection.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  updateDiscoverabilitySchema,
  updateProfileSchema,
} from '../validators/profile.validator.js';

const router = Router();

router.get('/', requireAuth, requireJobSeeker, getProfile);
router.put(
  '/',
  csrfProtection,
  requireAuth,
  requireJobSeeker,
  validateRequest(updateProfileSchema),
  updateProfile
);
router.patch(
  '/discoverability',
  csrfProtection,
  requireAuth,
  requireJobSeeker,
  validateRequest(updateDiscoverabilitySchema),
  updateDiscoverability
);
router.delete('/', csrfProtection, requireAuth, requireJobSeeker, deleteProfile);

export default router;

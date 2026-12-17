import { Router } from 'express';
import {
  createApplication,
  getMyApplications,
  withdrawApplication,
} from '../controllers/applications.controller.js';
import {
  requireAuth,
  requireJobSeeker,
} from '../middleware/auth.middleware.js';
import { csrfProtection } from '../middleware/csrfProtection.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  applicationIdParamSchema,
  createApplicationSchema,
} from '../validators/applications.validator.js';

const router = Router();

router.get('/', requireAuth, requireJobSeeker, getMyApplications);
router.post(
  '/',
  csrfProtection,
  requireAuth,
  requireJobSeeker,
  validateRequest(createApplicationSchema),
  createApplication
);
router.post(
  '/:id/withdraw',
  csrfProtection,
  requireAuth,
  requireJobSeeker,
  validateRequest(applicationIdParamSchema),
  withdrawApplication
);

export default router;

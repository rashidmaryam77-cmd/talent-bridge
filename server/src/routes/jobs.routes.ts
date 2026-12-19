import { Router } from 'express';
import {
  getJobDetails,
  getSavedJobs,
  listJobs,
  listRecommendedJobs,
  toggleSaveJob,
} from '../controllers/jobs.controller.js';
import {
  requireAuth,
  requireJobSeeker,
} from '../middleware/auth.middleware.js';
import { csrfProtection } from '../middleware/csrfProtection.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { vacancyIdParamSchema } from '../validators/jobs.validator.js';

const router = Router();

router.get('/', requireAuth, requireJobSeeker, listJobs);
router.get('/recommended', requireAuth, requireJobSeeker, listRecommendedJobs);
router.get('/saved', requireAuth, requireJobSeeker, getSavedJobs);
router.get(
  '/:id',
  requireAuth,
  requireJobSeeker,
  validateRequest(vacancyIdParamSchema),
  getJobDetails
);
router.post(
  '/:id/save',
  csrfProtection,
  requireAuth,
  requireJobSeeker,
  validateRequest(vacancyIdParamSchema),
  toggleSaveJob
);

export default router;

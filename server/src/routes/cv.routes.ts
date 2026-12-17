import { Router } from 'express';
import { confirmCv, deleteCv, downloadCv, getCv, uploadCv } from '../controllers/cv.controller.js';
import {
  requireAuth,
  requireJobSeeker,
} from '../middleware/auth.middleware.js';
import { csrfProtection } from '../middleware/csrfProtection.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { confirmCvSchema, uploadCvSchema } from '../validators/cv.validator.js';

const router = Router();

router.get('/', requireAuth, requireJobSeeker, getCv);
router.get('/download', requireAuth, requireJobSeeker, downloadCv);
router.delete('/', csrfProtection, requireAuth, requireJobSeeker, deleteCv);
router.post(
  '/upload',
  csrfProtection,
  requireAuth,
  requireJobSeeker,
  validateRequest(uploadCvSchema),
  uploadCv
);
router.post(
  '/confirm',
  csrfProtection,
  requireAuth,
  requireJobSeeker,
  validateRequest(confirmCvSchema),
  confirmCv
);

export default router;

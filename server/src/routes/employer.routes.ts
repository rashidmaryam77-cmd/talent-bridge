import { Router } from 'express';
import {
  createVacancy,
  extractVacancyRequirements,
  getApplicationDetails,
  getOrganization,
  getOverview,
  getSettings,
  scheduleInterview,
  updateApplicationStatus,
  updateOrganization,
  updateSettings,
  updateVacancy,
  updateVacancyStatus,
} from '../controllers/employer.controller.js';
import {
  requireAuth,
  requireEmployer,
} from '../middleware/auth.middleware.js';
import { csrfProtection } from '../middleware/csrfProtection.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  createVacancySchema,
  extractVacancySchema,
  scheduleInterviewSchema,
  updateApplicationStatusSchema,
  updateEmployerSettingsSchema,
  updateOrganizationSchema,
  updateVacancySchema,
  updateVacancyStatusSchema,
} from '../validators/employer.validator.js';

const router = Router();

router.get('/overview', requireAuth, requireEmployer, getOverview);
router.get('/organization', requireAuth, requireEmployer, getOrganization);
router.put(
  '/organization',
  csrfProtection,
  requireAuth,
  requireEmployer,
  validateRequest(updateOrganizationSchema),
  updateOrganization
);
router.get('/settings', requireAuth, requireEmployer, getSettings);
router.put(
  '/settings',
  csrfProtection,
  requireAuth,
  requireEmployer,
  validateRequest(updateEmployerSettingsSchema),
  updateSettings
);
router.post(
  '/vacancies/extract',
  csrfProtection,
  requireAuth,
  requireEmployer,
  validateRequest(extractVacancySchema),
  extractVacancyRequirements
);
router.post(
  '/vacancies',
  csrfProtection,
  requireAuth,
  requireEmployer,
  validateRequest(createVacancySchema),
  createVacancy
);
router.put(
  '/vacancies/:id',
  csrfProtection,
  requireAuth,
  requireEmployer,
  validateRequest(updateVacancySchema),
  updateVacancy
);
router.patch(
  '/vacancies/:id/status',
  csrfProtection,
  requireAuth,
  requireEmployer,
  validateRequest(updateVacancyStatusSchema),
  updateVacancyStatus
);
router.get(
  '/applications/:id',
  requireAuth,
  requireEmployer,
  getApplicationDetails
);
router.patch(
  '/applications/:id/status',
  csrfProtection,
  requireAuth,
  requireEmployer,
  validateRequest(updateApplicationStatusSchema),
  updateApplicationStatus
);
router.post(
  '/applications/:id/interviews',
  csrfProtection,
  requireAuth,
  requireEmployer,
  validateRequest(scheduleInterviewSchema),
  scheduleInterview
);

export default router;

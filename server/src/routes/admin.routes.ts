import { Router } from 'express';
import {
  getAuditEvents,
  getOverview,
  patchOrganizationStatus,
  patchUserRole,
  patchUserStatus,
  postProfessionalField,
  postUser,
  putOrganization,
  putProfessionalField,
  putUser,
  patchProfessionalFieldStatus,
} from '../controllers/admin.controller.js';
import { requireAdmin, requireAuth } from '../middleware/auth.middleware.js';
import { csrfProtection } from '../middleware/csrfProtection.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  listAuditEventsSchema,
  createProfessionalFieldSchema,
  createAdminUserSchema,
  deactivateAdminOrganizationSchema,
  deactivateProfessionalFieldSchema,
  updateAdminOrganizationSchema,
  updateAdminUserSchema,
  updateAdminUserRoleSchema,
  updateAdminUserStatusSchema,
  updateProfessionalFieldSchema,
} from '../validators/admin.validator.js';

const router = Router();

router.get('/overview', requireAuth, requireAdmin, getOverview);
router.get(
  '/audit-events',
  requireAuth,
  requireAdmin,
  validateRequest(listAuditEventsSchema, { useParsedValues: true }),
  getAuditEvents
);
router.post(
  '/users',
  csrfProtection,
  requireAuth,
  requireAdmin,
  validateRequest(createAdminUserSchema, { useParsedValues: true }),
  postUser
);
router.put(
  '/users/:id',
  csrfProtection,
  requireAuth,
  requireAdmin,
  validateRequest(updateAdminUserSchema, { useParsedValues: true }),
  putUser
);
router.patch(
  '/users/:id/status',
  csrfProtection,
  requireAuth,
  requireAdmin,
  validateRequest(updateAdminUserStatusSchema, { useParsedValues: true }),
  patchUserStatus
);
router.patch(
  '/users/:id/role',
  csrfProtection,
  requireAuth,
  requireAdmin,
  validateRequest(updateAdminUserRoleSchema),
  patchUserRole
);
router.put(
  '/organizations/:id',
  csrfProtection,
  requireAuth,
  requireAdmin,
  validateRequest(updateAdminOrganizationSchema, { useParsedValues: true }),
  putOrganization
);
router.patch(
  '/organizations/:id/status',
  csrfProtection,
  requireAuth,
  requireAdmin,
  validateRequest(deactivateAdminOrganizationSchema, { useParsedValues: true }),
  patchOrganizationStatus
);
router.post(
  '/fields',
  csrfProtection,
  requireAuth,
  requireAdmin,
  validateRequest(createProfessionalFieldSchema, { useParsedValues: true }),
  postProfessionalField
);
router.put(
  '/fields/:id',
  csrfProtection,
  requireAuth,
  requireAdmin,
  validateRequest(updateProfessionalFieldSchema, { useParsedValues: true }),
  putProfessionalField
);
router.patch(
  '/fields/:id/status',
  csrfProtection,
  requireAuth,
  requireAdmin,
  validateRequest(deactivateProfessionalFieldSchema, { useParsedValues: true }),
  patchProfessionalFieldStatus
);

export default router;

import { Router } from 'express';
import {
  getNotificationPreferences,
  getNotifications,
  markAllAsRead,
  markAsRead,
  updateNotificationPreferences,
} from '../controllers/notifications.controller.js';
import {
  requireAuth,
  requireJobSeeker,
} from '../middleware/auth.middleware.js';
import { csrfProtection } from '../middleware/csrfProtection.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  notificationIdParamSchema,
  updateNotificationPreferencesSchema,
} from '../validators/notifications.validator.js';

const router = Router();

router.get('/', requireAuth, getNotifications);
router.get(
  '/preferences',
  requireAuth,
  requireJobSeeker,
  getNotificationPreferences
);
router.patch(
  '/preferences',
  csrfProtection,
  requireAuth,
  requireJobSeeker,
  validateRequest(updateNotificationPreferencesSchema),
  updateNotificationPreferences
);
router.patch(
  '/:id/read',
  csrfProtection,
  requireAuth,
  validateRequest(notificationIdParamSchema),
  markAsRead
);
router.post('/read-all', csrfProtection, requireAuth, markAllAsRead);

export default router;

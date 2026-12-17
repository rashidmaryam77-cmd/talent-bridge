import { Router } from 'express';
import {
  getNotifications,
  markAllAsRead,
  markAsRead,
} from '../controllers/notifications.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { csrfProtection } from '../middleware/csrfProtection.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { notificationIdParamSchema } from '../validators/notifications.validator.js';

const router = Router();

router.get('/', requireAuth, getNotifications);
router.patch(
  '/:id/read',
  csrfProtection,
  requireAuth,
  validateRequest(notificationIdParamSchema),
  markAsRead
);
router.post('/read-all', csrfProtection, requireAuth, markAllAsRead);

export default router;

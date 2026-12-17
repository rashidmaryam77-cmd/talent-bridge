import { Router } from 'express';
import adminRoutes from './admin.routes.js';
import applicationsRoutes from './applications.routes.js';
import authRoutes from './auth.routes.js';
import cvRoutes from './cv.routes.js';
import employerRoutes from './employer.routes.js';
import healthRoutes from './health.routes.js';
import jobsRoutes from './jobs.routes.js';
import notificationsRoutes from './notifications.routes.js';
import profileRoutes from './profile.routes.js';
import professionalFieldsRoutes from './professionalFields.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/profile', profileRoutes);
router.use('/professional-fields', professionalFieldsRoutes);
router.use('/cv', cvRoutes);
router.use('/jobs', jobsRoutes);
router.use('/applications', applicationsRoutes);
router.use('/employer', employerRoutes);
router.use('/notifications', notificationsRoutes);
router.use('/admin', adminRoutes);

export default router;

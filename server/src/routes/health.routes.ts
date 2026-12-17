import { Router } from 'express';
import {
  getDatabaseHealthStatus,
  getHealthStatus,
} from '../controllers/health.controller.js';

const router = Router();

router.get('/', getHealthStatus);
router.get('/database', getDatabaseHealthStatus);

export default router;

import { Router } from 'express';
import { listActiveProfessionalFields } from '../services/professionalFields.service.js';

const router = Router();

// Registration needs the catalog before the job seeker is signed in.
router.get('/', async (_req, res, next) => {
  try {
    const fields = await listActiveProfessionalFields();
    res.json({
      status: 'ok',
      fields: fields.map(({ field_id, field_name }) => ({ id: field_id, name: field_name })),
    });
  } catch (error) {
    next(error);
  }
});

export default router;

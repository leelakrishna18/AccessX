import { Router } from 'express';
import { body } from 'express-validator';
import {
  listAlerts,
  reportSuspiciousActivity,
  resolveAlert,
} from '../controllers/alertController.js';
import { authorize, protect } from '../middleware/auth.js';
import { handleValidation } from '../middleware/validate.js';

const router = Router();

router.use(protect);

router.get('/', authorize('SUPER_ADMIN', 'ORG_ADMIN', 'SECURITY'), listAlerts);

router.post(
  '/',
  authorize('SUPER_ADMIN', 'ORG_ADMIN', 'SECURITY'),
  [
    body('title').trim().isLength({ min: 3 }).withMessage('Incident title is required.'),
    body('description')
      .trim()
      .isLength({ min: 5 })
      .withMessage('Incident description is required.'),
  ],
  handleValidation,
  reportSuspiciousActivity
);

router.patch('/:id/resolve', authorize('SUPER_ADMIN', 'ORG_ADMIN'), resolveAlert);

export default router;

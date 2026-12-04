import { Router } from 'express';
import { body } from 'express-validator';
import {
  getActiveEntries,
  getEntryHistory,
  recordEntry,
  recordExit,
} from '../controllers/accessController.js';
import { authorize, protect } from '../middleware/auth.js';
import { qrValidateLimiter } from '../middleware/rateLimiter.js';
import { handleValidation } from '../middleware/validate.js';

const router = Router();

router.use(protect);

router.post(
  '/entry',
  qrValidateLimiter,
  authorize('SUPER_ADMIN', 'ORG_ADMIN', 'SECURITY'),
  [body('token').isString().notEmpty().withMessage('QR token is required.')],
  handleValidation,
  recordEntry
);

router.post(
  '/exit',
  authorize('SUPER_ADMIN', 'ORG_ADMIN', 'SECURITY'),
  recordExit
);

router.get(
  '/active',
  authorize('SUPER_ADMIN', 'ORG_ADMIN', 'SECURITY'),
  getActiveEntries
);

router.get(
  '/history',
  authorize('SUPER_ADMIN', 'ORG_ADMIN', 'SECURITY'),
  getEntryHistory
);

export default router;

import { Router } from 'express';
import { body } from 'express-validator';
import { getPassById, revokePass, validatePass } from '../controllers/passController.js';
import { authorize, protect } from '../middleware/auth.js';
import { qrValidateLimiter } from '../middleware/rateLimiter.js';
import { handleValidation } from '../middleware/validate.js';

const router = Router();

router.use(protect);

router.post(
  '/validate',
  qrValidateLimiter,
  authorize('SUPER_ADMIN', 'ORG_ADMIN', 'SECURITY'),
  [body('token').isString().notEmpty().withMessage('QR token is required.')],
  handleValidation,
  validatePass
);

router.get('/:id', getPassById);

router.post(
  '/:id/revoke',
  authorize('SUPER_ADMIN', 'ORG_ADMIN', 'HOST'),
  revokePass
);

export default router;

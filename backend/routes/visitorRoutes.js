import { Router } from 'express';
import { body } from 'express-validator';
import {
  createVisitor,
  getVisitorById,
  listVisitors,
  toggleBlockVisitor,
  updateVisitor,
} from '../controllers/visitorController.js';
import { publicSubmitVisitRequest } from '../controllers/visitController.js';
import { authorize, protect } from '../middleware/auth.js';
import { publicRegisterLimiter } from '../middleware/rateLimiter.js';
import { handleValidation } from '../middleware/validate.js';
import { publicRegisterValidation } from './publicRoutes.js';

const router = Router();

// Public QR visitor registration alias (/api/visitors/register)
router.post(
  '/register',
  publicRegisterLimiter,
  publicRegisterValidation,
  handleValidation,
  publicSubmitVisitRequest
);

router.use(protect);

router.get('/', authorize('SUPER_ADMIN', 'ORG_ADMIN', 'SECURITY', 'HOST'), listVisitors);
router.get('/:id', authorize('SUPER_ADMIN', 'ORG_ADMIN', 'SECURITY', 'HOST'), getVisitorById);

router.post(
  '/',
  authorize('SUPER_ADMIN', 'ORG_ADMIN', 'SECURITY'),
  [
    body('fullName').trim().isLength({ min: 2 }).withMessage('Full name is required.'),
    body('mobile')
      .trim()
      .matches(/^[+]?[\d\s-]{8,15}$/)
      .withMessage('Valid mobile number is required.'),
  ],
  handleValidation,
  createVisitor
);

router.put('/:id', authorize('SUPER_ADMIN', 'ORG_ADMIN'), updateVisitor);
router.patch('/:id/block', authorize('SUPER_ADMIN', 'ORG_ADMIN'), toggleBlockVisitor);

export default router;

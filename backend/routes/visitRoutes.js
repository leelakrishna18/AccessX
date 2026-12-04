import { Router } from 'express';
import { body } from 'express-validator';
import {
  approveVisit,
  cancelVisit,
  createVisitByStaff,
  getPendingVisits,
  getVisitById,
  listVisits,
  rejectVisit,
} from '../controllers/visitController.js';
import { authorize, protect } from '../middleware/auth.js';
import { handleValidation } from '../middleware/validate.js';

const router = Router();

router.use(protect);

router.get('/', listVisits);
router.get('/pending', getPendingVisits);
router.get('/:id', getVisitById);

router.post(
  '/',
  authorize('SUPER_ADMIN', 'ORG_ADMIN', 'SECURITY', 'HOST'),
  [
    body('fullName').trim().isLength({ min: 2 }).withMessage('Visitor full name is required.'),
    body('mobile')
      .trim()
      .matches(/^[+]?[\d\s-]{8,15}$/)
      .withMessage('Valid mobile number is required.'),
    body('purpose').trim().isLength({ min: 3 }).withMessage('Purpose of visit is required.'),
  ],
  handleValidation,
  createVisitByStaff
);

router.patch(
  '/:id/approve',
  authorize('SUPER_ADMIN', 'ORG_ADMIN', 'HOST'),
  approveVisit
);
router.patch(
  '/:id/reject',
  authorize('SUPER_ADMIN', 'ORG_ADMIN', 'HOST'),
  rejectVisit
);
router.patch(
  '/:id/cancel',
  authorize('SUPER_ADMIN', 'ORG_ADMIN', 'HOST'),
  cancelVisit
);

export default router;

import { Router } from 'express';
import { body } from 'express-validator';
import { getPublicOrganizationConfig } from '../controllers/organizationController.js';
import {
  publicGetVisitStatus,
  publicSubmitVisitRequest,
} from '../controllers/visitController.js';
import { publicRegisterLimiter } from '../middleware/rateLimiter.js';
import { handleValidation } from '../middleware/validate.js';

const router = Router();

export const publicRegisterValidation = [
  body('fullName').trim().isLength({ min: 2, max: 120 }).withMessage('Full name is required.'),
  body('mobile')
    .trim()
    .matches(/^[+]?[\d\s-]{8,15}$/)
    .withMessage('Valid mobile number (8-15 digits) is required.'),
  body('email').optional({ checkFalsy: true }).isEmail().withMessage('Invalid email address.'),
  body('hostId').isMongoId().withMessage('Please select a valid person to meet.'),
  body('department').trim().notEmpty().withMessage('Department is required.'),
  body('purpose').trim().isLength({ min: 3, max: 500 }).withMessage('Purpose of visit is required.'),
  body('privacyConsentAccepted')
    .custom((val) => val === true || val === 'true')
    .withMessage('You must accept the visitor privacy notice.'),
];

router.get('/organization', getPublicOrganizationConfig);
router.get('/organization/:slug', getPublicOrganizationConfig);

router.post(
  '/register',
  publicRegisterLimiter,
  publicRegisterValidation,
  handleValidation,
  publicSubmitVisitRequest
);

router.get('/visits/:requestCode', publicGetVisitStatus);

export default router;

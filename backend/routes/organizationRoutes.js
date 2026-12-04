import { Router } from 'express';
import {
  getOrganizationById,
  getOrganizations,
  updateOrganization,
} from '../controllers/organizationController.js';
import { authorize, protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);
router.get('/', getOrganizations);
router.get('/:id', getOrganizationById);
router.put('/:id', authorize('SUPER_ADMIN', 'ORG_ADMIN'), updateOrganization);

export default router;

import { Router } from 'express';
import {
  getAdminDashboard,
  getHostDashboard,
  getSecurityDashboard,
} from '../controllers/dashboardController.js';
import { authorize, protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.get('/admin', authorize('SUPER_ADMIN', 'ORG_ADMIN'), getAdminDashboard);
router.get('/security', authorize('SUPER_ADMIN', 'ORG_ADMIN', 'SECURITY'), getSecurityDashboard);
router.get('/host', authorize('SUPER_ADMIN', 'ORG_ADMIN', 'HOST'), getHostDashboard);

export default router;

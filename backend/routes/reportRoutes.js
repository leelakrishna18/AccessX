import { Router } from 'express';
import {
  exportVisitorsCsv,
  getAnalyticsReport,
  getVisitorReport,
} from '../controllers/reportController.js';
import { authorize, protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.get('/visitors', authorize('SUPER_ADMIN', 'ORG_ADMIN', 'SECURITY', 'HOST'), getVisitorReport);
router.get('/analytics', authorize('SUPER_ADMIN', 'ORG_ADMIN'), getAnalyticsReport);
router.get('/export', authorize('SUPER_ADMIN', 'ORG_ADMIN', 'SECURITY', 'HOST'), exportVisitorsCsv);

export default router;

import { Router } from 'express';
import { body } from 'express-validator';
import {
  createUser,
  listUsers,
  toggleUserStatus,
  updateUser,
} from '../controllers/userController.js';
import { authorize, protect } from '../middleware/auth.js';
import { handleValidation } from '../middleware/validate.js';

const router = Router();

router.use(protect);

// Security & Hosts can list hosts for dropdowns; Admins see all users
router.get('/', listUsers);

router.post(
  '/',
  authorize('SUPER_ADMIN', 'ORG_ADMIN'),
  [
    body('name').trim().isLength({ min: 2 }).withMessage('Name is required.'),
    body('email').isEmail().withMessage('Valid email is required.'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters.'),
    body('role')
      .isIn(['SUPER_ADMIN', 'ORG_ADMIN', 'SECURITY', 'HOST'])
      .withMessage('Invalid user role.'),
  ],
  handleValidation,
  createUser
);

router.put('/:id', authorize('SUPER_ADMIN', 'ORG_ADMIN'), updateUser);
router.patch('/:id/toggle', authorize('SUPER_ADMIN', 'ORG_ADMIN'), toggleUserStatus);

export default router;

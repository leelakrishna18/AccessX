import User from '../models/User.js';
import { verifyJwt } from '../utils/tokenUtils.js';

export const ADMIN_ROLES = ['SUPER_ADMIN', 'ORG_ADMIN'];

export async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Authentication required. Missing bearer token.' });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ message: 'Authentication required. Empty token.' });
    }

    const decoded = verifyJwt(token);
    const user = await User.findById(decoded.sub).select('-passwordHash');
    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'Account is inactive or no longer exists.' });
    }

    req.user = user;
    return next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired authentication token.' });
  }
}

export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'Forbidden. You do not have permission to perform this action.',
      });
    }
    return next();
  };
}

export function isAdminRole(role) {
  return ADMIN_ROLES.includes(role);
}

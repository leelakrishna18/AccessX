import User from '../models/User.js';
import Organization from '../models/Organization.js';
import { signJwt } from '../utils/tokenUtils.js';

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const normalizedEmail = String(email || '').trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const organization = await Organization.findById(user.organizationId);
    const token = signJwt(user);

    return res.json({
      token,
      user: user.toSafeObject(),
      organization,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    const organization = await Organization.findById(req.user.organizationId);
    return res.json({
      user: req.user,
      organization,
    });
  } catch (err) {
    return next(err);
  }
}

export async function logout(req, res) {
  return res.json({ message: 'Logged out successfully.' });
}

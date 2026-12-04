import rateLimit from 'express-rate-limit';
import env from '../config/env.js';

const isTest = env.nodeEnv === 'test';

export const publicRegisterLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: isTest ? 1000 : env.rateLimitMaxPublic,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Too many visitor registration requests from this device. Please try again shortly.',
  },
});

export const qrValidateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: isTest ? 1000 : env.rateLimitMaxScan,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Too many QR validation attempts. Please wait a moment before scanning again.',
  },
});

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 1000 : 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Too many login attempts. Please wait before trying again.',
  },
});

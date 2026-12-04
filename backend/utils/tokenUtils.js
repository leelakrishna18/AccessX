import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import env from '../config/env.js';

export function signJwt(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      organizationId: user.organizationId.toString(),
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export function verifyJwt(token) {
  return jwt.verify(token, env.jwtSecret);
}

export function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

export function generateNonce(bytes = 24) {
  return crypto.randomBytes(bytes).toString('hex');
}

/**
 * Derives an opaque, unguessable QR access token from pass metadata and the
 * server-only QR_TOKEN_SECRET. Only the SHA-256 hash of this derived token
 * is stored in MongoDB, so raw tokens are never persisted in database records.
 */
export function deriveOpaqueQrToken({ passCode, organizationId, tokenNonce }) {
  const payload = `${passCode}:${organizationId.toString()}:${tokenNonce}`;
  return crypto
    .createHmac('sha256', env.qrTokenSecret)
    .update(payload)
    .digest('base64url');
}

export function generateClaimSecret() {
  const raw = crypto.randomBytes(24).toString('base64url');
  return { raw, hash: sha256(raw) };
}

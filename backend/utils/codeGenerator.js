import crypto from 'crypto';

function randomSegment(length = 6) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

export function generateVisitorCode() {
  return `VIS-${randomSegment(6)}`;
}

export function generateRequestCode() {
  const year = new Date().getFullYear();
  return `REQ-${year}-${randomSegment(5)}`;
}

export function generatePassCode() {
  return `AXP-${randomSegment(6)}`;
}

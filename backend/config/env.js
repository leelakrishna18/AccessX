import dotenv from 'dotenv';

dotenv.config();

const env = {
  port: Number(process.env.PORT) || 5001,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/accessx',
  jwtSecret: process.env.JWT_SECRET || 'accessx_fallback_dev_secret_change_me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  qrTokenSecret: process.env.QR_TOKEN_SECRET || 'accessx_fallback_qr_hmac_secret_change_me',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  defaultOrgSlug: process.env.DEFAULT_ORG_SLUG || 'ramachandra-college',
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  rateLimitMaxPublic: Number(process.env.RATE_LIMIT_MAX_PUBLIC) || 60,
  rateLimitMaxScan: Number(process.env.RATE_LIMIT_MAX_SCAN) || 200,
};

export default env;

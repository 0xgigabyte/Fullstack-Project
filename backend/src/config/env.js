const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const parseCorsOrigins = (raw) => {
  if (!raw) {
    return ['http://localhost:5173', 'http://localhost:5174'];
  }
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

const extractDbNameFromUri = (uri) => {
  if (!uri) return '';
  const protoIdx = uri.indexOf('://');
  if (protoIdx === -1) return '';
  const afterProto = uri.slice(protoIdx + 3);
  const slashIdx = afterProto.indexOf('/');
  if (slashIdx === -1) return '';
  const queryIdx = afterProto.indexOf('?', slashIdx);
  const rawName = afterProto.slice(slashIdx + 1, queryIdx >= 0 ? queryIdx : undefined).trim();
  return rawName;
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || '',
  mongodbDbName: process.env.MONGODB_DB_NAME || extractDbNameFromUri(process.env.MONGODB_URI) || 'marketpulse',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGINS),
  demoTrackingKey: process.env.DEMO_TRACKING_KEY || '',
};

const validateRequiredEnv = () => {
  const missing = [];
  if (!env.mongodbUri) {
    missing.push('MONGODB_URI');
  } else if (!/^mongodb(\+srv)?:\/\//.test(env.mongodbUri)) {
    missing.push('MONGODB_URI (must start with mongodb:// or mongodb+srv://)');
  }
  if (!env.jwtSecret || env.jwtSecret.length < 16) {
    missing.push('JWT_SECRET (at least 16 characters)');
  }
  if (missing.length > 0) {
    throw new Error(
      `Missing or invalid required environment variables: ${missing.join(', ')}. Copy backend/.env.example to backend/.env and provide your MongoDB Atlas URI and JWT_SECRET.`
    );
  }
};

module.exports = {
  env,
  extractDbNameFromUri,
  validateRequiredEnv,
};

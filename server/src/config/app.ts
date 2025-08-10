import dotenv from 'dotenv';

dotenv.config();

export interface AppConfig {
  port: number;
  nodeEnv: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  encryptionKey: string;
  activationCodeLength: number;
  allowedOrigins: string[];
  rateLimitWindowMs: number;
  rateLimitMaxRequests: number;
  defaultLicenseValidityDays: number;
  maxDevicesPerLicense: number;
  offlineGracePeriodDays: number;
}

export const appConfig: AppConfig = {
  port: parseInt(process.env.PORT || '3000'),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'default-secret-key',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  encryptionKey: process.env.ENCRYPTION_KEY || 'default-32-character-key-here!!!',
  activationCodeLength: parseInt(process.env.ACTIVATION_CODE_LENGTH || '16'),
  allowedOrigins: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3001'],
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'),
  rateLimitMaxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'),
  defaultLicenseValidityDays: parseInt(process.env.DEFAULT_LICENSE_VALIDITY_DAYS || '365'),
  maxDevicesPerLicense: parseInt(process.env.MAX_DEVICES_PER_LICENSE || '3'),
  offlineGracePeriodDays: parseInt(process.env.OFFLINE_GRACE_PERIOD_DAYS || '7')
};
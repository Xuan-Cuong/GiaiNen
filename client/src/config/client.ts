export interface ClientConfig {
  licenseServerUrl: string;
  apiTimeout: number;
  cacheDuration: number;
  validationInterval: number;
  offlineModeEnabled: boolean;
  offlineGracePeriod: number;
  contentEncryptionEnabled: boolean;
  localStorageEncryption: boolean;
}

export const clientConfig: ClientConfig = {
  licenseServerUrl: process.env.LICENSE_SERVER_URL || 'http://localhost:3000',
  apiTimeout: parseInt(process.env.API_TIMEOUT || '30000'),
  cacheDuration: parseInt(process.env.CACHE_DURATION || '86400000'),
  validationInterval: parseInt(process.env.VALIDATION_INTERVAL || '3600000'),
  offlineModeEnabled: process.env.OFFLINE_MODE_ENABLED === 'true',
  offlineGracePeriod: parseInt(process.env.OFFLINE_GRACE_PERIOD || '604800000'),
  contentEncryptionEnabled: process.env.CONTENT_ENCRYPTION_ENABLED !== 'false',
  localStorageEncryption: process.env.LOCAL_STORAGE_ENCRYPTION !== 'false'
};
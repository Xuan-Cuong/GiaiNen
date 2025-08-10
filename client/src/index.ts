// Main client library entry point
export { LicenseClient, LicenseClientInterface } from './lib/license-client';
export { ClientConfig, clientConfig } from './config/client';
export { HttpClient } from './utils/http-client';
export { RetryHandler } from './utils/retry-handler';
export { LicenseCache } from './utils/license-cache';
export { OfflineValidator } from './utils/offline-validator';
export { SecureStorage } from './utils/secure-storage';

// UI Components
export { ActivationDialog } from './ui/activation-dialog';
export { ProgressIndicator } from './ui/progress-indicator';
export { ErrorMessage } from './ui/error-message';
export { ActivationFlow } from './ui/activation-flow';

// Re-export shared types for convenience
export {
  License,
  LicenseActivationRequest,
  LicenseValidationRequest,
  LicenseValidationResponse,
  ActivationCode,
  DeviceFingerprint
} from 'content-licensing-shared';
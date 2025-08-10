import {
  License,
  LicenseActivationRequest,
  LicenseValidationRequest,
  LicenseValidationResponse,
  LicenseModel
} from 'content-licensing-shared';
import { ClientConfig } from '../config/client';
import { HttpClient } from '../utils/http-client';
import { RetryHandler } from '../utils/retry-handler';
import { LicenseCache } from '../utils/license-cache';
import { OfflineValidator } from '../utils/offline-validator';

export interface LicenseClientInterface {
  validateLicense(activationCode: string): Promise<boolean>;
  checkLocalLicense(): boolean;
  requestActivation(): Promise<string>;
  cacheValidLicense(license: License): void;
  revokeLicense(licenseId: string): Promise<boolean>;
  isOnline(): Promise<boolean>;
}

export interface LicenseClientOptions {
  config: ClientConfig;
  deviceFingerprint?: string;
  contentId?: string;
}

export class LicenseClient implements LicenseClientInterface {
  private httpClient: HttpClient;
  private retryHandler: RetryHandler;
  private licenseCache: LicenseCache;
  private offlineValidator: OfflineValidator;
  private config: ClientConfig;
  private deviceFingerprint: string;
  private contentId: string;
  private currentLicense: License | null = null;

  constructor(options: LicenseClientOptions) {
    this.config = options.config;
    this.deviceFingerprint = options.deviceFingerprint || this.generateDeviceFingerprint();
    this.contentId = options.contentId || 'default';
    
    this.httpClient = new HttpClient({
      baseUrl: this.config.licenseServerUrl,
      timeout: this.config.apiTimeout
    });
    
    this.retryHandler = new RetryHandler({
      maxRetries: 3,
      baseDelay: 1000,
      maxDelay: 10000
    });
    
    this.licenseCache = new LicenseCache({
      cacheDuration: this.config.cacheDuration,
      encryptionEnabled: this.config.localStorageEncryption
    });
    
    this.offlineValidator = new OfflineValidator(this.licenseCache, {
      maxOfflineDuration: this.config.offlineGracePeriod,
      gracePeriod: this.config.validationInterval,
      allowExpiredLicenses: false
    });
  }

  /**
   * Validates a license using activation code
   * Requirements: 2.1, 2.2, 2.3
   */
  async validateLicense(activationCode: string): Promise<boolean> {
    try {
      // First check if we have a valid cached license
      if (this.checkLocalLicense()) {
        return true;
      }

      // Attempt to activate license with the server
      const activationRequest: LicenseActivationRequest = {
        activationCode,
        deviceFingerprint: this.deviceFingerprint
      };

      const response = await this.retryHandler.execute(async () => {
        return await this.httpClient.post<License>('/api/licenses/activate', activationRequest);
      });

      if (response.success && response.data) {
        const license = new LicenseModel(response.data);
        
        // Validate the license
        if (license.isValid() && license.validateDeviceFingerprint(this.deviceFingerprint)) {
          this.currentLicense = license.toJSON();
          this.cacheValidLicense(this.currentLicense);
          return true;
        }
      }

      return false;
    } catch (error) {
      console.error('License validation failed:', error);
      
      // If online validation fails, try to use cached license
      if (this.config.offlineModeEnabled) {
        return this.checkLocalLicense();
      }
      
      return false;
    }
  }

  /**
   * Checks if there's a valid local license
   * Requirements: 2.4, 5.4
   */
  checkLocalLicense(): boolean {
    try {
      // Use the offline validator for comprehensive offline validation
      const isValid = this.offlineValidator.validateOffline(this.contentId, this.deviceFingerprint);
      
      if (isValid) {
        const cachedLicense = this.licenseCache.getLicense(this.contentId);
        if (cachedLicense) {
          this.currentLicense = cachedLicense;
          
          // Check if we need online revalidation
          if (this.offlineValidator.needsOnlineRevalidation(this.contentId)) {
            // Try to revalidate online in the background
            this.revalidateLicenseAsync(cachedLicense.id);
          }
        }
      }
      
      return isValid;
    } catch (error) {
      console.error('Local license check failed:', error);
      return false;
    }
  }

  /**
   * Requests activation from user using UI components
   * Requirements: 2.1, 2.2, 2.3
   */
  async requestActivation(): Promise<string> {
    // Dynamic import to avoid bundling UI components when not needed
    const { ActivationFlow } = await import('../ui/activation-flow');
    
    const activationFlow = new ActivationFlow({
      licenseClient: this,
      dialogOptions: {
        title: 'Content License Required',
        message: 'This content requires a valid license. Please enter your activation code:'
      }
    });

    const result = await activationFlow.start();
    
    if (result.success && result.activationCode) {
      return result.activationCode;
    } else if (result.cancelled) {
      throw new Error('Activation cancelled by user');
    } else {
      throw new Error(result.error || 'Activation failed');
    }
  }

  /**
   * Caches a valid license locally
   * Requirements: 2.4, 5.4
   */
  cacheValidLicense(license: License): void {
    try {
      this.licenseCache.storeLicense(this.contentId, license);
      this.currentLicense = license;
    } catch (error) {
      console.error('Failed to cache license:', error);
    }
  }

  /**
   * Revokes a license
   * Requirements: 3.4
   */
  async revokeLicense(licenseId: string): Promise<boolean> {
    try {
      const response = await this.retryHandler.execute(async () => {
        return await this.httpClient.delete(`/api/licenses/revoke/${licenseId}`);
      });

      if (response.success) {
        // Remove from local cache
        this.licenseCache.removeLicense(this.contentId);
        this.currentLicense = null;
        return true;
      }

      return false;
    } catch (error) {
      console.error('License revocation failed:', error);
      return false;
    }
  }

  /**
   * Checks if the client can connect to the license server
   */
  async isOnline(): Promise<boolean> {
    try {
      const response = await this.httpClient.get('/api/health');
      return response.success;
    } catch (error) {
      return false;
    }
  }

  /**
   * Gets the current license information
   */
  getCurrentLicense(): License | null {
    return this.currentLicense;
  }

  /**
   * Validates current license with server (background operation)
   */
  private async revalidateLicenseAsync(licenseId: string): Promise<void> {
    try {
      const validationRequest: LicenseValidationRequest = {
        licenseId,
        deviceFingerprint: this.deviceFingerprint
      };

      const response = await this.httpClient.post<LicenseValidationResponse>(
        '/api/licenses/validate',
        validationRequest
      );

      if (response.success && response.data?.valid && response.data.license) {
        const license = new LicenseModel(response.data.license);
        license.updateLastValidated();
        this.cacheValidLicense(license.toJSON());
      } else {
        // License is no longer valid, remove from cache
        this.licenseCache.removeLicense(this.contentId);
        this.currentLicense = null;
      }
    } catch (error) {
      console.error('Background license revalidation failed:', error);
    }
  }

  /**
   * Generates a device fingerprint for the current device
   */
  private generateDeviceFingerprint(): string {
    const deviceInfo = {
      hardwareId: this.getHardwareId(),
      osInfo: this.getOSInfo(),
      browserInfo: this.getBrowserInfo()
    };

    return LicenseModel.generateDeviceFingerprint(deviceInfo);
  }

  /**
   * Gets hardware ID (simplified implementation)
   */
  private getHardwareId(): string {
    // In a real implementation, this would use native APIs to get hardware info
    // For now, we'll use a combination of available browser/system info
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    ctx!.textBaseline = 'top';
    ctx!.font = '14px Arial';
    ctx!.fillText('Hardware fingerprint', 2, 2);
    
    const hardwareHash = canvas.toDataURL().slice(-50);
    return `hw_${hardwareHash}`;
  }

  /**
   * Gets OS information
   */
  private getOSInfo(): string {
    return navigator.platform || 'unknown';
  }

  /**
   * Gets browser information
   */
  private getBrowserInfo(): string {
    return navigator.userAgent.slice(0, 100);
  }

  /**
   * Starts periodic license validation
   */
  startPeriodicValidation(): void {
    if (this.config.validationInterval > 0) {
      setInterval(async () => {
        if (this.currentLicense) {
          await this.revalidateLicenseAsync(this.currentLicense.id);
        }
      }, this.config.validationInterval);
    }
  }

  /**
   * Gets remaining offline time for current license
   * Requirements: 2.4, 5.4
   */
  getRemainingOfflineTime(): number {
    return this.offlineValidator.getRemainingOfflineTime(this.contentId);
  }

  /**
   * Checks if current license needs online revalidation
   * Requirements: 2.4, 5.4
   */
  needsOnlineRevalidation(): boolean {
    return this.offlineValidator.needsOnlineRevalidation(this.contentId);
  }

  /**
   * Gets offline validation statistics
   * Requirements: 2.4, 5.4
   */
  getOfflineStats(): {
    totalCachedLicenses: number;
    validOfflineLicenses: number;
    expiredLicenses: number;
    needingRevalidation: number;
  } {
    return this.offlineValidator.getOfflineStats();
  }

  /**
   * Updates offline validation options
   * Requirements: 2.4, 5.4
   */
  updateOfflineOptions(options: {
    maxOfflineDuration?: number;
    gracePeriod?: number;
    allowExpiredLicenses?: boolean;
  }): void {
    this.offlineValidator.updateOptions(options);
  }

  /**
   * Cleanup method
   */
  dispose(): void {
    // Clean up any resources, timers, etc.
    this.currentLicense = null;
  }
}
import { License, LicenseModel } from 'content-licensing-shared';
import { LicenseCache } from './license-cache';

export interface OfflineValidationOptions {
  maxOfflineDuration: number; // in milliseconds
  gracePeriod: number; // in milliseconds
  allowExpiredLicenses: boolean;
}

export class OfflineValidator {
  private licenseCache: LicenseCache;
  private options: OfflineValidationOptions;

  constructor(licenseCache: LicenseCache, options: OfflineValidationOptions) {
    this.licenseCache = licenseCache;
    this.options = options;
  }

  /**
   * Validates a license in offline mode
   * Requirements: 2.4, 5.4
   */
  validateOffline(contentId: string, deviceFingerprint: string): boolean {
    try {
      const cachedLicense = this.licenseCache.getLicense(contentId);
      
      if (!cachedLicense) {
        return false;
      }

      const license = new LicenseModel(cachedLicense);

      // Check basic license validity
      if (!this.isLicenseBasicallyValid(license)) {
        this.licenseCache.removeLicense(contentId);
        return false;
      }

      // Check device fingerprint
      if (!license.validateDeviceFingerprint(deviceFingerprint)) {
        this.licenseCache.removeLicense(contentId);
        return false;
      }

      // Check offline duration limits
      if (!this.isWithinOfflineLimits(license)) {
        this.licenseCache.removeLicense(contentId);
        return false;
      }

      return true;
    } catch (error) {
      console.error('Offline validation failed:', error);
      return false;
    }
  }

  /**
   * Checks if license is basically valid (ignoring network requirements)
   */
  private isLicenseBasicallyValid(license: LicenseModel): boolean {
    // Check if license is revoked
    if (license.status === 'revoked') {
      return false;
    }

    // Check if license is expired (unless we allow expired licenses)
    if (!this.options.allowExpiredLicenses && license.isExpired()) {
      return false;
    }

    return true;
  }

  /**
   * Checks if the license is within offline time limits
   */
  private isWithinOfflineLimits(license: LicenseModel): boolean {
    const now = Date.now();
    const lastValidated = license.lastValidatedAt.getTime();
    const timeSinceLastValidation = now - lastValidated;

    // Check if we're within the maximum offline duration
    if (timeSinceLastValidation > this.options.maxOfflineDuration) {
      return false;
    }

    // If we're past the grace period, we should try to revalidate online
    // but we can still allow offline usage
    if (timeSinceLastValidation > this.options.gracePeriod) {
      console.warn('License is past grace period, should revalidate online when possible');
    }

    return true;
  }

  /**
   * Gets the remaining offline time for a license
   */
  getRemainingOfflineTime(contentId: string): number {
    try {
      const cachedLicense = this.licenseCache.getLicense(contentId);
      
      if (!cachedLicense) {
        return 0;
      }

      const license = new LicenseModel(cachedLicense);
      const now = Date.now();
      const lastValidated = license.lastValidatedAt.getTime();
      const timeSinceLastValidation = now - lastValidated;
      
      return Math.max(0, this.options.maxOfflineDuration - timeSinceLastValidation);
    } catch (error) {
      console.error('Failed to get remaining offline time:', error);
      return 0;
    }
  }

  /**
   * Checks if a license needs online revalidation
   */
  needsOnlineRevalidation(contentId: string): boolean {
    try {
      const cachedLicense = this.licenseCache.getLicense(contentId);
      
      if (!cachedLicense) {
        return true;
      }

      const license = new LicenseModel(cachedLicense);
      const now = Date.now();
      const lastValidated = license.lastValidatedAt.getTime();
      const timeSinceLastValidation = now - lastValidated;
      
      return timeSinceLastValidation > this.options.gracePeriod;
    } catch (error) {
      console.error('Failed to check revalidation need:', error);
      return true;
    }
  }

  /**
   * Updates the offline validation options
   */
  updateOptions(options: Partial<OfflineValidationOptions>): void {
    this.options = { ...this.options, ...options };
  }

  /**
   * Gets current offline validation statistics
   */
  getOfflineStats(): {
    totalCachedLicenses: number;
    validOfflineLicenses: number;
    expiredLicenses: number;
    needingRevalidation: number;
  } {
    const stats = this.licenseCache.getCacheStats();
    
    // This is a simplified implementation
    // In a real scenario, we'd iterate through all cached licenses
    return {
      totalCachedLicenses: stats.totalEntries,
      validOfflineLicenses: 0, // Would need to check each license
      expiredLicenses: 0, // Would need to check each license
      needingRevalidation: 0 // Would need to check each license
    };
  }
}
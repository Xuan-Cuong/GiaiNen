import { LicenseCache } from './license-cache';
export interface OfflineValidationOptions {
    maxOfflineDuration: number;
    gracePeriod: number;
    allowExpiredLicenses: boolean;
}
export declare class OfflineValidator {
    private licenseCache;
    private options;
    constructor(licenseCache: LicenseCache, options: OfflineValidationOptions);
    /**
     * Validates a license in offline mode
     * Requirements: 2.4, 5.4
     */
    validateOffline(contentId: string, deviceFingerprint: string): boolean;
    /**
     * Checks if license is basically valid (ignoring network requirements)
     */
    private isLicenseBasicallyValid;
    /**
     * Checks if the license is within offline time limits
     */
    private isWithinOfflineLimits;
    /**
     * Gets the remaining offline time for a license
     */
    getRemainingOfflineTime(contentId: string): number;
    /**
     * Checks if a license needs online revalidation
     */
    needsOnlineRevalidation(contentId: string): boolean;
    /**
     * Updates the offline validation options
     */
    updateOptions(options: Partial<OfflineValidationOptions>): void;
    /**
     * Gets current offline validation statistics
     */
    getOfflineStats(): {
        totalCachedLicenses: number;
        validOfflineLicenses: number;
        expiredLicenses: number;
        needingRevalidation: number;
    };
}
//# sourceMappingURL=offline-validator.d.ts.map
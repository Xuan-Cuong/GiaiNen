import { License } from 'content-licensing-shared';
import { ClientConfig } from '../config/client';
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
export declare class LicenseClient implements LicenseClientInterface {
    private httpClient;
    private retryHandler;
    private licenseCache;
    private offlineValidator;
    private config;
    private deviceFingerprint;
    private contentId;
    private currentLicense;
    constructor(options: LicenseClientOptions);
    /**
     * Validates a license using activation code
     * Requirements: 2.1, 2.2, 2.3
     */
    validateLicense(activationCode: string): Promise<boolean>;
    /**
     * Checks if there's a valid local license
     * Requirements: 2.4, 5.4
     */
    checkLocalLicense(): boolean;
    /**
     * Requests activation from user using UI components
     * Requirements: 2.1, 2.2, 2.3
     */
    requestActivation(): Promise<string>;
    /**
     * Caches a valid license locally
     * Requirements: 2.4, 5.4
     */
    cacheValidLicense(license: License): void;
    /**
     * Revokes a license
     * Requirements: 3.4
     */
    revokeLicense(licenseId: string): Promise<boolean>;
    /**
     * Checks if the client can connect to the license server
     */
    isOnline(): Promise<boolean>;
    /**
     * Gets the current license information
     */
    getCurrentLicense(): License | null;
    /**
     * Validates current license with server (background operation)
     */
    private revalidateLicenseAsync;
    /**
     * Generates a device fingerprint for the current device
     */
    private generateDeviceFingerprint;
    /**
     * Gets hardware ID (simplified implementation)
     */
    private getHardwareId;
    /**
     * Gets OS information
     */
    private getOSInfo;
    /**
     * Gets browser information
     */
    private getBrowserInfo;
    /**
     * Starts periodic license validation
     */
    startPeriodicValidation(): void;
    /**
     * Gets remaining offline time for current license
     * Requirements: 2.4, 5.4
     */
    getRemainingOfflineTime(): number;
    /**
     * Checks if current license needs online revalidation
     * Requirements: 2.4, 5.4
     */
    needsOnlineRevalidation(): boolean;
    /**
     * Gets offline validation statistics
     * Requirements: 2.4, 5.4
     */
    getOfflineStats(): {
        totalCachedLicenses: number;
        validOfflineLicenses: number;
        expiredLicenses: number;
        needingRevalidation: number;
    };
    /**
     * Updates offline validation options
     * Requirements: 2.4, 5.4
     */
    updateOfflineOptions(options: {
        maxOfflineDuration?: number;
        gracePeriod?: number;
        allowExpiredLicenses?: boolean;
    }): void;
    /**
     * Cleanup method
     */
    dispose(): void;
}
//# sourceMappingURL=license-client.d.ts.map
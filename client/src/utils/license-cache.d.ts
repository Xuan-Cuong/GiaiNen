import { License } from 'content-licensing-shared';
export interface LicenseCacheOptions {
    cacheDuration: number;
    encryptionEnabled: boolean;
    storagePrefix?: string;
}
export interface CachedLicense {
    license: License;
    cachedAt: number;
    expiresAt: number;
}
export declare class LicenseCache {
    private cacheDuration;
    private encryptionEnabled;
    private storagePrefix;
    private encryptionKey;
    constructor(options: LicenseCacheOptions);
    /**
     * Stores a license in the cache
     */
    storeLicense(contentId: string, license: License): void;
    /**
     * Retrieves a license from the cache
     */
    getLicense(contentId: string): License | null;
    /**
     * Removes a license from the cache
     */
    removeLicense(contentId: string): void;
    /**
     * Clears all cached licenses
     */
    clearAll(): void;
    /**
     * Checks if a license exists in cache (without retrieving it)
     */
    hasLicense(contentId: string): boolean;
    /**
     * Gets cache statistics
     */
    getCacheStats(): {
        totalEntries: number;
        totalSize: number;
    };
    private getStorageKey;
    private generateEncryptionKey;
    private encrypt;
    private decrypt;
    private simpleHash;
    private memoryCache;
}
//# sourceMappingURL=license-cache.d.ts.map
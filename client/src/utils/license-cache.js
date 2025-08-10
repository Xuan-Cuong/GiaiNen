"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LicenseCache = void 0;
class LicenseCache {
    constructor(options) {
        // Memory cache fallback for non-browser environments
        this.memoryCache = new Map();
        this.cacheDuration = options.cacheDuration;
        this.encryptionEnabled = options.encryptionEnabled;
        this.storagePrefix = options.storagePrefix || 'license_cache_';
        this.encryptionKey = this.generateEncryptionKey();
    }
    /**
     * Stores a license in the cache
     */
    storeLicense(contentId, license) {
        try {
            const now = Date.now();
            const cachedLicense = {
                license,
                cachedAt: now,
                expiresAt: now + this.cacheDuration
            };
            const key = this.getStorageKey(contentId);
            const data = JSON.stringify(cachedLicense);
            const finalData = this.encryptionEnabled ? this.encrypt(data) : data;
            if (typeof window !== 'undefined' && window.localStorage) {
                localStorage.setItem(key, finalData);
            }
            else {
                // Fallback for non-browser environments
                this.memoryCache.set(key, finalData);
            }
        }
        catch (error) {
            console.error('Failed to store license in cache:', error);
        }
    }
    /**
     * Retrieves a license from the cache
     */
    getLicense(contentId) {
        try {
            const key = this.getStorageKey(contentId);
            let data = null;
            if (typeof window !== 'undefined' && window.localStorage) {
                data = localStorage.getItem(key);
            }
            else {
                // Fallback for non-browser environments
                data = this.memoryCache.get(key) || null;
            }
            if (!data) {
                return null;
            }
            const decryptedData = this.encryptionEnabled ? this.decrypt(data) : data;
            const cachedLicense = JSON.parse(decryptedData);
            // Check if cache has expired
            if (Date.now() > cachedLicense.expiresAt) {
                this.removeLicense(contentId);
                return null;
            }
            // Convert date strings back to Date objects
            const license = {
                ...cachedLicense.license,
                activatedAt: new Date(cachedLicense.license.activatedAt),
                lastValidatedAt: new Date(cachedLicense.license.lastValidatedAt),
                expiresAt: cachedLicense.license.expiresAt ? new Date(cachedLicense.license.expiresAt) : undefined
            };
            return license;
        }
        catch (error) {
            console.error('Failed to retrieve license from cache:', error);
            return null;
        }
    }
    /**
     * Removes a license from the cache
     */
    removeLicense(contentId) {
        try {
            const key = this.getStorageKey(contentId);
            if (typeof window !== 'undefined' && window.localStorage) {
                localStorage.removeItem(key);
            }
            else {
                // Fallback for non-browser environments
                this.memoryCache.delete(key);
            }
        }
        catch (error) {
            console.error('Failed to remove license from cache:', error);
        }
    }
    /**
     * Clears all cached licenses
     */
    clearAll() {
        try {
            if (typeof window !== 'undefined' && window.localStorage) {
                const keys = Object.keys(localStorage);
                keys.forEach(key => {
                    if (key.startsWith(this.storagePrefix)) {
                        localStorage.removeItem(key);
                    }
                });
            }
            else {
                // Fallback for non-browser environments
                this.memoryCache.clear();
            }
        }
        catch (error) {
            console.error('Failed to clear license cache:', error);
        }
    }
    /**
     * Checks if a license exists in cache (without retrieving it)
     */
    hasLicense(contentId) {
        const key = this.getStorageKey(contentId);
        if (typeof window !== 'undefined' && window.localStorage) {
            return localStorage.getItem(key) !== null;
        }
        else {
            return this.memoryCache.has(key);
        }
    }
    /**
     * Gets cache statistics
     */
    getCacheStats() {
        let totalEntries = 0;
        let totalSize = 0;
        try {
            if (typeof window !== 'undefined' && window.localStorage) {
                const keys = Object.keys(localStorage);
                keys.forEach(key => {
                    if (key.startsWith(this.storagePrefix)) {
                        totalEntries++;
                        totalSize += localStorage.getItem(key)?.length || 0;
                    }
                });
            }
            else {
                totalEntries = this.memoryCache.size;
                this.memoryCache.forEach(value => {
                    totalSize += value.length;
                });
            }
        }
        catch (error) {
            console.error('Failed to get cache stats:', error);
        }
        return { totalEntries, totalSize };
    }
    getStorageKey(contentId) {
        return `${this.storagePrefix}${contentId}`;
    }
    generateEncryptionKey() {
        // In a real implementation, this should be derived from device-specific information
        // For now, we'll use a simple key generation
        const deviceInfo = typeof window !== 'undefined' ?
            `${navigator.userAgent}_${window.location.hostname}` :
            'server_environment';
        return this.simpleHash(deviceInfo);
    }
    encrypt(data) {
        if (!this.encryptionEnabled) {
            return data;
        }
        // Simple XOR encryption (in production, use proper encryption like AES)
        let encrypted = '';
        for (let i = 0; i < data.length; i++) {
            const keyChar = this.encryptionKey.charCodeAt(i % this.encryptionKey.length);
            const dataChar = data.charCodeAt(i);
            encrypted += String.fromCharCode(dataChar ^ keyChar);
        }
        return btoa(encrypted); // Base64 encode
    }
    decrypt(encryptedData) {
        if (!this.encryptionEnabled) {
            return encryptedData;
        }
        try {
            const encrypted = atob(encryptedData); // Base64 decode
            let decrypted = '';
            for (let i = 0; i < encrypted.length; i++) {
                const keyChar = this.encryptionKey.charCodeAt(i % this.encryptionKey.length);
                const encryptedChar = encrypted.charCodeAt(i);
                decrypted += String.fromCharCode(encryptedChar ^ keyChar);
            }
            return decrypted;
        }
        catch (error) {
            throw new Error('Failed to decrypt cached data');
        }
    }
    simpleHash(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32-bit integer
        }
        return Math.abs(hash).toString(16).padStart(8, '0');
    }
}
exports.LicenseCache = LicenseCache;
//# sourceMappingURL=license-cache.js.map
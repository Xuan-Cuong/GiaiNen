"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.LicenseClient = void 0;
const content_licensing_shared_1 = require("content-licensing-shared");
const http_client_1 = require("../utils/http-client");
const retry_handler_1 = require("../utils/retry-handler");
const license_cache_1 = require("../utils/license-cache");
const offline_validator_1 = require("../utils/offline-validator");
class LicenseClient {
    constructor(options) {
        this.currentLicense = null;
        this.config = options.config;
        this.deviceFingerprint = options.deviceFingerprint || this.generateDeviceFingerprint();
        this.contentId = options.contentId || 'default';
        this.httpClient = new http_client_1.HttpClient({
            baseUrl: this.config.licenseServerUrl,
            timeout: this.config.apiTimeout
        });
        this.retryHandler = new retry_handler_1.RetryHandler({
            maxRetries: 3,
            baseDelay: 1000,
            maxDelay: 10000
        });
        this.licenseCache = new license_cache_1.LicenseCache({
            cacheDuration: this.config.cacheDuration,
            encryptionEnabled: this.config.localStorageEncryption
        });
        this.offlineValidator = new offline_validator_1.OfflineValidator(this.licenseCache, {
            maxOfflineDuration: this.config.offlineGracePeriod,
            gracePeriod: this.config.validationInterval,
            allowExpiredLicenses: false
        });
    }
    /**
     * Validates a license using activation code
     * Requirements: 2.1, 2.2, 2.3
     */
    async validateLicense(activationCode) {
        try {
            // First check if we have a valid cached license
            if (this.checkLocalLicense()) {
                return true;
            }
            // Attempt to activate license with the server
            const activationRequest = {
                activationCode,
                deviceFingerprint: this.deviceFingerprint
            };
            const response = await this.retryHandler.execute(async () => {
                return await this.httpClient.post('/api/licenses/activate', activationRequest);
            });
            if (response.success && response.data) {
                const license = new content_licensing_shared_1.LicenseModel(response.data);
                // Validate the license
                if (license.isValid() && license.validateDeviceFingerprint(this.deviceFingerprint)) {
                    this.currentLicense = license.toJSON();
                    this.cacheValidLicense(this.currentLicense);
                    return true;
                }
            }
            return false;
        }
        catch (error) {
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
    checkLocalLicense() {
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
        }
        catch (error) {
            console.error('Local license check failed:', error);
            return false;
        }
    }
    /**
     * Requests activation from user using UI components
     * Requirements: 2.1, 2.2, 2.3
     */
    async requestActivation() {
        // Dynamic import to avoid bundling UI components when not needed
        const { ActivationFlow } = await Promise.resolve().then(() => __importStar(require('../ui/activation-flow')));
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
        }
        else if (result.cancelled) {
            throw new Error('Activation cancelled by user');
        }
        else {
            throw new Error(result.error || 'Activation failed');
        }
    }
    /**
     * Caches a valid license locally
     * Requirements: 2.4, 5.4
     */
    cacheValidLicense(license) {
        try {
            this.licenseCache.storeLicense(this.contentId, license);
            this.currentLicense = license;
        }
        catch (error) {
            console.error('Failed to cache license:', error);
        }
    }
    /**
     * Revokes a license
     * Requirements: 3.4
     */
    async revokeLicense(licenseId) {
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
        }
        catch (error) {
            console.error('License revocation failed:', error);
            return false;
        }
    }
    /**
     * Checks if the client can connect to the license server
     */
    async isOnline() {
        try {
            const response = await this.httpClient.get('/api/health');
            return response.success;
        }
        catch (error) {
            return false;
        }
    }
    /**
     * Gets the current license information
     */
    getCurrentLicense() {
        return this.currentLicense;
    }
    /**
     * Validates current license with server (background operation)
     */
    async revalidateLicenseAsync(licenseId) {
        try {
            const validationRequest = {
                licenseId,
                deviceFingerprint: this.deviceFingerprint
            };
            const response = await this.httpClient.post('/api/licenses/validate', validationRequest);
            if (response.success && response.data?.valid && response.data.license) {
                const license = new content_licensing_shared_1.LicenseModel(response.data.license);
                license.updateLastValidated();
                this.cacheValidLicense(license.toJSON());
            }
            else {
                // License is no longer valid, remove from cache
                this.licenseCache.removeLicense(this.contentId);
                this.currentLicense = null;
            }
        }
        catch (error) {
            console.error('Background license revalidation failed:', error);
        }
    }
    /**
     * Generates a device fingerprint for the current device
     */
    generateDeviceFingerprint() {
        const deviceInfo = {
            hardwareId: this.getHardwareId(),
            osInfo: this.getOSInfo(),
            browserInfo: this.getBrowserInfo()
        };
        return content_licensing_shared_1.LicenseModel.generateDeviceFingerprint(deviceInfo);
    }
    /**
     * Gets hardware ID (simplified implementation)
     */
    getHardwareId() {
        // In a real implementation, this would use native APIs to get hardware info
        // For now, we'll use a combination of available browser/system info
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        ctx.textBaseline = 'top';
        ctx.font = '14px Arial';
        ctx.fillText('Hardware fingerprint', 2, 2);
        const hardwareHash = canvas.toDataURL().slice(-50);
        return `hw_${hardwareHash}`;
    }
    /**
     * Gets OS information
     */
    getOSInfo() {
        return navigator.platform || 'unknown';
    }
    /**
     * Gets browser information
     */
    getBrowserInfo() {
        return navigator.userAgent.slice(0, 100);
    }
    /**
     * Starts periodic license validation
     */
    startPeriodicValidation() {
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
    getRemainingOfflineTime() {
        return this.offlineValidator.getRemainingOfflineTime(this.contentId);
    }
    /**
     * Checks if current license needs online revalidation
     * Requirements: 2.4, 5.4
     */
    needsOnlineRevalidation() {
        return this.offlineValidator.needsOnlineRevalidation(this.contentId);
    }
    /**
     * Gets offline validation statistics
     * Requirements: 2.4, 5.4
     */
    getOfflineStats() {
        return this.offlineValidator.getOfflineStats();
    }
    /**
     * Updates offline validation options
     * Requirements: 2.4, 5.4
     */
    updateOfflineOptions(options) {
        this.offlineValidator.updateOptions(options);
    }
    /**
     * Cleanup method
     */
    dispose() {
        // Clean up any resources, timers, etc.
        this.currentLicense = null;
    }
}
exports.LicenseClient = LicenseClient;
//# sourceMappingURL=license-client.js.map
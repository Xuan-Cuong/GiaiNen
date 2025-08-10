import { LicenseClient, LicenseClientInterface } from '../license-client';
import { ClientConfig } from '../../config/client';
import { License, LicenseModel } from 'content-licensing-shared';
import { HttpClient } from '../../utils/http-client';
import { RetryHandler } from '../../utils/retry-handler';
import { LicenseCache } from '../../utils/license-cache';

// Mock the dependencies
jest.mock('../../utils/http-client');
jest.mock('../../utils/retry-handler');
jest.mock('../../utils/license-cache');

const MockedHttpClient = HttpClient as jest.MockedClass<typeof HttpClient>;
const MockedRetryHandler = RetryHandler as jest.MockedClass<typeof RetryHandler>;
const MockedLicenseCache = LicenseCache as jest.MockedClass<typeof LicenseCache>;

describe('LicenseClient', () => {
  let licenseClient: LicenseClient;
  let mockConfig: ClientConfig;
  let mockHttpClient: jest.Mocked<HttpClient>;
  let mockRetryHandler: jest.Mocked<RetryHandler>;
  let mockLicenseCache: jest.Mocked<LicenseCache>;

  const mockLicense: License = {
    id: 'lic_123',
    activationCodeId: 'ac_123',
    deviceFingerprint: 'fp_abcd1234_1234567890123',
    status: 'active',
    activatedAt: new Date('2024-01-01T00:00:00Z'),
    lastValidatedAt: new Date('2024-01-01T00:00:00Z'),
    expiresAt: new Date('2024-12-31T23:59:59Z'),
    permissions: ['read', 'execute']
  };

  beforeEach(() => {
    mockConfig = {
      licenseServerUrl: 'http://localhost:3000',
      apiTimeout: 30000,
      cacheDuration: 86400000,
      validationInterval: 3600000,
      offlineModeEnabled: true,
      offlineGracePeriod: 604800000,
      contentEncryptionEnabled: true,
      localStorageEncryption: true
    };

    // Reset mocks
    jest.clearAllMocks();

    // Setup mock implementations
    mockHttpClient = {
      get: jest.fn(),
      post: jest.fn(),
      put: jest.fn(),
      delete: jest.fn()
    } as any;

    mockRetryHandler = {
      execute: jest.fn()
    } as any;

    mockLicenseCache = {
      storeLicense: jest.fn(),
      getLicense: jest.fn(),
      removeLicense: jest.fn(),
      clearAll: jest.fn(),
      hasLicense: jest.fn(),
      getCacheStats: jest.fn()
    } as any;

    MockedHttpClient.mockImplementation(() => mockHttpClient);
    MockedRetryHandler.mockImplementation(() => mockRetryHandler);
    MockedLicenseCache.mockImplementation(() => mockLicenseCache);

    licenseClient = new LicenseClient({
      config: mockConfig,
      deviceFingerprint: 'fp_test1234_1234567890123',
      contentId: 'test-content'
    });
  });

  describe('constructor', () => {
    it('should initialize with provided configuration', () => {
      expect(MockedHttpClient).toHaveBeenCalledWith({
        baseUrl: mockConfig.licenseServerUrl,
        timeout: mockConfig.apiTimeout
      });

      expect(MockedRetryHandler).toHaveBeenCalledWith({
        maxRetries: 3,
        baseDelay: 1000,
        maxDelay: 10000
      });

      expect(MockedLicenseCache).toHaveBeenCalledWith({
        cacheDuration: mockConfig.cacheDuration,
        encryptionEnabled: mockConfig.localStorageEncryption
      });
    });

    it('should generate device fingerprint if not provided', () => {
      const clientWithoutFingerprint = new LicenseClient({
        config: mockConfig,
        contentId: 'test-content'
      });

      expect(clientWithoutFingerprint).toBeDefined();
    });
  });

  describe('validateLicense', () => {
    it('should return true if local license is valid', async () => {
      // Mock checkLocalLicense to return true
      jest.spyOn(licenseClient, 'checkLocalLicense').mockReturnValue(true);

      const result = await licenseClient.validateLicense('test-activation-code');

      expect(result).toBe(true);
      expect(mockRetryHandler.execute).not.toHaveBeenCalled();
    });

    it('should activate license with server when no local license exists', async () => {
      // Mock checkLocalLicense to return false
      jest.spyOn(licenseClient, 'checkLocalLicense').mockReturnValue(false);

      // Mock successful server response
      mockRetryHandler.execute.mockResolvedValue({
        success: true,
        data: mockLicense
      });

      const result = await licenseClient.validateLicense('test-activation-code');

      expect(result).toBe(true);
      expect(mockRetryHandler.execute).toHaveBeenCalledWith(expect.any(Function));
      expect(mockLicenseCache.storeLicense).toHaveBeenCalledWith('test-content', mockLicense);
    });

    it('should return false when server activation fails', async () => {
      jest.spyOn(licenseClient, 'checkLocalLicense').mockReturnValue(false);

      mockRetryHandler.execute.mockResolvedValue({
        success: false,
        error: 'Invalid activation code'
      });

      const result = await licenseClient.validateLicense('invalid-code');

      expect(result).toBe(false);
    });

    it('should fallback to local license when server is unreachable and offline mode is enabled', async () => {
      jest.spyOn(licenseClient, 'checkLocalLicense')
        .mockReturnValueOnce(false) // First call in validateLicense
        .mockReturnValueOnce(true); // Second call in catch block

      mockRetryHandler.execute.mockRejectedValue(new Error('Network error'));

      const result = await licenseClient.validateLicense('test-activation-code');

      expect(result).toBe(true);
    });

    it('should return false when server fails and offline mode is disabled', async () => {
      const offlineDisabledConfig = { ...mockConfig, offlineModeEnabled: false };
      const offlineDisabledClient = new LicenseClient({
        config: offlineDisabledConfig,
        deviceFingerprint: 'fp_test1234_1234567890123',
        contentId: 'test-content'
      });

      jest.spyOn(offlineDisabledClient, 'checkLocalLicense').mockReturnValue(false);
      mockRetryHandler.execute.mockRejectedValue(new Error('Network error'));

      const result = await offlineDisabledClient.validateLicense('test-activation-code');

      expect(result).toBe(false);
    });
  });

  describe('checkLocalLicense', () => {
    it('should return true for valid cached license', () => {
      mockLicenseCache.getLicense.mockReturnValue(mockLicense);

      const result = licenseClient.checkLocalLicense();

      expect(result).toBe(true);
      expect(mockLicenseCache.getLicense).toHaveBeenCalledWith('test-content');
    });

    it('should return false when no cached license exists', () => {
      mockLicenseCache.getLicense.mockReturnValue(null);

      const result = licenseClient.checkLocalLicense();

      expect(result).toBe(false);
    });

    it('should remove invalid license from cache', () => {
      const expiredLicense = {
        ...mockLicense,
        status: 'expired' as const
      };
      mockLicenseCache.getLicense.mockReturnValue(expiredLicense);

      const result = licenseClient.checkLocalLicense();

      expect(result).toBe(false);
      expect(mockLicenseCache.removeLicense).toHaveBeenCalledWith('test-content');
    });

    it('should remove license with wrong device fingerprint', () => {
      const wrongFingerprintLicense = {
        ...mockLicense,
        deviceFingerprint: 'fp_wrong1234_1234567890123'
      };
      mockLicenseCache.getLicense.mockReturnValue(wrongFingerprintLicense);

      const result = licenseClient.checkLocalLicense();

      expect(result).toBe(false);
      expect(mockLicenseCache.removeLicense).toHaveBeenCalledWith('test-content');
    });

    it('should handle cache errors gracefully', () => {
      mockLicenseCache.getLicense.mockImplementation(() => {
        throw new Error('Cache error');
      });

      const result = licenseClient.checkLocalLicense();

      expect(result).toBe(false);
    });
  });

  describe('requestActivation', () => {
    it('should throw error indicating UI integration needed', async () => {
      await expect(licenseClient.requestActivation()).rejects.toThrow(
        'Activation UI not implemented. This method should be overridden by UI components.'
      );
    });
  });

  describe('cacheValidLicense', () => {
    it('should store license in cache', () => {
      licenseClient.cacheValidLicense(mockLicense);

      expect(mockLicenseCache.storeLicense).toHaveBeenCalledWith('test-content', mockLicense);
    });

    it('should handle cache errors gracefully', () => {
      mockLicenseCache.storeLicense.mockImplementation(() => {
        throw new Error('Cache error');
      });

      expect(() => licenseClient.cacheValidLicense(mockLicense)).not.toThrow();
    });
  });

  describe('revokeLicense', () => {
    it('should revoke license successfully', async () => {
      mockRetryHandler.execute.mockResolvedValue({ success: true, status: 200 });

      const result = await licenseClient.revokeLicense('lic_123');

      expect(result).toBe(true);
      expect(mockLicenseCache.removeLicense).toHaveBeenCalledWith('test-content');
    });

    it('should return false when revocation fails', async () => {
      mockRetryHandler.execute.mockResolvedValue({ success: false, status: 400 });

      const result = await licenseClient.revokeLicense('lic_123');

      expect(result).toBe(false);
    });

    it('should handle network errors', async () => {
      mockRetryHandler.execute.mockRejectedValue(new Error('Network error'));

      const result = await licenseClient.revokeLicense('lic_123');

      expect(result).toBe(false);
    });
  });

  describe('isOnline', () => {
    it('should return true when server is reachable', async () => {
      mockHttpClient.get.mockResolvedValue({ success: true, status: 200 });

      const result = await licenseClient.isOnline();

      expect(result).toBe(true);
      expect(mockHttpClient.get).toHaveBeenCalledWith('/api/health');
    });

    it('should return false when server is unreachable', async () => {
      mockHttpClient.get.mockRejectedValue(new Error('Network error'));

      const result = await licenseClient.isOnline();

      expect(result).toBe(false);
    });
  });

  describe('getCurrentLicense', () => {
    it('should return current license', () => {
      // Set up a license first
      licenseClient.cacheValidLicense(mockLicense);

      const result = licenseClient.getCurrentLicense();

      expect(result).toEqual(mockLicense);
    });

    it('should return null when no current license', () => {
      const result = licenseClient.getCurrentLicense();

      expect(result).toBeNull();
    });
  });

  describe('dispose', () => {
    it('should clean up resources', () => {
      licenseClient.cacheValidLicense(mockLicense);
      
      licenseClient.dispose();

      expect(licenseClient.getCurrentLicense()).toBeNull();
    });
  });
});
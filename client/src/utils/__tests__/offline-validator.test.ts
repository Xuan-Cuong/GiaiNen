import { OfflineValidator } from '../offline-validator';
import { LicenseCache } from '../license-cache';
import { License, LicenseModel } from 'content-licensing-shared';

// Mock the dependencies
jest.mock('../license-cache');
jest.mock('content-licensing-shared');

const MockedLicenseCache = LicenseCache as jest.MockedClass<typeof LicenseCache>;
const MockedLicenseModel = LicenseModel as jest.MockedClass<typeof LicenseModel>;

describe('OfflineValidator', () => {
  let offlineValidator: OfflineValidator;
  let mockLicenseCache: jest.Mocked<LicenseCache>;
  let mockLicenseModel: jest.Mocked<LicenseModel>;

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

  const validationOptions = {
    maxOfflineDuration: 604800000, // 7 days
    gracePeriod: 86400000, // 1 day
    allowExpiredLicenses: false
  };

  beforeEach(() => {
    jest.clearAllMocks();

    mockLicenseCache = {
      getLicense: jest.fn(),
      removeLicense: jest.fn(),
      getCacheStats: jest.fn()
    } as any;

    mockLicenseModel = {
      validateDeviceFingerprint: jest.fn(),
      isExpired: jest.fn(),
      status: 'active',
      lastValidatedAt: new Date('2024-01-01T00:00:00Z')
    } as any;

    MockedLicenseCache.mockImplementation(() => mockLicenseCache);
    MockedLicenseModel.mockImplementation(() => mockLicenseModel);

    offlineValidator = new OfflineValidator(mockLicenseCache, validationOptions);
  });

  describe('validateOffline', () => {
    it('should return true for valid cached license', () => {
      mockLicenseCache.getLicense.mockReturnValue(mockLicense);
      mockLicenseModel.validateDeviceFingerprint.mockReturnValue(true);
      mockLicenseModel.isExpired.mockReturnValue(false);

      // Mock recent validation time
      jest.spyOn(Date, 'now').mockReturnValue(new Date('2024-01-01T01:00:00Z').getTime());

      const result = offlineValidator.validateOffline('content1', 'fp_abcd1234_1234567890123');

      expect(result).toBe(true);
      expect(mockLicenseCache.getLicense).toHaveBeenCalledWith('content1');
    });

    it('should return false when no cached license exists', () => {
      mockLicenseCache.getLicense.mockReturnValue(null);

      const result = offlineValidator.validateOffline('content1', 'fp_abcd1234_1234567890123');

      expect(result).toBe(false);
    });

    it('should return false and remove license when device fingerprint does not match', () => {
      mockLicenseCache.getLicense.mockReturnValue(mockLicense);
      mockLicenseModel.validateDeviceFingerprint.mockReturnValue(false);

      const result = offlineValidator.validateOffline('content1', 'fp_wrong1234_1234567890123');

      expect(result).toBe(false);
      expect(mockLicenseCache.removeLicense).toHaveBeenCalledWith('content1');
    });

    it('should return false and remove license when license is revoked', () => {
      const revokedLicense = { ...mockLicense, status: 'revoked' as const };
      mockLicenseCache.getLicense.mockReturnValue(revokedLicense);
      mockLicenseModel.status = 'revoked';

      const result = offlineValidator.validateOffline('content1', 'fp_abcd1234_1234567890123');

      expect(result).toBe(false);
      expect(mockLicenseCache.removeLicense).toHaveBeenCalledWith('content1');
    });

    it('should return false when license is expired and expired licenses are not allowed', () => {
      mockLicenseCache.getLicense.mockReturnValue(mockLicense);
      mockLicenseModel.validateDeviceFingerprint.mockReturnValue(true);
      mockLicenseModel.isExpired.mockReturnValue(true);

      const result = offlineValidator.validateOffline('content1', 'fp_abcd1234_1234567890123');

      expect(result).toBe(false);
      expect(mockLicenseCache.removeLicense).toHaveBeenCalledWith('content1');
    });

    it('should return false when offline duration exceeds maximum', () => {
      mockLicenseCache.getLicense.mockReturnValue(mockLicense);
      mockLicenseModel.validateDeviceFingerprint.mockReturnValue(true);
      mockLicenseModel.isExpired.mockReturnValue(false);

      // Mock time that exceeds max offline duration (7 days + 1 hour)
      const futureTime = new Date('2024-01-01T00:00:00Z').getTime() + 604800000 + 3600000;
      jest.spyOn(Date, 'now').mockReturnValue(futureTime);

      const result = offlineValidator.validateOffline('content1', 'fp_abcd1234_1234567890123');

      expect(result).toBe(false);
      expect(mockLicenseCache.removeLicense).toHaveBeenCalledWith('content1');
    });

    it('should handle validation errors gracefully', () => {
      mockLicenseCache.getLicense.mockImplementation(() => {
        throw new Error('Cache error');
      });

      const result = offlineValidator.validateOffline('content1', 'fp_abcd1234_1234567890123');

      expect(result).toBe(false);
    });
  });

  describe('getRemainingOfflineTime', () => {
    it('should return correct remaining time', () => {
      mockLicenseCache.getLicense.mockReturnValue(mockLicense);

      // Mock current time as 1 day after last validation
      const currentTime = new Date('2024-01-02T00:00:00Z').getTime();
      jest.spyOn(Date, 'now').mockReturnValue(currentTime);

      const remainingTime = offlineValidator.getRemainingOfflineTime('content1');

      // Should have 6 days remaining (7 days - 1 day)
      const expectedRemaining = 604800000 - 86400000;
      expect(remainingTime).toBe(expectedRemaining);
    });

    it('should return 0 when no cached license exists', () => {
      mockLicenseCache.getLicense.mockReturnValue(null);

      const remainingTime = offlineValidator.getRemainingOfflineTime('content1');

      expect(remainingTime).toBe(0);
    });

    it('should return 0 when offline time has expired', () => {
      mockLicenseCache.getLicense.mockReturnValue(mockLicense);

      // Mock time that exceeds max offline duration
      const futureTime = new Date('2024-01-01T00:00:00Z').getTime() + 604800000 + 3600000;
      jest.spyOn(Date, 'now').mockReturnValue(futureTime);

      const remainingTime = offlineValidator.getRemainingOfflineTime('content1');

      expect(remainingTime).toBe(0);
    });
  });

  describe('needsOnlineRevalidation', () => {
    it('should return true when no cached license exists', () => {
      mockLicenseCache.getLicense.mockReturnValue(null);

      const needsRevalidation = offlineValidator.needsOnlineRevalidation('content1');

      expect(needsRevalidation).toBe(true);
    });

    it('should return false when within grace period', () => {
      mockLicenseCache.getLicense.mockReturnValue(mockLicense);

      // Mock time within grace period (30 minutes after last validation)
      const currentTime = new Date('2024-01-01T00:30:00Z').getTime();
      jest.spyOn(Date, 'now').mockReturnValue(currentTime);

      const needsRevalidation = offlineValidator.needsOnlineRevalidation('content1');

      expect(needsRevalidation).toBe(false);
    });

    it('should return true when past grace period', () => {
      mockLicenseCache.getLicense.mockReturnValue(mockLicense);

      // Mock time past grace period (2 days after last validation)
      const currentTime = new Date('2024-01-03T00:00:00Z').getTime();
      jest.spyOn(Date, 'now').mockReturnValue(currentTime);

      const needsRevalidation = offlineValidator.needsOnlineRevalidation('content1');

      expect(needsRevalidation).toBe(true);
    });
  });

  describe('updateOptions', () => {
    it('should update validation options', () => {
      const newOptions = {
        maxOfflineDuration: 1209600000, // 14 days
        allowExpiredLicenses: true
      };

      offlineValidator.updateOptions(newOptions);

      // Test that the new options are applied
      mockLicenseCache.getLicense.mockReturnValue(mockLicense);
      mockLicenseModel.validateDeviceFingerprint.mockReturnValue(true);
      mockLicenseModel.isExpired.mockReturnValue(true);

      // Should now allow expired licenses
      const result = offlineValidator.validateOffline('content1', 'fp_abcd1234_1234567890123');

      expect(result).toBe(true);
    });
  });

  describe('getOfflineStats', () => {
    it('should return offline statistics', () => {
      mockLicenseCache.getCacheStats.mockReturnValue({
        totalEntries: 5,
        totalSize: 1024
      });

      const stats = offlineValidator.getOfflineStats();

      expect(stats.totalCachedLicenses).toBe(5);
      expect(stats).toHaveProperty('validOfflineLicenses');
      expect(stats).toHaveProperty('expiredLicenses');
      expect(stats).toHaveProperty('needingRevalidation');
    });
  });
});
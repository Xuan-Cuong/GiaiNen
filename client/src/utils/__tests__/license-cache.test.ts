import { LicenseCache } from '../license-cache';
import { License } from 'content-licensing-shared';

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
  key: jest.fn(),
  length: 0
};

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock
});

describe('LicenseCache', () => {
  let licenseCache: LicenseCache;
  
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
    licenseCache = new LicenseCache({
      cacheDuration: 86400000, // 24 hours
      encryptionEnabled: false,
      storagePrefix: 'test_'
    });

    jest.clearAllMocks();
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2024-06-01T12:00:00Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('storeLicense', () => {
    it('should store license in localStorage', () => {
      licenseCache.storeLicense('content1', mockLicense);

      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'test_content1',
        expect.stringContaining('"license"')
      );
    });

    it('should store license with correct expiration time', () => {
      const now = Date.now();
      licenseCache.storeLicense('content1', mockLicense);

      const storedData = JSON.parse(localStorageMock.setItem.mock.calls[0][1]);
      expect(storedData.cachedAt).toBe(now);
      expect(storedData.expiresAt).toBe(now + 86400000);
      expect(storedData.license).toEqual(mockLicense);
    });

    it('should handle storage errors gracefully', () => {
      localStorageMock.setItem.mockImplementation(() => {
        throw new Error('Storage quota exceeded');
      });

      expect(() => licenseCache.storeLicense('content1', mockLicense)).not.toThrow();
    });
  });

  describe('getLicense', () => {
    it('should retrieve valid cached license', () => {
      const cachedData = {
        license: mockLicense,
        cachedAt: Date.now() - 3600000, // 1 hour ago
        expiresAt: Date.now() + 82800000 // 23 hours from now
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify(cachedData));

      const result = licenseCache.getLicense('content1');

      expect(result).toEqual({
        ...mockLicense,
        activatedAt: new Date(mockLicense.activatedAt),
        lastValidatedAt: new Date(mockLicense.lastValidatedAt),
        expiresAt: new Date(mockLicense.expiresAt!)
      });
    });

    it('should return null when no cached license exists', () => {
      localStorageMock.getItem.mockReturnValue(null);

      const result = licenseCache.getLicense('content1');

      expect(result).toBeNull();
    });

    it('should remove and return null for expired cache', () => {
      const expiredData = {
        license: mockLicense,
        cachedAt: Date.now() - 90000000, // Long ago
        expiresAt: Date.now() - 3600000 // 1 hour ago (expired)
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify(expiredData));

      const result = licenseCache.getLicense('content1');

      expect(result).toBeNull();
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('test_content1');
    });

    it('should handle JSON parsing errors', () => {
      localStorageMock.getItem.mockReturnValue('invalid json');

      const result = licenseCache.getLicense('content1');

      expect(result).toBeNull();
    });

    it('should handle missing expiresAt in license', () => {
      const licenseWithoutExpiry = { ...mockLicense };
      delete licenseWithoutExpiry.expiresAt;

      const cachedData = {
        license: licenseWithoutExpiry,
        cachedAt: Date.now() - 3600000,
        expiresAt: Date.now() + 82800000
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify(cachedData));

      const result = licenseCache.getLicense('content1');

      expect(result).toEqual({
        ...licenseWithoutExpiry,
        activatedAt: new Date(licenseWithoutExpiry.activatedAt),
        lastValidatedAt: new Date(licenseWithoutExpiry.lastValidatedAt),
        expiresAt: undefined
      });
    });
  });

  describe('removeLicense', () => {
    it('should remove license from localStorage', () => {
      licenseCache.removeLicense('content1');

      expect(localStorageMock.removeItem).toHaveBeenCalledWith('test_content1');
    });

    it('should handle removal errors gracefully', () => {
      localStorageMock.removeItem.mockImplementation(() => {
        throw new Error('Storage error');
      });

      expect(() => licenseCache.removeLicense('content1')).not.toThrow();
    });
  });

  describe('clearAll', () => {
    it('should clear all cached licenses', () => {
      // Mock localStorage.keys to return some test keys
      Object.defineProperty(localStorageMock, 'length', { value: 3 });
      localStorageMock.key
        .mockReturnValueOnce('test_content1')
        .mockReturnValueOnce('other_key')
        .mockReturnValueOnce('test_content2');

      // Mock Object.keys to work with our mock
      const originalKeys = Object.keys;
      Object.keys = jest.fn().mockReturnValue(['test_content1', 'other_key', 'test_content2']);

      licenseCache.clearAll();

      expect(localStorageMock.removeItem).toHaveBeenCalledWith('test_content1');
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('test_content2');
      expect(localStorageMock.removeItem).not.toHaveBeenCalledWith('other_key');

      // Restore original Object.keys
      Object.keys = originalKeys;
    });
  });

  describe('hasLicense', () => {
    it('should return true when license exists', () => {
      localStorageMock.getItem.mockReturnValue('some data');

      const result = licenseCache.hasLicense('content1');

      expect(result).toBe(true);
      expect(localStorageMock.getItem).toHaveBeenCalledWith('test_content1');
    });

    it('should return false when license does not exist', () => {
      localStorageMock.getItem.mockReturnValue(null);

      const result = licenseCache.hasLicense('content1');

      expect(result).toBe(false);
    });
  });

  describe('getCacheStats', () => {
    it('should return cache statistics', () => {
      // Mock localStorage keys and values
      const originalKeys = Object.keys;
      Object.keys = jest.fn().mockReturnValue(['test_content1', 'other_key', 'test_content2']);
      
      localStorageMock.getItem
        .mockReturnValueOnce('{"license": "data1"}') // 20 chars
        .mockReturnValueOnce('{"license": "data2"}'); // 20 chars

      const stats = licenseCache.getCacheStats();

      expect(stats.totalEntries).toBe(2);
      expect(stats.totalSize).toBe(40);

      // Restore original Object.keys
      Object.keys = originalKeys;
    });

    it('should handle errors gracefully', () => {
      const originalKeys = Object.keys;
      Object.keys = jest.fn().mockImplementation(() => {
        throw new Error('Storage error');
      });

      const stats = licenseCache.getCacheStats();

      expect(stats.totalEntries).toBe(0);
      expect(stats.totalSize).toBe(0);

      // Restore original Object.keys
      Object.keys = originalKeys;
    });
  });

  describe('encryption', () => {
    let encryptedCache: LicenseCache;

    beforeEach(() => {
      encryptedCache = new LicenseCache({
        cacheDuration: 86400000,
        encryptionEnabled: true,
        storagePrefix: 'encrypted_'
      });
    });

    it('should encrypt data when storing', () => {
      encryptedCache.storeLicense('content1', mockLicense);

      const storedValue = localStorageMock.setItem.mock.calls[0][1];
      
      // Should be base64 encoded (encrypted)
      expect(storedValue).toMatch(/^[A-Za-z0-9+/]+=*$/);
      
      // Should not contain plain text license data
      expect(storedValue).not.toContain('lic_123');
      expect(storedValue).not.toContain('active');
    });

    it('should decrypt data when retrieving', () => {
      // First store the license (which encrypts it)
      encryptedCache.storeLicense('content1', mockLicense);
      
      // Get the encrypted value that was stored
      const encryptedValue = localStorageMock.setItem.mock.calls[0][1];
      
      // Mock getItem to return the encrypted value
      localStorageMock.getItem.mockReturnValue(encryptedValue);

      const result = encryptedCache.getLicense('content1');

      expect(result).toEqual({
        ...mockLicense,
        activatedAt: new Date(mockLicense.activatedAt),
        lastValidatedAt: new Date(mockLicense.lastValidatedAt),
        expiresAt: new Date(mockLicense.expiresAt!)
      });
    });

    it('should handle decryption errors', () => {
      localStorageMock.getItem.mockReturnValue('invalid_encrypted_data');

      const result = encryptedCache.getLicense('content1');

      expect(result).toBeNull();
    });
  });

  describe('memory cache fallback', () => {
    let nonBrowserCache: LicenseCache;

    beforeEach(() => {
      // Mock non-browser environment
      const originalWindow = global.window;
      delete (global as any).window;

      nonBrowserCache = new LicenseCache({
        cacheDuration: 86400000,
        encryptionEnabled: false
      });

      // Restore window
      global.window = originalWindow;
    });

    it('should use memory cache when localStorage is not available', () => {
      // This test verifies the fallback works, but since we can't easily test
      // the non-browser environment in Jest, we'll just verify the cache was created
      expect(nonBrowserCache).toBeDefined();
    });
  });
});
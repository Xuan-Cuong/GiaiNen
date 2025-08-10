import { License } from '../license';

describe('License', () => {
  const validLicenseData = {
    activationCodeId: 'ac_123456789',
    deviceFingerprint: 'fp_abcd1234_1640995200000',
    status: 'active' as const,
    activatedAt: new Date('2024-01-01T00:00:00Z'),
    lastValidatedAt: new Date('2024-01-01T00:00:00Z'),
    permissions: ['read', 'execute']
  };

  describe('constructor', () => {
    it('should create a valid license with all required fields', () => {
      const license = new License(validLicenseData);

      expect(license.activationCodeId).toBe(validLicenseData.activationCodeId);
      expect(license.deviceFingerprint).toBe(validLicenseData.deviceFingerprint);
      expect(license.status).toBe(validLicenseData.status);
      expect(license.activatedAt).toBe(validLicenseData.activatedAt);
      expect(license.lastValidatedAt).toBe(validLicenseData.lastValidatedAt);
      expect(license.permissions).toEqual(validLicenseData.permissions);
      expect(license.id).toBeDefined();
    });

    it('should use provided ID if given', () => {
      const customId = 'custom-license-id';
      const license = new License({
        ...validLicenseData,
        id: customId,
      });

      expect(license.id).toBe(customId);
    });

    it('should generate ID if not provided', () => {
      const license = new License(validLicenseData);

      expect(license.id).toBeDefined();
      expect(license.id).toMatch(/^lic_\d+_[a-z0-9]+$/);
    });

    it('should set optional expiration date when provided', () => {
      const expiresAt = new Date('2024-12-31T23:59:59Z');
      const license = new License({
        ...validLicenseData,
        expiresAt,
      });

      expect(license.expiresAt).toBe(expiresAt);
    });

    it('should create a copy of permissions array', () => {
      const originalPermissions = ['read', 'write'];
      const license = new License({
        ...validLicenseData,
        permissions: originalPermissions,
      });

      expect(license.permissions).toEqual(originalPermissions);
      expect(license.permissions).not.toBe(originalPermissions); // Different reference
    });
  });

  describe('validation', () => {
    it('should throw error for empty activation code ID', () => {
      expect(() => {
        new License({
          ...validLicenseData,
          activationCodeId: '',
        });
      }).toThrow('Activation code ID is required');
    });

    it('should throw error for empty device fingerprint', () => {
      expect(() => {
        new License({
          ...validLicenseData,
          deviceFingerprint: '',
        });
      }).toThrow('Device fingerprint is required');
    });

    it('should throw error for invalid device fingerprint format', () => {
      expect(() => {
        new License({
          ...validLicenseData,
          deviceFingerprint: 'invalid-fingerprint',
        });
      }).toThrow('Invalid device fingerprint format');
    });

    it('should throw error when activation date is in the future', () => {
      const futureDate = new Date();
      futureDate.setFullYear(futureDate.getFullYear() + 1);

      expect(() => {
        new License({
          ...validLicenseData,
          activatedAt: futureDate,
        });
      }).toThrow('Activation date cannot be in the future');
    });

    it('should throw error when last validated date is before activation date', () => {
      expect(() => {
        new License({
          ...validLicenseData,
          activatedAt: new Date('2024-01-02T00:00:00Z'),
          lastValidatedAt: new Date('2024-01-01T00:00:00Z'),
        });
      }).toThrow('Last validated date cannot be before activation date');
    });

    it('should throw error when expiration date is before activation date', () => {
      expect(() => {
        new License({
          ...validLicenseData,
          activatedAt: new Date('2024-01-02T00:00:00Z'),
          lastValidatedAt: new Date('2024-01-02T00:00:00Z'),
          expiresAt: new Date('2024-01-01T00:00:00Z'),
        });
      }).toThrow('Expiration date must be after activation date');
    });

    it('should throw error when permissions is not an array', () => {
      expect(() => {
        new License({
          ...validLicenseData,
          permissions: 'not-an-array' as any,
        });
      }).toThrow('Permissions must be an array');
    });
  });

  describe('generateDeviceFingerprint', () => {
    const deviceInfo = {
      hardwareId: 'hw123456',
      osInfo: 'Windows 10',
      browserInfo: 'Chrome 91.0'
    };

    it('should generate a valid device fingerprint', () => {
      const fingerprint = License.generateDeviceFingerprint(deviceInfo);

      expect(fingerprint).toMatch(/^fp_[a-f0-9]{8,16}_\d{13}$/);
      expect(License.isValidDeviceFingerprint(fingerprint)).toBe(true);
    });

    it('should generate different fingerprints for different devices', () => {
      const fingerprint1 = License.generateDeviceFingerprint(deviceInfo);
      const fingerprint2 = License.generateDeviceFingerprint({
        ...deviceInfo,
        hardwareId: 'different-hw'
      });

      expect(fingerprint1).not.toBe(fingerprint2);
    });

    it('should work without browser info', () => {
      const fingerprint = License.generateDeviceFingerprint({
        hardwareId: 'hw123456',
        osInfo: 'Linux Ubuntu'
      });

      expect(License.isValidDeviceFingerprint(fingerprint)).toBe(true);
    });

    it('should throw error for missing hardware ID', () => {
      expect(() => {
        License.generateDeviceFingerprint({
          hardwareId: '',
          osInfo: 'Windows 10'
        });
      }).toThrow('Hardware ID and OS info are required');
    });

    it('should throw error for missing OS info', () => {
      expect(() => {
        License.generateDeviceFingerprint({
          hardwareId: 'hw123456',
          osInfo: ''
        });
      }).toThrow('Hardware ID and OS info are required');
    });
  });

  describe('isValidDeviceFingerprint', () => {
    it('should return true for valid fingerprint format', () => {
      expect(License.isValidDeviceFingerprint('fp_abcd1234_1640995200000')).toBe(true);
      expect(License.isValidDeviceFingerprint('fp_1234567890abcdef_1640995200000')).toBe(true);
    });

    it('should return false for invalid format', () => {
      expect(License.isValidDeviceFingerprint('invalid')).toBe(false);
      expect(License.isValidDeviceFingerprint('fp_short_123')).toBe(false);
      expect(License.isValidDeviceFingerprint('fp_abcd1234_notanumber')).toBe(false);
      expect(License.isValidDeviceFingerprint('wrong_abcd1234_1640995200000')).toBe(false);
    });

    it('should return false for null or undefined', () => {
      expect(License.isValidDeviceFingerprint(null as any)).toBe(false);
      expect(License.isValidDeviceFingerprint(undefined as any)).toBe(false);
    });

    it('should return false for non-string input', () => {
      expect(License.isValidDeviceFingerprint(123 as any)).toBe(false);
    });
  });

  describe('parseDeviceFingerprint', () => {
    it('should parse valid fingerprint', () => {
      const fingerprint = 'fp_abcd1234_1640995200000';
      const parsed = License.parseDeviceFingerprint(fingerprint);

      expect(parsed).toBeDefined();
      expect(parsed!.hardwareId).toBe('abcd1234');
      expect(parsed!.timestamp).toBe(1640995200000);
    });

    it('should return null for invalid fingerprint', () => {
      expect(License.parseDeviceFingerprint('invalid')).toBeNull();
      expect(License.parseDeviceFingerprint('fp_short_abc')).toBeNull();
    });
  });

  describe('validateDeviceFingerprint', () => {
    it('should return true for matching fingerprints', () => {
      const license = new License(validLicenseData);
      const matchingFingerprint = 'fp_abcd1234_1640995200001'; // Same hash, different timestamp

      expect(license.validateDeviceFingerprint(matchingFingerprint)).toBe(true);
    });

    it('should return false for non-matching fingerprints', () => {
      const license = new License(validLicenseData);
      const differentFingerprint = 'fp_different_1640995200000';

      expect(license.validateDeviceFingerprint(differentFingerprint)).toBe(false);
    });

    it('should return false for invalid fingerprint format', () => {
      const license = new License(validLicenseData);

      expect(license.validateDeviceFingerprint('invalid')).toBe(false);
    });
  });

  describe('isValid', () => {
    it('should return true for active non-expired license', () => {
      const license = new License(validLicenseData);

      expect(license.isValid()).toBe(true);
    });

    it('should return false for expired license', () => {
      const license = new License({
        ...validLicenseData,
        status: 'expired'
      });

      expect(license.isValid()).toBe(false);
    });

    it('should return false for revoked license', () => {
      const license = new License({
        ...validLicenseData,
        status: 'revoked'
      });

      expect(license.isValid()).toBe(false);
    });

    it('should return false for license with past expiration date', () => {
      const license = new License({
        ...validLicenseData,
        activatedAt: new Date('2023-01-01T00:00:00Z'),
        lastValidatedAt: new Date('2023-01-01T00:00:00Z'),
        expiresAt: new Date('2023-12-31T23:59:59Z') // Past date
      });

      expect(license.isValid()).toBe(false);
    });
  });

  describe('isExpired', () => {
    it('should return false when no expiration date is set', () => {
      const license = new License(validLicenseData);

      expect(license.isExpired()).toBe(false);
    });

    it('should return false when expiration date is in the future', () => {
      const futureDate = new Date();
      futureDate.setFullYear(futureDate.getFullYear() + 1);

      const license = new License({
        ...validLicenseData,
        expiresAt: futureDate
      });

      expect(license.isExpired()).toBe(false);
    });

    it('should return true when expiration date is in the past', () => {
      const license = new License({
        ...validLicenseData,
        activatedAt: new Date('2023-01-01T00:00:00Z'),
        lastValidatedAt: new Date('2023-01-01T00:00:00Z'),
        expiresAt: new Date('2023-12-31T23:59:59Z') // Past date
      });

      expect(license.isExpired()).toBe(true);
    });
  });

  describe('updateLastValidated', () => {
    it('should update the last validated timestamp', () => {
      const license = new License(validLicenseData);
      const originalTime = license.lastValidatedAt;

      // Wait a bit to ensure different timestamp
      setTimeout(() => {
        license.updateLastValidated();
        expect(license.lastValidatedAt.getTime()).toBeGreaterThan(originalTime.getTime());
      }, 1);
    });
  });

  describe('revoke', () => {
    it('should revoke active license', () => {
      const license = new License(validLicenseData);

      license.revoke();

      expect(license.status).toBe('revoked');
    });

    it('should revoke expired license', () => {
      const license = new License({
        ...validLicenseData,
        status: 'expired'
      });

      license.revoke();

      expect(license.status).toBe('revoked');
    });

    it('should throw error when trying to revoke already revoked license', () => {
      const license = new License({
        ...validLicenseData,
        status: 'revoked'
      });

      expect(() => license.revoke()).toThrow('License is already revoked');
    });
  });

  describe('markAsExpired', () => {
    it('should mark active license as expired', () => {
      const license = new License(validLicenseData);

      license.markAsExpired();

      expect(license.status).toBe('expired');
    });

    it('should throw error when trying to expire revoked license', () => {
      const license = new License({
        ...validLicenseData,
        status: 'revoked'
      });

      expect(() => license.markAsExpired()).toThrow('Cannot expire a revoked license');
    });
  });

  describe('permission methods', () => {
    const license = new License({
      ...validLicenseData,
      permissions: ['read', 'write', 'execute']
    });

    describe('hasPermission', () => {
      it('should return true for existing permission', () => {
        expect(license.hasPermission('read')).toBe(true);
        expect(license.hasPermission('write')).toBe(true);
      });

      it('should return false for non-existing permission', () => {
        expect(license.hasPermission('delete')).toBe(false);
      });
    });

    describe('hasAllPermissions', () => {
      it('should return true when all permissions exist', () => {
        expect(license.hasAllPermissions(['read', 'write'])).toBe(true);
      });

      it('should return false when some permissions are missing', () => {
        expect(license.hasAllPermissions(['read', 'delete'])).toBe(false);
      });

      it('should return true for empty array', () => {
        expect(license.hasAllPermissions([])).toBe(true);
      });
    });

    describe('hasAnyPermission', () => {
      it('should return true when at least one permission exists', () => {
        expect(license.hasAnyPermission(['read', 'delete'])).toBe(true);
      });

      it('should return false when no permissions exist', () => {
        expect(license.hasAnyPermission(['delete', 'admin'])).toBe(false);
      });

      it('should return false for empty array', () => {
        expect(license.hasAnyPermission([])).toBe(false);
      });
    });
  });

  describe('toJSON', () => {
    it('should return plain object representation', () => {
      const license = new License({
        ...validLicenseData,
        id: 'test-license-id'
      });

      const json = license.toJSON();

      expect(json).toEqual({
        id: 'test-license-id',
        activationCodeId: validLicenseData.activationCodeId,
        deviceFingerprint: validLicenseData.deviceFingerprint,
        status: validLicenseData.status,
        activatedAt: validLicenseData.activatedAt,
        lastValidatedAt: validLicenseData.lastValidatedAt,
        expiresAt: undefined,
        permissions: validLicenseData.permissions
      });
    });

    it('should include expiration date when present', () => {
      const expiresAt = new Date('2024-12-31T23:59:59Z');
      const license = new License({
        ...validLicenseData,
        id: 'test-license-id',
        expiresAt
      });

      const json = license.toJSON();

      expect(json.expiresAt).toBe(expiresAt);
    });

    it('should return a copy of permissions array', () => {
      const license = new License({
        ...validLicenseData,
        permissions: ['read', 'write']
      });

      const json = license.toJSON();

      expect(json.permissions).toEqual(['read', 'write']);
      expect(json.permissions).not.toBe(license.permissions); // Different reference
    });
  });
});
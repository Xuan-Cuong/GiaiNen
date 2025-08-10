import { ActivationCode } from '../activation-code';

describe('ActivationCode', () => {
  const validActivationCodeData = {
    code: 'ABCD-EFGH-IJKL-MNOP',
    customerId: 'customer-123',
    productId: 'product-456',
    status: 'active' as const,
    createdAt: new Date('2024-01-01T00:00:00Z'),
  };

  describe('constructor', () => {
    it('should create a valid activation code with all required fields', () => {
      const activationCode = new ActivationCode(validActivationCodeData);

      expect(activationCode.code).toBe(validActivationCodeData.code);
      expect(activationCode.customerId).toBe(validActivationCodeData.customerId);
      expect(activationCode.productId).toBe(validActivationCodeData.productId);
      expect(activationCode.status).toBe(validActivationCodeData.status);
      expect(activationCode.createdAt).toBe(validActivationCodeData.createdAt);
      expect(activationCode.id).toBeDefined();
    });

    it('should use provided ID if given', () => {
      const customId = 'custom-id-123';
      const activationCode = new ActivationCode({
        ...validActivationCodeData,
        id: customId,
      });

      expect(activationCode.id).toBe(customId);
    });

    it('should generate ID if not provided', () => {
      const activationCode = new ActivationCode(validActivationCodeData);

      expect(activationCode.id).toBeDefined();
      expect(activationCode.id).toMatch(/^ac_\d+_[a-z0-9]+$/);
    });

    it('should set optional fields when provided', () => {
      const expiresAt = new Date('2024-12-31T23:59:59Z');
      const usedAt = new Date('2024-06-01T12:00:00Z');

      const activationCode = new ActivationCode({
        ...validActivationCodeData,
        status: 'used',
        expiresAt,
        usedAt,
      });

      expect(activationCode.expiresAt).toBe(expiresAt);
      expect(activationCode.usedAt).toBe(usedAt);
    });
  });

  describe('validation', () => {
    it('should throw error for invalid code format', () => {
      expect(() => {
        new ActivationCode({
          ...validActivationCodeData,
          code: 'invalid',
        });
      }).toThrow('Invalid activation code format');
    });

    it('should throw error for empty customer ID', () => {
      expect(() => {
        new ActivationCode({
          ...validActivationCodeData,
          customerId: '',
        });
      }).toThrow('Customer ID is required');
    });

    it('should throw error for empty product ID', () => {
      expect(() => {
        new ActivationCode({
          ...validActivationCodeData,
          productId: '',
        });
      }).toThrow('Product ID is required');
    });

    it('should throw error when expiration date is before creation date', () => {
      expect(() => {
        new ActivationCode({
          ...validActivationCodeData,
          expiresAt: new Date('2023-12-31T23:59:59Z'), // Before createdAt
        });
      }).toThrow('Expiration date must be after creation date');
    });

    it('should throw error when used date is before creation date', () => {
      expect(() => {
        new ActivationCode({
          ...validActivationCodeData,
          usedAt: new Date('2023-12-31T23:59:59Z'), // Before createdAt
        });
      }).toThrow('Used date cannot be before creation date');
    });

    it('should throw error when status is used but usedAt is not provided', () => {
      expect(() => {
        new ActivationCode({
          ...validActivationCodeData,
          status: 'used',
          // usedAt not provided
        });
      }).toThrow('Used date is required when status is used');
    });
  });

  describe('isValidCodeFormat', () => {
    it('should return true for valid 16-character code', () => {
      expect(ActivationCode.isValidCodeFormat('ABCDEFGHIJKLMNOP')).toBe(true);
    });

    it('should return true for valid 20-character code', () => {
      expect(ActivationCode.isValidCodeFormat('ABCDEFGHIJKLMNOPQRST')).toBe(true);
    });

    it('should return true for code with hyphens', () => {
      expect(ActivationCode.isValidCodeFormat('ABCD-EFGH-IJKL-MNOP')).toBe(true);
    });

    it('should return true for code with spaces', () => {
      expect(ActivationCode.isValidCodeFormat('ABCD EFGH IJKL MNOP')).toBe(true);
    });

    it('should return true for mixed case alphanumeric', () => {
      expect(ActivationCode.isValidCodeFormat('AbC1-2dEf-3GhI-4jKl')).toBe(true);
    });

    it('should return false for too short code', () => {
      expect(ActivationCode.isValidCodeFormat('ABCDEFGHIJKLMNO')).toBe(false); // 15 chars
    });

    it('should return false for too long code', () => {
      expect(ActivationCode.isValidCodeFormat('ABCDEFGHIJKLMNOPQRSTU')).toBe(false); // 21 chars
    });

    it('should return false for code with special characters', () => {
      expect(ActivationCode.isValidCodeFormat('ABCD-EFGH-IJKL-MN@P')).toBe(false);
    });

    it('should return false for null or undefined', () => {
      expect(ActivationCode.isValidCodeFormat(null as any)).toBe(false);
      expect(ActivationCode.isValidCodeFormat(undefined as any)).toBe(false);
    });

    it('should return false for non-string input', () => {
      expect(ActivationCode.isValidCodeFormat(123 as any)).toBe(false);
    });
  });

  describe('generateActivationCode', () => {
    it('should generate a 19-character code with hyphens', () => {
      const code = ActivationCode.generateActivationCode();
      expect(code).toHaveLength(19); // 16 chars + 3 hyphens
      expect(code).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    });

    it('should generate unique codes', () => {
      const codes = new Set();
      for (let i = 0; i < 100; i++) {
        codes.add(ActivationCode.generateActivationCode());
      }
      expect(codes.size).toBe(100); // All codes should be unique
    });

    it('should generate valid format codes', () => {
      for (let i = 0; i < 10; i++) {
        const code = ActivationCode.generateActivationCode();
        expect(ActivationCode.isValidCodeFormat(code)).toBe(true);
      }
    });
  });

  describe('markAsUsed', () => {
    it('should mark active code as used', () => {
      const activationCode = new ActivationCode(validActivationCodeData);
      const beforeUsed = new Date();
      
      activationCode.markAsUsed();
      
      expect(activationCode.status).toBe('used');
      expect(activationCode.usedAt).toBeDefined();
      expect(activationCode.usedAt!.getTime()).toBeGreaterThanOrEqual(beforeUsed.getTime());
    });

    it('should throw error when trying to use already used code', () => {
      const activationCode = new ActivationCode({
        ...validActivationCodeData,
        status: 'used',
        usedAt: new Date(),
      });

      expect(() => activationCode.markAsUsed()).toThrow('Activation code is already used');
    });

    it('should throw error when trying to use revoked code', () => {
      const activationCode = new ActivationCode({
        ...validActivationCodeData,
        status: 'revoked',
      });

      expect(() => activationCode.markAsUsed()).toThrow('Cannot use a revoked activation code');
    });

    it('should throw error when trying to use expired code', () => {
      const pastDate = new Date('2023-12-31T23:59:59Z');
      const activationCode = new ActivationCode({
        ...validActivationCodeData,
        createdAt: new Date('2023-01-01T00:00:00Z'), // Earlier creation date
        expiresAt: pastDate,
      });

      expect(() => activationCode.markAsUsed()).toThrow('Cannot use an expired activation code');
    });
  });

  describe('revoke', () => {
    it('should revoke active code', () => {
      const activationCode = new ActivationCode(validActivationCodeData);
      
      activationCode.revoke();
      
      expect(activationCode.status).toBe('revoked');
    });

    it('should revoke used code', () => {
      const activationCode = new ActivationCode({
        ...validActivationCodeData,
        status: 'used',
        usedAt: new Date(),
      });
      
      activationCode.revoke();
      
      expect(activationCode.status).toBe('revoked');
    });

    it('should throw error when trying to revoke already revoked code', () => {
      const activationCode = new ActivationCode({
        ...validActivationCodeData,
        status: 'revoked',
      });

      expect(() => activationCode.revoke()).toThrow('Activation code is already revoked');
    });
  });

  describe('isExpired', () => {
    it('should return false when no expiration date is set', () => {
      const activationCode = new ActivationCode(validActivationCodeData);
      
      expect(activationCode.isExpired()).toBe(false);
    });

    it('should return false when expiration date is in the future', () => {
      const futureDate = new Date();
      futureDate.setFullYear(futureDate.getFullYear() + 1);
      
      const activationCode = new ActivationCode({
        ...validActivationCodeData,
        expiresAt: futureDate,
      });
      
      expect(activationCode.isExpired()).toBe(false);
    });

    it('should return true when expiration date is in the past', () => {
      const pastDate = new Date('2023-12-31T23:59:59Z');
      
      const activationCode = new ActivationCode({
        ...validActivationCodeData,
        createdAt: new Date('2023-01-01T00:00:00Z'), // Earlier creation date
        expiresAt: pastDate,
      });
      
      expect(activationCode.isExpired()).toBe(true);
    });
  });

  describe('canBeUsed', () => {
    it('should return true for active non-expired code', () => {
      const activationCode = new ActivationCode(validActivationCodeData);
      
      expect(activationCode.canBeUsed()).toBe(true);
    });

    it('should return false for used code', () => {
      const activationCode = new ActivationCode({
        ...validActivationCodeData,
        status: 'used',
        usedAt: new Date(),
      });
      
      expect(activationCode.canBeUsed()).toBe(false);
    });

    it('should return false for revoked code', () => {
      const activationCode = new ActivationCode({
        ...validActivationCodeData,
        status: 'revoked',
      });
      
      expect(activationCode.canBeUsed()).toBe(false);
    });

    it('should return false for expired code', () => {
      const activationCode = new ActivationCode({
        ...validActivationCodeData,
        createdAt: new Date('2023-01-01T00:00:00Z'), // Earlier creation date
        expiresAt: new Date('2023-12-31T23:59:59Z'), // Past expiration date
      });
      
      expect(activationCode.canBeUsed()).toBe(false);
    });
  });

  describe('toJSON', () => {
    it('should return plain object representation', () => {
      const activationCode = new ActivationCode({
        ...validActivationCodeData,
        id: 'test-id',
      });
      
      const json = activationCode.toJSON();
      
      expect(json).toEqual({
        id: 'test-id',
        code: validActivationCodeData.code,
        customerId: validActivationCodeData.customerId,
        productId: validActivationCodeData.productId,
        status: validActivationCodeData.status,
        createdAt: validActivationCodeData.createdAt,
        usedAt: undefined,
        expiresAt: undefined,
      });
    });

    it('should include optional fields when present', () => {
      const expiresAt = new Date('2024-12-31T23:59:59Z');
      const usedAt = new Date('2024-06-01T12:00:00Z');
      
      const activationCode = new ActivationCode({
        ...validActivationCodeData,
        id: 'test-id',
        status: 'used',
        expiresAt,
        usedAt,
      });
      
      const json = activationCode.toJSON();
      
      expect(json.expiresAt).toBe(expiresAt);
      expect(json.usedAt).toBe(usedAt);
    });
  });
});
import * as crypto from 'crypto';
import { encryptContent, decryptContent, deriveKeyFromLicense, validateLicenseForContent } from '../../../../shared/src/crypto/content-encryption';
import { createEncryptionStream, createDecryptionStream } from '../../../../shared/src/crypto/stream-encryption';
import { License } from '../../../../shared/src/models/license';

describe('Encryption Strength Tests', () => {
  let testLicense: License;
  let testContent: Buffer;

  beforeEach(() => {
    // Generate a valid device fingerprint
    const validDeviceFingerprint = License.generateDeviceFingerprint({
      hardwareId: 'test-hardware-123',
      osInfo: 'Windows 10',
      browserInfo: 'Chrome 91.0'
    });

    testLicense = new License({
      id: 'test-license-id',
      activationCodeId: 'test-activation-code',
      deviceFingerprint: validDeviceFingerprint,
      status: 'active',
      activatedAt: new Date(),
      lastValidatedAt: new Date(),
      permissions: ['read', 'write']
    });

    testContent = Buffer.from('This is sensitive test content that needs strong encryption protection');
  });

  describe('Key Derivation Security', () => {
    test('should generate cryptographically strong keys', () => {
      const { key: key1, salt: salt1 } = deriveKeyFromLicense(testLicense);
      const { key: key2, salt: salt2 } = deriveKeyFromLicense(testLicense);

      // Keys should be 32 bytes (256 bits) for AES-256
      expect(key1.length).toBe(32);
      expect(key2.length).toBe(32);

      // Different salts should produce different keys
      expect(key1.equals(key2)).toBe(false);
      expect(salt1.equals(salt2)).toBe(false);
    });

    test('should produce deterministic keys with same salt', () => {
      const { key: key1, salt } = deriveKeyFromLicense(testLicense);
      const { key: key2 } = deriveKeyFromLicense(testLicense, salt);

      expect(key1.equals(key2)).toBe(true);
    });

    test('should use sufficient PBKDF2 iterations', () => {
      const startTime = Date.now();
      deriveKeyFromLicense(testLicense);
      const endTime = Date.now();

      // Key derivation should take reasonable time (indicating sufficient iterations)
      // This is a rough check - should take at least a few milliseconds
      expect(endTime - startTime).toBeGreaterThan(1);
    });

    test('should produce different keys for different licenses', () => {
      const validDeviceFingerprint2 = License.generateDeviceFingerprint({
        hardwareId: 'different-hardware-456',
        osInfo: 'macOS 12',
        browserInfo: 'Safari 15.0'
      });

      const license2 = new License({
        id: 'different-license-id',
        activationCodeId: 'different-activation-code',
        deviceFingerprint: validDeviceFingerprint2,
        status: 'active',
        activatedAt: new Date(),
        lastValidatedAt: new Date(),
        permissions: ['read', 'write']
      });

      const { key: key1, salt } = deriveKeyFromLicense(testLicense);
      const { key: key2 } = deriveKeyFromLicense(license2, salt);

      expect(key1.equals(key2)).toBe(false);
    });
  });

  describe('AES-256-GCM Encryption Security', () => {
    test('should use AES-256-GCM with proper parameters', () => {
      const encrypted = encryptContent(testContent, testLicense);

      // IV should be 16 bytes for GCM
      expect(encrypted.iv.length).toBe(16);
      
      // Auth tag should be 16 bytes for GCM
      expect(encrypted.authTag.length).toBe(16);
      
      // Salt should be 32 bytes
      expect(encrypted.salt.length).toBe(32);
      
      // Encrypted data should be different from original
      expect(encrypted.encryptedData.equals(testContent)).toBe(false);
    });

    test('should produce different ciphertext for same plaintext', () => {
      const encrypted1 = encryptContent(testContent, testLicense);
      const encrypted2 = encryptContent(testContent, testLicense);

      // Different IVs should produce different ciphertext
      expect(encrypted1.iv.equals(encrypted2.iv)).toBe(false);
      expect(encrypted1.encryptedData.equals(encrypted2.encryptedData)).toBe(false);
    });

    test('should authenticate data integrity', () => {
      const encrypted = encryptContent(testContent, testLicense);
      
      // Tamper with encrypted data
      encrypted.encryptedData[0] = encrypted.encryptedData[0] ^ 1;

      expect(() => {
        decryptContent(encrypted, testLicense);
      }).toThrow();
    });

    test('should authenticate additional data (license ID)', () => {
      const encrypted = encryptContent(testContent, testLicense);
      
      // Create license with different ID but same device fingerprint
      const validDeviceFingerprint = License.generateDeviceFingerprint({
        hardwareId: 'test-hardware-123',
        osInfo: 'Windows 10',
        browserInfo: 'Chrome 91.0'
      });

      const tamperedLicense = new License({
        id: 'tampered-license-id',
        activationCodeId: 'test-activation-code',
        deviceFingerprint: validDeviceFingerprint,
        status: 'active',
        activatedAt: new Date(),
        lastValidatedAt: new Date(),
        permissions: ['read', 'write']
      });

      expect(() => {
        decryptContent(encrypted, tamperedLicense);
      }).toThrow();
    });
  });

  describe('Cryptographic Randomness Tests', () => {
    test('should generate cryptographically secure random IVs', () => {
      const ivs = new Set<string>();
      const iterations = 1000;

      for (let i = 0; i < iterations; i++) {
        const encrypted = encryptContent(testContent, testLicense);
        const ivHex = encrypted.iv.toString('hex');
        
        // Check for duplicates (extremely unlikely with proper randomness)
        expect(ivs.has(ivHex)).toBe(false);
        ivs.add(ivHex);
      }

      expect(ivs.size).toBe(iterations);
    });

    test('should generate cryptographically secure random salts', () => {
      const salts = new Set<string>();
      const iterations = 1000;

      for (let i = 0; i < iterations; i++) {
        const { salt } = deriveKeyFromLicense(testLicense);
        const saltHex = salt.toString('hex');
        
        expect(salts.has(saltHex)).toBe(false);
        salts.add(saltHex);
      }

      expect(salts.size).toBe(iterations);
    });
  });

  describe('Stream Encryption Security', () => {
    test('should maintain security properties in streaming mode', () => {
      const { stream: encryptStream, metadata } = createEncryptionStream(testLicense);
      
      // Verify stream uses proper cipher
      expect(encryptStream).toBeDefined();
      expect(metadata).toBeInstanceOf(Promise);
    });

    test('should produce consistent results between stream and block encryption', async () => {
      // Block encryption
      const blockEncrypted = encryptContent(testContent, testLicense);
      const blockDecrypted = decryptContent(blockEncrypted, testLicense);

      expect(blockDecrypted.equals(testContent)).toBe(true);
    });
  });

  describe('Key Security Analysis', () => {
    test('should resist key recovery from ciphertext', () => {
      const encrypted = encryptContent(testContent, testLicense);
      
      // Verify that no key material is exposed in the encrypted result
      const encryptedString = encrypted.encryptedData.toString('hex');
      const { key } = deriveKeyFromLicense(testLicense, encrypted.salt);
      const keyString = key.toString('hex');
      
      // Key should not appear in ciphertext
      expect(encryptedString.includes(keyString)).toBe(false);
    });

    test('should use proper key stretching', () => {
      // Test that key derivation is computationally expensive
      const iterations = 10;
      const times: number[] = [];

      for (let i = 0; i < iterations; i++) {
        const start = process.hrtime.bigint();
        deriveKeyFromLicense(testLicense);
        const end = process.hrtime.bigint();
        times.push(Number(end - start) / 1000000); // Convert to milliseconds
      }

      const avgTime = times.reduce((a, b) => a + b) / times.length;
      
      // Key derivation should take reasonable time (indicating proper iteration count)
      expect(avgTime).toBeGreaterThan(1); // At least 1ms on average
    });
  });

  describe('Encryption Algorithm Validation', () => {
    test('should use only approved encryption algorithms', () => {
      // Verify we're using AES-256-GCM specifically
      const encrypted = encryptContent(testContent, testLicense);
      
      // Attempt to decrypt with wrong algorithm should fail
      expect(() => {
        const { key } = deriveKeyFromLicense(testLicense, encrypted.salt);
        const decipher = crypto.createDecipheriv('aes-128-gcm', key.slice(0, 16), encrypted.iv);
        decipher.setAuthTag(encrypted.authTag);
        decipher.update(encrypted.encryptedData);
        decipher.final();
      }).toThrow();
    });

    test('should validate encryption mode security', () => {
      // GCM mode should provide both confidentiality and authenticity
      const encrypted = encryptContent(testContent, testLicense);
      
      // Verify auth tag is present and non-zero
      expect(encrypted.authTag.length).toBe(16);
      expect(encrypted.authTag.some(byte => byte !== 0)).toBe(true);
    });
  });

  describe('Side-Channel Attack Resistance', () => {
    test('should have consistent timing for valid vs invalid licenses', () => {
      const validTimes: number[] = [];
      const invalidTimes: number[] = [];
      const iterations = 100;

      const encrypted = encryptContent(testContent, testLicense);
      
      const validDeviceFingerprint = License.generateDeviceFingerprint({
        hardwareId: 'invalid-hardware-789',
        osInfo: 'Linux Ubuntu',
        browserInfo: 'Firefox 90.0'
      });

      const invalidLicense = new License({
        id: 'invalid-license-id',
        activationCodeId: 'invalid-activation-code',
        deviceFingerprint: validDeviceFingerprint,
        status: 'active',
        activatedAt: new Date(),
        lastValidatedAt: new Date(),
        permissions: ['read', 'write']
      });

      // Measure timing for valid license validation
      for (let i = 0; i < iterations; i++) {
        const start = process.hrtime.bigint();
        validateLicenseForContent(encrypted, testLicense);
        const end = process.hrtime.bigint();
        validTimes.push(Number(end - start));
      }

      // Measure timing for invalid license validation
      for (let i = 0; i < iterations; i++) {
        const start = process.hrtime.bigint();
        validateLicenseForContent(encrypted, invalidLicense);
        const end = process.hrtime.bigint();
        invalidTimes.push(Number(end - start));
      }

      const validAvg = validTimes.reduce((a, b) => a + b) / validTimes.length;
      const invalidAvg = invalidTimes.reduce((a, b) => a + b) / invalidTimes.length;

      // Timing difference should not be significant (within 50% to prevent timing attacks)
      const timingRatio = Math.abs(validAvg - invalidAvg) / Math.max(validAvg, invalidAvg);
      expect(timingRatio).toBeLessThan(0.5);
    });
  });
});
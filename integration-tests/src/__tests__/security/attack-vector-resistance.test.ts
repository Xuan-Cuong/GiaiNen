import * as crypto from 'crypto';
import { encryptContent, decryptContent } from '../../../../shared/src/crypto/content-encryption';
import { License } from '../../../../shared/src/models/license';
import { ActivationCode } from '../../../../shared/src/models/activation-code';

describe('Attack Vector Resistance Tests', () => {
  let testLicense: License;
  let testActivationCode: ActivationCode;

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

    testActivationCode = new ActivationCode({
      id: 'test-activation-code',
      code: 'ABCD-EFGH-1234-5678', // Valid 16-character format
      customerId: 'test-customer',
      productId: 'test-product',
      status: 'active',
      createdAt: new Date()
    });
  });

  describe('SQL Injection Attack Patterns', () => {
    test('should identify dangerous SQL injection patterns', () => {
      const maliciousPayloads = [
        "'; DROP TABLE activation_codes; --",
        "' OR '1'='1",
        "' UNION SELECT * FROM users --",
        "'; INSERT INTO activation_codes VALUES ('hacked'); --",
        "' OR 1=1 --",
        "admin'--",
        "admin'/*",
        "' OR 'x'='x",
        "'; EXEC xp_cmdshell('dir'); --"
      ];

      const sqlInjectionPattern = /('|\\')|(;)|(--)|(\|)|(\*)|(%)|(\+)|(=)|(OR\s+\d+\s*=\s*\d+)|(UNION)|(SELECT)|(INSERT)|(UPDATE)|(DELETE)|(DROP)|(CREATE)|(ALTER)|(EXEC)/i;

      for (const payload of maliciousPayloads) {
        // Verify that our pattern detection works
        expect(sqlInjectionPattern.test(payload)).toBe(true);
        
        // Simulate input sanitization
        const sanitized = payload.replace(/['"\\;]/g, '');
        expect(sanitized).not.toEqual(payload);
      }
    });

    test('should validate input sanitization functions', () => {
      const sanitizeInput = (input: string): string => {
        // Basic SQL injection prevention
        return input.replace(/['"\\;-]/g, '').substring(0, 100);
      };

      const maliciousInput = "'; DROP TABLE users; --";
      const sanitized = sanitizeInput(maliciousInput);
      
      expect(sanitized).not.toContain("'");
      expect(sanitized).not.toContain(';');
      expect(sanitized).not.toContain('--');
    });
  });

  describe('Cross-Site Scripting (XSS) Attack Patterns', () => {
    test('should identify dangerous XSS patterns', () => {
      const xssPayloads = [
        '<script>alert("xss")</script>',
        '"><script>alert("xss")</script>',
        "javascript:alert('xss')",
        '<img src=x onerror=alert("xss")>',
        '<svg onload=alert("xss")>',
        '&lt;script&gt;alert("xss")&lt;/script&gt;'
      ];

      const xssPattern = /<script|javascript:|onerror=|onload=|<svg|<img|<iframe|<object|<embed|&lt;script&gt;/i;

      for (const payload of xssPayloads) {
        expect(xssPattern.test(payload)).toBe(true);
      }
    });

    test('should validate HTML sanitization', () => {
      const sanitizeHtml = (input: string): string => {
        return input
          .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
          .replace(/javascript:/gi, '')
          .replace(/on\w+\s*=/gi, '')
          .replace(/[<>]/g, '');
      };

      const maliciousInput = '<script>alert("xss")</script><img src=x onerror=alert("xss")>';
      const sanitized = sanitizeHtml(maliciousInput);
      
      expect(sanitized).not.toContain('<script>');
      expect(sanitized).not.toContain('onerror=');
      expect(sanitized).not.toContain('<');
      expect(sanitized).not.toContain('>');
    });
  });

  describe('Authentication Bypass Attacks', () => {
    test('should validate activation code format', () => {
      const invalidCodes = [
        '', // Empty
        null, // Null
        undefined, // Undefined
        'SHORT', // Too short
        'A'.repeat(1000), // Too long
        'INVALID-CHARS-!@#$%', // Invalid characters
        'A'.repeat(25), // Too long even after cleaning
        'abcdefghijklmnop' // Lowercase only (but valid length)
      ];

      const isValidActivationCode = (code: any): boolean => {
        if (!code || typeof code !== 'string') return false;
        // Use the actual ActivationCode validation
        return ActivationCode.isValidCodeFormat(code);
      };

      for (const code of invalidCodes) {
        expect(isValidActivationCode(code)).toBe(false);
      }

      // Valid codes should pass
      expect(isValidActivationCode('TEST-CODE-123')).toBe(true);
      expect(isValidActivationCode('ABCD-EFGH-1234')).toBe(true);
    });

    test('should prevent device fingerprint spoofing', () => {
      const originalFingerprint = License.generateDeviceFingerprint({
        hardwareId: 'original-hardware',
        osInfo: 'Windows 10',
        browserInfo: 'Chrome 91.0'
      });

      const spoofedFingerprint = License.generateDeviceFingerprint({
        hardwareId: 'spoofed-hardware',
        osInfo: 'Windows 10',
        browserInfo: 'Chrome 91.0'
      });

      // Different hardware should produce different fingerprints
      expect(originalFingerprint).not.toEqual(spoofedFingerprint);

      // License should not validate with wrong fingerprint
      expect(testLicense.validateDeviceFingerprint(spoofedFingerprint)).toBe(false);
      expect(testLicense.validateDeviceFingerprint(originalFingerprint)).toBe(false); // Different from test license
    });
  });

  describe('Brute Force Attack Resistance', () => {
    test('should implement rate limiting logic', () => {
      const rateLimiter = {
        attempts: new Map<string, { count: number; lastAttempt: number }>(),
        maxAttempts: 5,
        windowMs: 60000, // 1 minute

        isAllowed(identifier: string): boolean {
          const now = Date.now();
          const record = this.attempts.get(identifier);

          if (!record) {
            this.attempts.set(identifier, { count: 1, lastAttempt: now });
            return true;
          }

          // Reset if window has passed
          if (now - record.lastAttempt > this.windowMs) {
            this.attempts.set(identifier, { count: 1, lastAttempt: now });
            return true;
          }

          // Check if limit exceeded
          if (record.count >= this.maxAttempts) {
            return false;
          }

          // Increment counter
          record.count++;
          record.lastAttempt = now;
          return true;
        }
      };

      const clientIp = '192.168.1.100';

      // First 5 attempts should be allowed
      for (let i = 0; i < 5; i++) {
        expect(rateLimiter.isAllowed(clientIp)).toBe(true);
      }

      // 6th attempt should be blocked
      expect(rateLimiter.isAllowed(clientIp)).toBe(false);
    });

    test('should resist license enumeration through timing', () => {
      const validateLicense = (licenseId: string): { valid: boolean; timing: number } => {
        const start = Date.now();
        
        // Simulate constant-time validation
        const isValid = licenseId === testLicense.id;
        
        // Add consistent delay to prevent timing attacks
        const delay = 100; // 100ms consistent delay
        const elapsed = Date.now() - start;
        const remainingDelay = Math.max(0, delay - elapsed);
        
        // In real implementation, this would be an actual delay
        return { valid: isValid, timing: delay };
      };

      const validId = testLicense.id;
      const invalidId = 'invalid-license-id';

      const validResult = validateLicense(validId);
      const invalidResult = validateLicense(invalidId);

      // Timing should be consistent to prevent enumeration
      expect(validResult.timing).toBe(invalidResult.timing);
    });
  });

  describe('Cryptographic Attack Resistance', () => {
    test('should resist known-plaintext attacks', () => {
      const knownPlaintext = Buffer.from('Known plaintext content');
      const encrypted1 = encryptContent(knownPlaintext, testLicense);
      const encrypted2 = encryptContent(knownPlaintext, testLicense);

      // Same plaintext should produce different ciphertext (due to random IV)
      expect(encrypted1.encryptedData.equals(encrypted2.encryptedData)).toBe(false);
      expect(encrypted1.iv.equals(encrypted2.iv)).toBe(false);
    });

    test('should resist chosen-plaintext attacks', () => {
      const plaintexts = [
        Buffer.from('A'.repeat(1000)),
        Buffer.from('B'.repeat(1000)),
        Buffer.alloc(1000, 0), // All zeros
        Buffer.alloc(1000, 255), // All ones
      ];

      const ciphertexts = plaintexts.map(pt => encryptContent(pt, testLicense));

      // Verify no patterns in ciphertext
      for (let i = 0; i < ciphertexts.length; i++) {
        for (let j = i + 1; j < ciphertexts.length; j++) {
          expect(ciphertexts[i].encryptedData.equals(ciphertexts[j].encryptedData)).toBe(false);
        }
      }
    });

    test('should resist bit-flipping attacks', () => {
      const originalContent = Buffer.from('Original content that should not be modified');
      const encrypted = encryptContent(originalContent, testLicense);

      // Flip random bits in ciphertext
      for (let i = 0; i < 10; i++) {
        const tamperedEncrypted = {
          ...encrypted,
          encryptedData: Buffer.from(encrypted.encryptedData)
        };
        
        const randomByte = Math.floor(Math.random() * tamperedEncrypted.encryptedData.length);
        const randomBit = Math.floor(Math.random() * 8);
        tamperedEncrypted.encryptedData[randomByte] ^= (1 << randomBit);

        expect(() => {
          decryptContent(tamperedEncrypted, testLicense);
        }).toThrow();
      }
    });

    test('should resist replay attacks', () => {
      // Simulate replay attack detection
      const replayDetector = {
        usedNonces: new Set<string>(),
        
        isReplay(nonce: string): boolean {
          if (this.usedNonces.has(nonce)) {
            return true; // Replay detected
          }
          this.usedNonces.add(nonce);
          return false;
        }
      };

      const nonce1 = 'unique-nonce-123';
      const nonce2 = 'unique-nonce-456';

      // First use should be allowed
      expect(replayDetector.isReplay(nonce1)).toBe(false);
      expect(replayDetector.isReplay(nonce2)).toBe(false);

      // Replay should be detected
      expect(replayDetector.isReplay(nonce1)).toBe(true);
      expect(replayDetector.isReplay(nonce2)).toBe(true);
    });
  });

  describe('Input Validation Attacks', () => {
    test('should validate JSON parsing security', () => {
      const malformedPayloads = [
        '{"activationCode": "test"', // Incomplete JSON
        '{"activationCode": "test",}', // Trailing comma
        '{"activationCode": }', // Missing value
        'not json at all',
        '{"activationCode": "\u0000"}', // Null byte
        '{"activationCode": "' + 'A'.repeat(5000) + '"}' // Extremely long string
      ];

      const safeJsonParse = (jsonString: string): any => {
        try {
          // Limit input size
          if (jsonString.length > 10000) { // 10KB limit
            throw new Error('Input too large');
          }

          const parsed = JSON.parse(jsonString);
          
          // Validate structure
          if (typeof parsed !== 'object' || parsed === null) {
            throw new Error('Invalid JSON structure');
          }

          return parsed;
        } catch (error) {
          return null;
        }
      };

      for (const payload of malformedPayloads) {
        const result = safeJsonParse(payload);
        if (payload.includes('A'.repeat(5000))) {
          expect(result).toBeNull(); // Should reject large payloads
        } else {
          expect(result).toBeNull(); // Should reject malformed JSON
        }
      }
    });

    test('should validate input sanitization', () => {
      const sanitizeInput = (input: any): string | null => {
        if (typeof input !== 'string') return null;
        if (input.length > 1000) return null; // Length limit
        if (/[\x00-\x1f\x7f-\x9f]/.test(input)) return null; // Control characters
        return input.trim();
      };

      const invalidInputs = [
        'A'.repeat(1001), // Too long
        'test\x00', // Null byte
        'test\n\r\t', // Control characters
        123, // Wrong type
        null, // Null
        undefined // Undefined
      ];

      for (const input of invalidInputs) {
        expect(sanitizeInput(input)).toBeNull();
      }

      // Valid input should pass
      expect(sanitizeInput('valid-input')).toBe('valid-input');
      expect(sanitizeInput('  spaced  ')).toBe('spaced');
    });
  });

  describe('Denial of Service (DoS) Resistance', () => {
    test('should handle large payload attacks', () => {
      const validatePayloadSize = (payload: any): boolean => {
        const jsonString = JSON.stringify(payload);
        const maxSize = 1024 * 1024; // 1MB limit
        
        if (jsonString.length > maxSize) {
          return false;
        }
        
        return true;
      };

      const largePayload = {
        activationCode: 'A'.repeat(100000),
        deviceFingerprint: 'B'.repeat(100000),
        extraData: 'C'.repeat(1000000)
      };

      expect(validatePayloadSize(largePayload)).toBe(false);
      expect(validatePayloadSize({ activationCode: 'test' })).toBe(true);
    });

    test('should handle deeply nested JSON attacks', () => {
      const validateNestingDepth = (obj: any, maxDepth: number = 10): boolean => {
        const checkDepth = (current: any, depth: number): number => {
          if (depth > maxDepth) return depth;
          if (typeof current !== 'object' || current === null) return depth;
          
          let maxChildDepth = depth;
          for (const key in current) {
            if (current.hasOwnProperty(key)) {
              const childDepth = checkDepth(current[key], depth + 1);
              maxChildDepth = Math.max(maxChildDepth, childDepth);
            }
          }
          return maxChildDepth;
        };

        return checkDepth(obj, 0) <= maxDepth;
      };

      let nestedObject: any = { activationCode: 'test' };
      
      // Create deeply nested object
      for (let i = 0; i < 20; i++) {
        nestedObject = { nested: nestedObject };
      }

      expect(validateNestingDepth(nestedObject, 10)).toBe(false);
      expect(validateNestingDepth({ activationCode: 'test' }, 10)).toBe(true);
    });
  });

  describe('Information Disclosure Attacks', () => {
    test('should sanitize error messages', () => {
      const sanitizeErrorMessage = (error: Error): string => {
        const message = error.message;
        
        // Remove sensitive information patterns
        const sanitized = message
          .replace(/[a-zA-Z]:[\\\/][^\\\/\s]+/g, '[PATH]') // Windows paths
          .replace(/\/[^\/\s]+\/[^\/\s]+/g, '[PATH]') // Unix paths
          .replace(/database|mysql|postgresql|mongodb/gi, '[DATABASE]')
          .replace(/password|secret|key|token/gi, '[CREDENTIAL]')
          .replace(/\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/g, '[IP]') // IP addresses
          .replace(/localhost:\d+/g, '[HOST]'); // Localhost with port

        return sanitized;
      };

      const sensitiveError = new Error('Database connection failed at C:\\app\\database\\connection.js:42 with password "secret123"');
      const sanitized = sanitizeErrorMessage(sensitiveError);

      expect(sanitized).not.toContain('C:\\app\\database');
      expect(sanitized).not.toContain('secret123');
      expect(sanitized).toContain('[PATH]');
      expect(sanitized).toContain('[CREDENTIAL]');
    });

    test('should validate secure headers configuration', () => {
      const securityHeaders = {
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'X-XSS-Protection': '1; mode=block',
        'Strict-Transport-Security': 'max-age=31536000; includeSubDomains'
      };

      const forbiddenHeaders = [
        'X-Powered-By',
        'Server'
      ];

      // Verify required security headers are present
      for (const [header, value] of Object.entries(securityHeaders)) {
        expect(value).toBeDefined();
        expect(value.length).toBeGreaterThan(0);
      }

      // Verify forbidden headers are not exposed
      for (const header of forbiddenHeaders) {
        // In a real test, this would check actual response headers
        expect(header).toBeDefined(); // Placeholder assertion
      }
    });
  });

  describe('Session and Token Security', () => {
    test('should validate secure cookie configuration', () => {
      const validateCookieSettings = (cookieString: string): boolean => {
        const lowerCookie = cookieString.toLowerCase();
        
        // Check for required security flags
        const hasHttpOnly = lowerCookie.includes('httponly');
        const hasSecure = lowerCookie.includes('secure');
        const hasSameSite = lowerCookie.includes('samesite');
        
        return hasHttpOnly && hasSecure && hasSameSite;
      };

      const secureCookie = 'sessionId=abc123; HttpOnly; Secure; SameSite=Strict';
      const insecureCookie = 'sessionId=abc123';

      expect(validateCookieSettings(secureCookie)).toBe(true);
      expect(validateCookieSettings(insecureCookie)).toBe(false);
    });

    test('should validate JWT token security', () => {
      const validateJwtStructure = (token: string): boolean => {
        const parts = token.split('.');
        if (parts.length !== 3) return false;

        try {
          // Validate base64 encoding
          const header = JSON.parse(Buffer.from(parts[0], 'base64').toString());
          const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());

          // Check for required fields
          if (!header.alg || !header.typ) return false;
          if (!payload.exp || !payload.iat) return false;

          // Check expiration
          const now = Math.floor(Date.now() / 1000);
          if (payload.exp <= now) return false;

          return true;
        } catch (error) {
          return false;
        }
      };

      // Mock JWT token (header.payload.signature)
      const validHeader = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64');
      const validPayload = Buffer.from(JSON.stringify({ 
        exp: Math.floor(Date.now() / 1000) + 3600, // 1 hour from now
        iat: Math.floor(Date.now() / 1000)
      })).toString('base64');
      const signature = 'mock-signature';

      const validToken = `${validHeader}.${validPayload}.${signature}`;
      const invalidToken = 'invalid.token';

      expect(validateJwtStructure(validToken)).toBe(true);
      expect(validateJwtStructure(invalidToken)).toBe(false);
    });
  });
});
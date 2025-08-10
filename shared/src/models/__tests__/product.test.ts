import { Product } from '../product';
import { LicenseTemplate } from '../../types/product';

describe('Product', () => {
  const validLicenseTemplate: LicenseTemplate = {
    maxDevices: 5,
    validityPeriod: 365,
    permissions: ['read', 'execute'],
    allowOffline: true,
    offlineGracePeriod: 7
  };

  const validProductData = {
    name: 'Test Application',
    version: '1.0.0',
    contentType: 'application' as const,
    protectionLevel: 'basic' as const,
    licenseTemplate: validLicenseTemplate
  };

  describe('constructor', () => {
    it('should create a valid product with all required fields', () => {
      const product = new Product(validProductData);

      expect(product.name).toBe(validProductData.name);
      expect(product.version).toBe(validProductData.version);
      expect(product.contentType).toBe(validProductData.contentType);
      expect(product.protectionLevel).toBe(validProductData.protectionLevel);
      expect(product.licenseTemplate).toEqual(validProductData.licenseTemplate);
      expect(product.id).toBeDefined();
    });

    it('should use provided ID if given', () => {
      const customId = 'custom-product-id';
      const product = new Product({
        ...validProductData,
        id: customId,
      });

      expect(product.id).toBe(customId);
    });

    it('should generate ID if not provided', () => {
      const product = new Product(validProductData);

      expect(product.id).toBeDefined();
      expect(product.id).toMatch(/^prod_\d+_[a-z0-9]+$/);
    });

    it('should create a copy of license template', () => {
      const product = new Product(validProductData);

      expect(product.licenseTemplate).toEqual(validLicenseTemplate);
      expect(product.licenseTemplate).not.toBe(validLicenseTemplate); // Different reference
    });
  });

  describe('validation', () => {
    it('should throw error for empty product name', () => {
      expect(() => {
        new Product({
          ...validProductData,
          name: '',
        });
      }).toThrow('Product name is required');
    });

    it('should throw error for product name exceeding 100 characters', () => {
      const longName = 'a'.repeat(101);
      expect(() => {
        new Product({
          ...validProductData,
          name: longName,
        });
      }).toThrow('Product name cannot exceed 100 characters');
    });

    it('should throw error for empty version', () => {
      expect(() => {
        new Product({
          ...validProductData,
          version: '',
        });
      }).toThrow('Product version is required');
    });

    it('should throw error for invalid version format', () => {
      expect(() => {
        new Product({
          ...validProductData,
          version: 'invalid-version',
        });
      }).toThrow('Invalid version format');
    });

    it('should throw error for invalid content type', () => {
      expect(() => {
        new Product({
          ...validProductData,
          contentType: 'invalid' as any,
        });
      }).toThrow('Content type must be application, media, or document');
    });

    it('should throw error for invalid protection level', () => {
      expect(() => {
        new Product({
          ...validProductData,
          protectionLevel: 'invalid' as any,
        });
      }).toThrow('Protection level must be basic or advanced');
    });
  });

  describe('license template validation', () => {
    it('should throw error for missing license template', () => {
      expect(() => {
        new Product({
          ...validProductData,
          licenseTemplate: null as any,
        });
      }).toThrow('License template is required');
    });

    it('should throw error for invalid max devices', () => {
      expect(() => {
        new Product({
          ...validProductData,
          licenseTemplate: { ...validLicenseTemplate, maxDevices: 0 },
        });
      }).toThrow('Max devices must be a positive integer');

      expect(() => {
        new Product({
          ...validProductData,
          licenseTemplate: { ...validLicenseTemplate, maxDevices: 1001 },
        });
      }).toThrow('Max devices cannot exceed 1000');
    });

    it('should throw error for invalid validity period', () => {
      expect(() => {
        new Product({
          ...validProductData,
          licenseTemplate: { ...validLicenseTemplate, validityPeriod: 0 },
        });
      }).toThrow('Validity period must be a positive integer');

      expect(() => {
        new Product({
          ...validProductData,
          licenseTemplate: { ...validLicenseTemplate, validityPeriod: 3651 },
        });
      }).toThrow('Validity period cannot exceed 3650 days');
    });

    it('should throw error for invalid permissions', () => {
      expect(() => {
        new Product({
          ...validProductData,
          licenseTemplate: { ...validLicenseTemplate, permissions: 'not-array' as any },
        });
      }).toThrow('Permissions must be an array');

      expect(() => {
        new Product({
          ...validProductData,
          licenseTemplate: { ...validLicenseTemplate, permissions: [] },
        });
      }).toThrow('At least one permission is required');

      expect(() => {
        new Product({
          ...validProductData,
          licenseTemplate: { ...validLicenseTemplate, permissions: ['valid', ''] },
        });
      }).toThrow('All permissions must be non-empty strings');
    });

    it('should throw error for invalid offline settings', () => {
      expect(() => {
        new Product({
          ...validProductData,
          licenseTemplate: { ...validLicenseTemplate, allowOffline: 'not-boolean' as any },
        });
      }).toThrow('Allow offline must be a boolean');

      expect(() => {
        new Product({
          ...validProductData,
          licenseTemplate: { ...validLicenseTemplate, offlineGracePeriod: -1 },
        });
      }).toThrow('Offline grace period must be a non-negative integer');

      expect(() => {
        new Product({
          ...validProductData,
          licenseTemplate: { ...validLicenseTemplate, offlineGracePeriod: 366 },
        });
      }).toThrow('Offline grace period cannot exceed 365 days');

      expect(() => {
        new Product({
          ...validProductData,
          licenseTemplate: { ...validLicenseTemplate, allowOffline: false, offlineGracePeriod: 7 },
        });
      }).toThrow('Offline grace period must be 0 when offline access is not allowed');
    });
  });

  describe('isValidVersion', () => {
    it('should return true for valid semantic versions', () => {
      expect(Product.isValidVersion('1.0.0')).toBe(true);
      expect(Product.isValidVersion('10.20.30')).toBe(true);
      expect(Product.isValidVersion('1.0.0-alpha')).toBe(true);
      expect(Product.isValidVersion('1.0.0-beta.1')).toBe(true);
      expect(Product.isValidVersion('1.0.0+build.1')).toBe(true);
      expect(Product.isValidVersion('1.0.0-alpha+build.1')).toBe(true);
    });

    it('should return false for invalid versions', () => {
      expect(Product.isValidVersion('1.0')).toBe(false);
      expect(Product.isValidVersion('1')).toBe(false);
      expect(Product.isValidVersion('v1.0.0')).toBe(false);
      expect(Product.isValidVersion('1.0.0.0')).toBe(false);
      expect(Product.isValidVersion('invalid')).toBe(false);
    });

    it('should return false for null or undefined', () => {
      expect(Product.isValidVersion(null as any)).toBe(false);
      expect(Product.isValidVersion(undefined as any)).toBe(false);
    });
  });

  describe('update methods', () => {
    let product: Product;

    beforeEach(() => {
      product = new Product(validProductData);
    });

    describe('updateName', () => {
      it('should update name successfully', () => {
        const newName = 'Updated Application';
        product.updateName(newName);
        expect(product.name).toBe(newName);
      });

      it('should trim whitespace', () => {
        product.updateName('  Trimmed Name  ');
        expect(product.name).toBe('Trimmed Name');
      });

      it('should throw error for empty name', () => {
        expect(() => product.updateName('')).toThrow('Product name is required');
      });

      it('should throw error for name exceeding 100 characters', () => {
        const longName = 'a'.repeat(101);
        expect(() => product.updateName(longName)).toThrow('Product name cannot exceed 100 characters');
      });
    });

    describe('updateVersion', () => {
      it('should update version successfully', () => {
        const newVersion = '2.0.0';
        product.updateVersion(newVersion);
        expect(product.version).toBe(newVersion);
      });

      it('should throw error for invalid version', () => {
        expect(() => product.updateVersion('invalid')).toThrow('Invalid version format');
      });
    });

    describe('updateContentType', () => {
      it('should update content type successfully', () => {
        product.updateContentType('media');
        expect(product.contentType).toBe('media');
      });

      it('should throw error for invalid content type', () => {
        expect(() => product.updateContentType('invalid' as any)).toThrow('Content type must be application, media, or document');
      });
    });

    describe('updateProtectionLevel', () => {
      it('should update protection level successfully', () => {
        product.updateProtectionLevel('advanced');
        expect(product.protectionLevel).toBe('advanced');
      });

      it('should throw error for invalid protection level', () => {
        expect(() => product.updateProtectionLevel('invalid' as any)).toThrow('Protection level must be basic or advanced');
      });
    });

    describe('updateLicenseTemplate', () => {
      it('should update license template successfully', () => {
        const newTemplate: LicenseTemplate = {
          maxDevices: 10,
          validityPeriod: 180,
          permissions: ['read', 'write', 'execute'],
          allowOffline: false,
          offlineGracePeriod: 0
        };

        product.updateLicenseTemplate(newTemplate);
        expect(product.licenseTemplate).toEqual(newTemplate);
      });

      it('should validate new template', () => {
        const invalidTemplate = { ...validLicenseTemplate, maxDevices: 0 };
        expect(() => product.updateLicenseTemplate(invalidTemplate)).toThrow('Max devices must be a positive integer');
      });
    });

    describe('updateMaxDevices', () => {
      it('should update max devices successfully', () => {
        product.updateMaxDevices(10);
        expect(product.licenseTemplate.maxDevices).toBe(10);
      });

      it('should throw error for invalid max devices', () => {
        expect(() => product.updateMaxDevices(0)).toThrow('Max devices must be a positive integer');
        expect(() => product.updateMaxDevices(1001)).toThrow('Max devices cannot exceed 1000');
      });
    });

    describe('updateValidityPeriod', () => {
      it('should update validity period successfully', () => {
        product.updateValidityPeriod(180);
        expect(product.licenseTemplate.validityPeriod).toBe(180);
      });

      it('should throw error for invalid validity period', () => {
        expect(() => product.updateValidityPeriod(0)).toThrow('Validity period must be a positive integer');
        expect(() => product.updateValidityPeriod(3651)).toThrow('Validity period cannot exceed 3650 days');
      });
    });
  });

  describe('permission management', () => {
    describe('addPermission', () => {
      it('should add permission successfully', () => {
        const product = new Product({
          ...validProductData,
          licenseTemplate: { ...validLicenseTemplate, permissions: [...validLicenseTemplate.permissions] }
        });
        product.addPermission('write');
        expect(product.licenseTemplate.permissions).toContain('write');
      });

      it('should trim whitespace from permission', () => {
        const product = new Product({
          ...validProductData,
          licenseTemplate: { ...validLicenseTemplate, permissions: [...validLicenseTemplate.permissions] }
        });
        product.addPermission('  admin  ');
        expect(product.licenseTemplate.permissions).toContain('admin');
      });

      it('should throw error for empty permission', () => {
        const product = new Product({
          ...validProductData,
          licenseTemplate: { ...validLicenseTemplate, permissions: [...validLicenseTemplate.permissions] }
        });
        expect(() => product.addPermission('')).toThrow('Permission must be a non-empty string');
      });

      it('should throw error for duplicate permission', () => {
        const product = new Product({
          ...validProductData,
          licenseTemplate: { ...validLicenseTemplate, permissions: [...validLicenseTemplate.permissions] }
        });
        expect(() => product.addPermission('read')).toThrow('Permission already exists');
      });
    });

    describe('removePermission', () => {
      it('should remove permission successfully', () => {
        const product = new Product({
          ...validProductData,
          licenseTemplate: { ...validLicenseTemplate, permissions: ['read', 'execute', 'write'] }
        });
        const removed = product.removePermission('write');
        
        expect(removed).toBe(true);
        expect(product.licenseTemplate.permissions).not.toContain('write');
      });

      it('should return false when permission not found', () => {
        const product = new Product({
          ...validProductData,
          licenseTemplate: { ...validLicenseTemplate, permissions: [...validLicenseTemplate.permissions] }
        });
        const removed = product.removePermission('nonexistent');
        expect(removed).toBe(false);
      });

      it('should throw error when trying to remove last permission', () => {
        // Create a product with only one permission
        const singlePermissionProduct = new Product({
          ...validProductData,
          licenseTemplate: {
            ...validLicenseTemplate,
            permissions: ['read']
          }
        });
        
        expect(() => singlePermissionProduct.removePermission('read')).toThrow('Cannot remove the last permission');
      });
    });

    describe('hasPermission', () => {
      it('should return true for existing permission', () => {
        const product = new Product({
          ...validProductData,
          licenseTemplate: { ...validLicenseTemplate, permissions: [...validLicenseTemplate.permissions] }
        });
        expect(product.hasPermission('read')).toBe(true);
      });

      it('should return false for non-existing permission', () => {
        const product = new Product({
          ...validProductData,
          licenseTemplate: { ...validLicenseTemplate, permissions: [...validLicenseTemplate.permissions] }
        });
        expect(product.hasPermission('write')).toBe(false);
      });
    });
  });

  describe('updateOfflineSettings', () => {
    let product: Product;

    beforeEach(() => {
      product = new Product(validProductData);
    });

    it('should update offline settings successfully', () => {
      product.updateOfflineSettings(false, 0);
      
      expect(product.licenseTemplate.allowOffline).toBe(false);
      expect(product.licenseTemplate.offlineGracePeriod).toBe(0);
    });

    it('should throw error for invalid parameters', () => {
      expect(() => product.updateOfflineSettings('invalid' as any, 0)).toThrow('Allow offline must be a boolean');
      expect(() => product.updateOfflineSettings(true, -1)).toThrow('Offline grace period must be a non-negative integer');
      expect(() => product.updateOfflineSettings(true, 366)).toThrow('Offline grace period cannot exceed 365 days');
      expect(() => product.updateOfflineSettings(false, 7)).toThrow('Offline grace period must be 0 when offline access is not allowed');
    });
  });

  describe('utility methods', () => {
    let product: Product;

    beforeEach(() => {
      product = new Product(validProductData);
    });

    describe('getFullIdentifier', () => {
      it('should return full identifier', () => {
        expect(product.getFullIdentifier()).toBe('Test Application v1.0.0');
      });
    });

    describe('isCompatibleWith', () => {
      it('should return true for same major version', () => {
        expect(product.isCompatibleWith('1.1.0')).toBe(true);
        expect(product.isCompatibleWith('1.9.9')).toBe(true);
      });

      it('should return false for different major version', () => {
        expect(product.isCompatibleWith('2.0.0')).toBe(false);
        expect(product.isCompatibleWith('0.9.0')).toBe(false);
      });

      it('should return false for invalid version', () => {
        expect(product.isCompatibleWith('invalid')).toBe(false);
      });
    });
  });

  describe('toJSON', () => {
    it('should return plain object representation', () => {
      const product = new Product({
        ...validProductData,
        id: 'test-product-id',
      });

      const json = product.toJSON();

      expect(json).toEqual({
        id: 'test-product-id',
        name: validProductData.name,
        version: validProductData.version,
        contentType: validProductData.contentType,
        protectionLevel: validProductData.protectionLevel,
        licenseTemplate: validProductData.licenseTemplate
      });
    });

    it('should return a copy of license template', () => {
      const product = new Product({
        ...validProductData,
        id: 'test-product-id',
      });

      const json = product.toJSON();

      expect(json.licenseTemplate).toEqual(validLicenseTemplate);
      expect(json.licenseTemplate).not.toBe(product.licenseTemplate); // Different reference
    });
  });
});
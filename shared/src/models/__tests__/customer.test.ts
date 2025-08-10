import { Customer } from '../customer';
import { ActivationCode } from '../../types/activation-code';

describe('Customer', () => {
  const validCustomerData = {
    email: 'test@example.com',
    name: 'John Doe',
    createdAt: new Date('2024-01-01T00:00:00Z'),
    activationCodes: []
  };

  const sampleActivationCode: ActivationCode = {
    id: 'ac_123',
    code: 'ABCD-EFGH-IJKL-MNOP',
    customerId: 'cust_123',
    productId: 'prod_456',
    status: 'active',
    createdAt: new Date('2024-01-01T00:00:00Z')
  };

  describe('constructor', () => {
    it('should create a valid customer with all required fields', () => {
      const customer = new Customer(validCustomerData);

      expect(customer.email).toBe(validCustomerData.email);
      expect(customer.name).toBe(validCustomerData.name);
      expect(customer.createdAt).toBe(validCustomerData.createdAt);
      expect(customer.activationCodes).toEqual(validCustomerData.activationCodes);
      expect(customer.id).toBeDefined();
    });

    it('should use provided ID if given', () => {
      const customId = 'custom-customer-id';
      const customer = new Customer({
        ...validCustomerData,
        id: customId,
      });

      expect(customer.id).toBe(customId);
    });

    it('should generate ID if not provided', () => {
      const customer = new Customer(validCustomerData);

      expect(customer.id).toBeDefined();
      expect(customer.id).toMatch(/^cust_\d+_[a-z0-9]+$/);
    });

    it('should create a copy of activation codes array', () => {
      const originalCodes = [sampleActivationCode];
      const customer = new Customer({
        ...validCustomerData,
        activationCodes: originalCodes,
      });

      expect(customer.activationCodes).toEqual(originalCodes);
      expect(customer.activationCodes).not.toBe(originalCodes); // Different reference
    });
  });

  describe('validation', () => {
    it('should throw error for empty email', () => {
      expect(() => {
        new Customer({
          ...validCustomerData,
          email: '',
        });
      }).toThrow('Email is required');
    });

    it('should throw error for invalid email format', () => {
      expect(() => {
        new Customer({
          ...validCustomerData,
          email: 'invalid-email',
        });
      }).toThrow('Invalid email format');
    });

    it('should throw error for empty name', () => {
      expect(() => {
        new Customer({
          ...validCustomerData,
          name: '',
        });
      }).toThrow('Name is required');
    });

    it('should throw error for name exceeding 100 characters', () => {
      const longName = 'a'.repeat(101);
      expect(() => {
        new Customer({
          ...validCustomerData,
          name: longName,
        });
      }).toThrow('Name cannot exceed 100 characters');
    });

    it('should throw error when creation date is in the future', () => {
      const futureDate = new Date();
      futureDate.setFullYear(futureDate.getFullYear() + 1);

      expect(() => {
        new Customer({
          ...validCustomerData,
          createdAt: futureDate,
        });
      }).toThrow('Creation date cannot be in the future');
    });

    it('should throw error when activation codes is not an array', () => {
      expect(() => {
        new Customer({
          ...validCustomerData,
          activationCodes: 'not-an-array' as any,
        });
      }).toThrow('Activation codes must be an array');
    });
  });

  describe('isValidEmail', () => {
    it('should return true for valid email addresses', () => {
      expect(Customer.isValidEmail('test@example.com')).toBe(true);
      expect(Customer.isValidEmail('user.name@domain.co.uk')).toBe(true);
      expect(Customer.isValidEmail('user+tag@example.org')).toBe(true);
    });

    it('should return false for invalid email addresses', () => {
      expect(Customer.isValidEmail('invalid')).toBe(false);
      expect(Customer.isValidEmail('invalid@')).toBe(false);
      expect(Customer.isValidEmail('@domain.com')).toBe(false);
      expect(Customer.isValidEmail('user@')).toBe(false);
      expect(Customer.isValidEmail('user@domain')).toBe(false);
    });

    it('should return false for null or undefined', () => {
      expect(Customer.isValidEmail(null as any)).toBe(false);
      expect(Customer.isValidEmail(undefined as any)).toBe(false);
    });

    it('should return false for non-string input', () => {
      expect(Customer.isValidEmail(123 as any)).toBe(false);
    });
  });

  describe('updateEmail', () => {
    it('should update email with valid address', () => {
      const customer = new Customer(validCustomerData);
      const newEmail = 'newemail@example.com';

      customer.updateEmail(newEmail);

      expect(customer.email).toBe(newEmail);
    });

    it('should trim whitespace from email', () => {
      const customer = new Customer(validCustomerData);
      const emailWithSpaces = '  test@example.com  ';

      customer.updateEmail(emailWithSpaces);

      expect(customer.email).toBe('test@example.com');
    });

    it('should throw error for invalid email', () => {
      const customer = new Customer(validCustomerData);

      expect(() => customer.updateEmail('invalid-email')).toThrow('Invalid email format');
    });
  });

  describe('updateName', () => {
    it('should update name with valid value', () => {
      const customer = new Customer(validCustomerData);
      const newName = 'Jane Smith';

      customer.updateName(newName);

      expect(customer.name).toBe(newName);
    });

    it('should trim whitespace from name', () => {
      const customer = new Customer(validCustomerData);
      const nameWithSpaces = '  John Doe  ';

      customer.updateName(nameWithSpaces);

      expect(customer.name).toBe('John Doe');
    });

    it('should throw error for empty name', () => {
      const customer = new Customer(validCustomerData);

      expect(() => customer.updateName('')).toThrow('Name is required');
    });

    it('should throw error for name exceeding 100 characters', () => {
      const customer = new Customer(validCustomerData);
      const longName = 'a'.repeat(101);

      expect(() => customer.updateName(longName)).toThrow('Name cannot exceed 100 characters');
    });
  });

  describe('activation code management', () => {
    let customer: Customer;

    beforeEach(() => {
      customer = new Customer({
        ...validCustomerData,
        id: 'cust_123',
      });
    });

    describe('addActivationCode', () => {
      it('should add activation code successfully', () => {
        const activationCode = { ...sampleActivationCode, customerId: customer.id };

        customer.addActivationCode(activationCode);

        expect(customer.activationCodes).toHaveLength(1);
        expect(customer.activationCodes[0]).toBe(activationCode);
      });

      it('should throw error for null activation code', () => {
        expect(() => customer.addActivationCode(null as any)).toThrow('Activation code is required');
      });

      it('should throw error for duplicate activation code', () => {
        const activationCode = { ...sampleActivationCode, customerId: customer.id };
        customer.addActivationCode(activationCode);

        expect(() => customer.addActivationCode(activationCode)).toThrow('Activation code already exists for this customer');
      });

      it('should throw error when activation code belongs to different customer', () => {
        const activationCode = { ...sampleActivationCode, customerId: 'different_customer' };

        expect(() => customer.addActivationCode(activationCode)).toThrow('Activation code does not belong to this customer');
      });
    });

    describe('removeActivationCode', () => {
      it('should remove activation code successfully', () => {
        const activationCode = { ...sampleActivationCode, customerId: customer.id };
        customer.addActivationCode(activationCode);

        const removed = customer.removeActivationCode(activationCode.id);

        expect(removed).toBe(true);
        expect(customer.activationCodes).toHaveLength(0);
      });

      it('should return false when activation code not found', () => {
        const removed = customer.removeActivationCode('non-existent-id');

        expect(removed).toBe(false);
        expect(customer.activationCodes).toHaveLength(0);
      });
    });

    describe('getActivationCode', () => {
      it('should return activation code when found', () => {
        const activationCode = { ...sampleActivationCode, customerId: customer.id };
        customer.addActivationCode(activationCode);

        const found = customer.getActivationCode(activationCode.id);

        expect(found).toBe(activationCode);
      });

      it('should return undefined when not found', () => {
        const found = customer.getActivationCode('non-existent-id');

        expect(found).toBeUndefined();
      });
    });

    describe('filtering methods', () => {
      beforeEach(() => {
        const codes = [
          { ...sampleActivationCode, id: 'ac_1', customerId: customer.id, status: 'active' as const },
          { ...sampleActivationCode, id: 'ac_2', customerId: customer.id, status: 'used' as const },
          { ...sampleActivationCode, id: 'ac_3', customerId: customer.id, status: 'revoked' as const },
          { ...sampleActivationCode, id: 'ac_4', customerId: customer.id, status: 'active' as const, productId: 'prod_789' },
        ];
        codes.forEach(code => customer.addActivationCode(code));
      });

      it('should return active activation codes', () => {
        const activeCodes = customer.getActiveActivationCodes();

        expect(activeCodes).toHaveLength(2);
        expect(activeCodes.every(code => code.status === 'active')).toBe(true);
      });

      it('should return used activation codes', () => {
        const usedCodes = customer.getUsedActivationCodes();

        expect(usedCodes).toHaveLength(1);
        expect(usedCodes[0].status).toBe('used');
      });

      it('should return revoked activation codes', () => {
        const revokedCodes = customer.getRevokedActivationCodes();

        expect(revokedCodes).toHaveLength(1);
        expect(revokedCodes[0].status).toBe('revoked');
      });

      it('should return activation codes for specific product', () => {
        const productCodes = customer.getActivationCodesForProduct('prod_789');

        expect(productCodes).toHaveLength(1);
        expect(productCodes[0].productId).toBe('prod_789');
      });

      it('should return activation code statistics', () => {
        const stats = customer.getActivationCodeStats();

        expect(stats).toEqual({
          active: 2,
          used: 1,
          revoked: 1,
          total: 4
        });
      });
    });
  });

  describe('toJSON', () => {
    it('should return plain object representation', () => {
      const customer = new Customer({
        ...validCustomerData,
        id: 'test-customer-id',
      });

      const json = customer.toJSON();

      expect(json).toEqual({
        id: 'test-customer-id',
        email: validCustomerData.email,
        name: validCustomerData.name,
        createdAt: validCustomerData.createdAt,
        activationCodes: validCustomerData.activationCodes
      });
    });

    it('should return a copy of activation codes array', () => {
      const activationCode = { ...sampleActivationCode, customerId: 'test-customer-id' };
      const customer = new Customer({
        ...validCustomerData,
        id: 'test-customer-id',
        activationCodes: [activationCode]
      });

      const json = customer.toJSON();

      expect(json.activationCodes).toEqual([activationCode]);
      expect(json.activationCodes).not.toBe(customer.activationCodes); // Different reference
    });
  });
});
import request from 'supertest';
import { app } from 'content-licensing-server/dist/app';
import { LicenseClient } from 'content-licensing-client/dist/lib/license-client';

export interface TestCustomer {
  id: string;
  email: string;
  name: string;
}

export interface TestProduct {
  id: string;
  name: string;
  version: string;
  contentType: 'application' | 'media' | 'document';
  protectionLevel: 'basic' | 'advanced';
}

export interface TestActivationCode {
  id: string;
  code: string;
  customerId: string;
  productId: string;
  status: 'active' | 'used' | 'revoked';
}

export class TestDataFactory {
  private static customerCounter = 0;
  private static productCounter = 0;

  static async createCustomer(overrides: Partial<TestCustomer> = {}): Promise<TestCustomer> {
    this.customerCounter++;
    const defaultData = {
      email: `test-customer-${this.customerCounter}@example.com`,
      name: `Test Customer ${this.customerCounter}`
    };

    const customerData = { ...defaultData, ...overrides };
    
    const response = await request(app)
      .post('/api/customers')
      .send(customerData)
      .expect(201);

    return response.body;
  }

  static async createProduct(overrides: Partial<TestProduct> = {}): Promise<TestProduct> {
    this.productCounter++;
    const defaultData = {
      name: `Test Product ${this.productCounter}`,
      version: '1.0.0',
      contentType: 'application' as const,
      protectionLevel: 'basic' as const
    };

    const productData = { ...defaultData, ...overrides };
    
    const response = await request(app)
      .post('/api/products')
      .send(productData)
      .expect(201);

    return response.body;
  }

  static async createActivationCode(
    customerId: string, 
    productId: string, 
    overrides: any = {}
  ): Promise<TestActivationCode> {
    const codeData = {
      customerId,
      productId,
      ...overrides
    };

    const response = await request(app)
      .post('/api/activation-codes')
      .send(codeData)
      .expect(201);

    return response.body;
  }

  static async createCompleteTestScenario(contentType: 'application' | 'media' | 'document' = 'application') {
    const customer = await this.createCustomer();
    const product = await this.createProduct({ contentType });
    const activationCode = await this.createActivationCode(customer.id, product.id);

    return {
      customer,
      product,
      activationCode
    };
  }
}

export class TestLicenseClient {
  private client: LicenseClient;
  private serverPort: number;

  constructor(serverPort: number) {
    this.serverPort = serverPort;
    this.client = new LicenseClient({
      serverUrl: `http://localhost:${serverPort}`,
      timeout: 5000,
      retryAttempts: 3
    });
  }

  async activateLicense(activationCode: string): Promise<boolean> {
    return await this.client.validateLicense(activationCode);
  }

  checkLocalLicense(): boolean {
    return this.client.checkLocalLicense();
  }

  getLicenseCache(): any {
    return this.client.getLicenseCache();
  }

  createOfflineClient(): LicenseClient {
    return new LicenseClient({
      serverUrl: 'http://localhost:99999', // Invalid port for offline testing
      timeout: 1000,
      retryAttempts: 1
    });
  }
}

export class TestAuthHelper {
  private serverPort: number;
  private adminToken?: string;

  constructor(serverPort: number) {
    this.serverPort = serverPort;
  }

  async createAdminUser(): Promise<string> {
    if (this.adminToken) {
      return this.adminToken;
    }

    // Create admin user
    await request(app)
      .post('/api/auth/register')
      .send({
        email: 'test-admin@example.com',
        password: 'admin123',
        role: 'admin'
      })
      .expect(201);

    // Login and get token
    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test-admin@example.com',
        password: 'admin123'
      })
      .expect(200);

    this.adminToken = loginResponse.body.token;
    return this.adminToken;
  }

  getAuthHeaders(): { Authorization: string } {
    if (!this.adminToken) {
      throw new Error('Admin token not available. Call createAdminUser() first.');
    }
    return { Authorization: `Bearer ${this.adminToken}` };
  }
}

export class TestValidationHelper {
  static async validateActivationWorkflow(
    activationCode: string,
    expectedContentType: string,
    licenseClient: TestLicenseClient
  ): Promise<void> {
    // Test activation
    const activationResult = await licenseClient.activateLicense(activationCode);
    expect(activationResult).toBe(true);

    // Verify license on server
    const licenseResponse = await request(app)
      .get('/api/licenses/validate')
      .query({ activationCode })
      .expect(200);

    expect(licenseResponse.body.status).toBe('active');

    // Verify local cache
    const cachedValidation = licenseClient.checkLocalLicense();
    expect(cachedValidation).toBe(true);

    // Verify content-specific permissions
    const expectedPermissions = this.getExpectedPermissions(expectedContentType);
    expectedPermissions.forEach(permission => {
      expect(licenseResponse.body.permissions).toContain(permission);
    });
  }

  static getExpectedPermissions(contentType: string): string[] {
    switch (contentType) {
      case 'application':
        return ['application_launch', 'content_decrypt'];
      case 'media':
        return ['media_playback', 'streaming_access'];
      case 'document':
        return ['document_view', 'document_decrypt'];
      default:
        return [];
    }
  }

  static async validateErrorScenario(
    activationCode: string,
    expectedStatusCode: number,
    expectedErrorMessage?: string
  ): Promise<void> {
    const response = await request(app)
      .get('/api/licenses/validate')
      .query({ activationCode })
      .expect(expectedStatusCode);

    if (expectedErrorMessage) {
      expect(response.body.error).toContain(expectedErrorMessage);
    }
  }
}

export class TestPerformanceHelper {
  static async measureExecutionTime<T>(
    operation: () => Promise<T>,
    maxExpectedTime: number
  ): Promise<{ result: T; executionTime: number }> {
    const startTime = Date.now();
    const result = await operation();
    const executionTime = Date.now() - startTime;

    expect(executionTime).toBeLessThan(maxExpectedTime);

    return { result, executionTime };
  }

  static async testConcurrentOperations<T>(
    operations: (() => Promise<T>)[],
    maxExpectedTime: number
  ): Promise<T[]> {
    const startTime = Date.now();
    const results = await Promise.all(operations);
    const executionTime = Date.now() - startTime;

    expect(executionTime).toBeLessThan(maxExpectedTime);

    return results;
  }
}

export class TestCleanupHelper {
  static async cleanupDatabase(): Promise<void> {
    const { DatabaseService } = await import('content-licensing-server/dist/services/database.service');
    const db = DatabaseService.getInstance();
    
    // Clean in correct order due to foreign key constraints
    await db.query('DELETE FROM licenses');
    await db.query('DELETE FROM activation_codes');
    await db.query('DELETE FROM customers');
    await db.query('DELETE FROM products');
    await db.query('DELETE FROM users WHERE email LIKE \'test-%\' OR email LIKE \'%@example.com\'');
  }
}
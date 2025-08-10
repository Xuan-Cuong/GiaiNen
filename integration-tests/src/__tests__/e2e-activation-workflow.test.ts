import request from 'supertest';
import { createApp } from 'content-licensing-server/dist/app';
import { LicenseClient } from 'content-licensing-client/dist/lib/license-client';
import { ActivationCode } from 'content-licensing-shared/dist/models/activation-code';
import { License } from 'content-licensing-shared/dist/models/license';
import { Customer } from 'content-licensing-shared/dist/models/customer';
import { Product } from 'content-licensing-shared/dist/models/product';
import { databaseService } from 'content-licensing-server/dist/services/database.service';

describe('End-to-End Activation Workflow', () => {
  let server: any;
  let app: any;
  let testCustomer: Customer;
  let testProduct: Product;
  let activationCode: string;
  let licenseClient: LicenseClient;

  beforeAll(async () => {
    // Create app and start test server
    app = createApp();
    server = app.listen(0); // Use random port
    const port = server.address().port;
    
    // Initialize license client with test server
    licenseClient = new LicenseClient({
      config: {
        licenseServerUrl: `http://localhost:${port}`,
        apiTimeout: 5000,
        cacheDuration: 3600000,
        offlineModeEnabled: true,
        offlineGracePeriod: 604800000,
        validationInterval: 300000,
        localStorageEncryption: true
      }
    });
  });

  afterAll(async () => {
    if (server) {
      server.close();
    }
  });

  beforeEach(async () => {
    // Clean database before each test
    await databaseService.query('DELETE FROM licenses');
    await databaseService.query('DELETE FROM activation_codes');
    await databaseService.query('DELETE FROM customers');
    await databaseService.query('DELETE FROM products');
  });

  describe('Complete Activation Process', () => {
    it('should complete full activation workflow for application content', async () => {
      // Step 1: Create test customer
      const customerResponse = await request(app)
        .post('/api/customers')
        .send({
          email: 'test@example.com',
          name: 'Test Customer'
        })
        .expect(201);

      testCustomer = customerResponse.body;
      expect(testCustomer.id).toBeDefined();
      expect(testCustomer.email).toBe('test@example.com');

      // Step 2: Create test product
      const productResponse = await request(app)
        .post('/api/products')
        .send({
          name: 'Test Application',
          version: '1.0.0',
          contentType: 'application',
          protectionLevel: 'advanced'
        })
        .expect(201);

      testProduct = productResponse.body;
      expect(testProduct.id).toBeDefined();
      expect(testProduct.contentType).toBe('application');

      // Step 3: Create activation code
      const activationCodeResponse = await request(app)
        .post('/api/activation-codes')
        .send({
          customerId: testCustomer.id,
          productId: testProduct.id,
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
        })
        .expect(201);

      const createdCode = activationCodeResponse.body;
      activationCode = createdCode.code;
      expect(activationCode).toBeDefined();
      expect(createdCode.status).toBe('active');

      // Step 4: Simulate client-side activation
      const activationResult = await licenseClient.validateLicense(activationCode);
      expect(activationResult).toBe(true);

      // Step 5: Verify license was created
      const licenseResponse = await request(app)
        .get(`/api/licenses/validate`)
        .query({ activationCode })
        .expect(200);

      const license = licenseResponse.body;
      expect(license.status).toBe('active');
      expect(license.activationCodeId).toBe(createdCode.id);

      // Step 6: Verify activation code is now used
      const codeCheckResponse = await request(app)
        .get(`/api/activation-codes/${createdCode.id}`)
        .expect(200);

      expect(codeCheckResponse.body.status).toBe('used');
      expect(codeCheckResponse.body.usedAt).toBeDefined();

      // Step 7: Verify local license caching works
      const cachedValidation = licenseClient.checkLocalLicense();
      expect(cachedValidation).toBe(true);
    });

    it('should complete full activation workflow for media content', async () => {
      // Create customer and media product
      const customerResponse = await request(app)
        .post('/api/customers')
        .send({
          email: 'media@example.com',
          name: 'Media Customer'
        })
        .expect(201);

      const productResponse = await request(app)
        .post('/api/products')
        .send({
          name: 'Test Video Content',
          version: '1.0.0',
          contentType: 'media',
          protectionLevel: 'basic'
        })
        .expect(201);

      // Create activation code for media
      const activationCodeResponse = await request(app)
        .post('/api/activation-codes')
        .send({
          customerId: customerResponse.body.id,
          productId: productResponse.body.id
        })
        .expect(201);

      const mediaActivationCode = activationCodeResponse.body.code;

      // Test media-specific activation
      const mediaClient = new LicenseClient({
        config: {
          licenseServerUrl: `http://localhost:${server.address().port}`,
          apiTimeout: 5000,
          cacheDuration: 3600000,
          offlineModeEnabled: true,
          offlineGracePeriod: 604800000,
          validationInterval: 300000,
          localStorageEncryption: true
        },
        contentId: 'media-content'
      });

      const mediaActivationResult = await mediaClient.validateLicense(mediaActivationCode);
      expect(mediaActivationResult).toBe(true);

      // Verify media license permissions
      const licenseResponse = await request(app)
        .get(`/api/licenses/validate`)
        .query({ activationCode: mediaActivationCode })
        .expect(200);

      expect(licenseResponse.body.permissions).toContain('media_playback');
    });

    it('should complete full activation workflow for document content', async () => {
      // Create customer and document product
      const customerResponse = await request(app)
        .post('/api/customers')
        .send({
          email: 'doc@example.com',
          name: 'Document Customer'
        })
        .expect(201);

      const productResponse = await request(app)
        .post('/api/products')
        .send({
          name: 'Test Document',
          version: '1.0.0',
          contentType: 'document',
          protectionLevel: 'advanced'
        })
        .expect(201);

      // Create activation code for document
      const activationCodeResponse = await request(app)
        .post('/api/activation-codes')
        .send({
          customerId: customerResponse.body.id,
          productId: productResponse.body.id
        })
        .expect(201);

      const docActivationCode = activationCodeResponse.body.code;

      // Test document-specific activation
      const docClient = new LicenseClient({
        config: {
          licenseServerUrl: `http://localhost:${server.address().port}`,
          apiTimeout: 5000,
          cacheDuration: 3600000,
          offlineModeEnabled: true,
          offlineGracePeriod: 604800000,
          validationInterval: 300000,
          localStorageEncryption: true
        },
        contentId: 'document-content'
      });

      const docActivationResult = await docClient.validateLicense(docActivationCode);
      expect(docActivationResult).toBe(true);

      // Verify document license permissions
      const licenseResponse = await request(app)
        .get(`/api/licenses/validate`)
        .query({ activationCode: docActivationCode })
        .expect(200);

      expect(licenseResponse.body.permissions).toContain('document_view');
      expect(licenseResponse.body.permissions).toContain('document_decrypt');
    });
  });

  describe('Error Scenarios', () => {
    it('should handle invalid activation code gracefully', async () => {
      const invalidCode = 'INVALID-CODE-12345';
      
      const activationResult = await licenseClient.validateLicense(invalidCode);
      expect(activationResult).toBe(false);

      // Verify server returns appropriate error
      await request(app)
        .get('/api/licenses/validate')
        .query({ activationCode: invalidCode })
        .expect(404);
    });

    it('should prevent duplicate activation of same code', async () => {
      // Create test data
      const customerResponse = await request(app)
        .post('/api/customers')
        .send({
          email: 'duplicate@example.com',
          name: 'Duplicate Test'
        })
        .expect(201);

      const productResponse = await request(app)
        .post('/api/products')
        .send({
          name: 'Duplicate Test Product',
          version: '1.0.0',
          contentType: 'application'
        })
        .expect(201);

      const activationCodeResponse = await request(app)
        .post('/api/activation-codes')
        .send({
          customerId: customerResponse.body.id,
          productId: productResponse.body.id
        })
        .expect(201);

      const testCode = activationCodeResponse.body.code;

      // First activation should succeed
      const firstActivation = await licenseClient.validateLicense(testCode);
      expect(firstActivation).toBe(true);

      // Second activation should fail
      const secondActivation = await licenseClient.validateLicense(testCode);
      expect(secondActivation).toBe(false);

      // Verify server rejects duplicate activation
      await request(app)
        .post('/api/licenses/activate')
        .send({ activationCode: testCode })
        .expect(409); // Conflict
    });

    it('should handle expired activation codes', async () => {
      // Create expired activation code
      const customerResponse = await request(app)
        .post('/api/customers')
        .send({
          email: 'expired@example.com',
          name: 'Expired Test'
        })
        .expect(201);

      const productResponse = await request(app)
        .post('/api/products')
        .send({
          name: 'Expired Test Product',
          version: '1.0.0',
          contentType: 'application'
        })
        .expect(201);

      const expiredDate = new Date(Date.now() - 24 * 60 * 60 * 1000); // Yesterday
      const activationCodeResponse = await request(app)
        .post('/api/activation-codes')
        .send({
          customerId: customerResponse.body.id,
          productId: productResponse.body.id,
          expiresAt: expiredDate
        })
        .expect(201);

      const expiredCode = activationCodeResponse.body.code;

      // Activation should fail
      const activationResult = await licenseClient.validateLicense(expiredCode);
      expect(activationResult).toBe(false);

      // Verify server returns appropriate error
      await request(app)
        .get('/api/licenses/validate')
        .query({ activationCode: expiredCode })
        .expect(410); // Gone
    });
  });

  describe('Integration Between Components', () => {
    it('should integrate license client with content protection wrapper', async () => {
      // This test verifies the integration between license validation and content access
      const customerResponse = await request(app)
        .post('/api/customers')
        .send({
          email: 'integration@example.com',
          name: 'Integration Test'
        })
        .expect(201);

      const productResponse = await request(app)
        .post('/api/products')
        .send({
          name: 'Protected Content',
          version: '1.0.0',
          contentType: 'application',
          protectionLevel: 'advanced'
        })
        .expect(201);

      const activationCodeResponse = await request(app)
        .post('/api/activation-codes')
        .send({
          customerId: customerResponse.body.id,
          productId: productResponse.body.id
        })
        .expect(201);

      const integrationCode = activationCodeResponse.body.code;

      // Simulate content protection wrapper checking license
      const isLicenseValid = await licenseClient.validateLicense(integrationCode);
      expect(isLicenseValid).toBe(true);

      // Verify license details for content protection
      const licenseResponse = await request(app)
        .get('/api/licenses/validate')
        .query({ activationCode: integrationCode })
        .expect(200);

      const license = licenseResponse.body;
      expect(license.permissions).toContain('application_launch');
      expect(license.permissions).toContain('content_decrypt');
      expect(license.deviceFingerprint).toBeDefined();
    });

    it('should handle offline license validation', async () => {
      // First, activate online
      const customerResponse = await request(app)
        .post('/api/customers')
        .send({
          email: 'offline@example.com',
          name: 'Offline Test'
        })
        .expect(201);

      const productResponse = await request(app)
        .post('/api/products')
        .send({
          name: 'Offline Content',
          version: '1.0.0',
          contentType: 'application'
        })
        .expect(201);

      const activationCodeResponse = await request(app)
        .post('/api/activation-codes')
        .send({
          customerId: customerResponse.body.id,
          productId: productResponse.body.id
        })
        .expect(201);

      const offlineCode = activationCodeResponse.body.code;

      // Activate online first
      const onlineActivation = await licenseClient.validateLicense(offlineCode);
      expect(onlineActivation).toBe(true);

      // Now test offline validation (simulate network unavailable)
      const offlineClient = new LicenseClient({
        config: {
          licenseServerUrl: 'http://localhost:99999', // Invalid port to simulate offline
          apiTimeout: 1000,
          cacheDuration: 3600000,
          offlineModeEnabled: true,
          offlineGracePeriod: 604800000,
          validationInterval: 300000,
          localStorageEncryption: true
        }
      });

      // Should use cached license
      const offlineValidation = offlineClient.checkLocalLicense();
      expect(offlineValidation).toBe(true);
    });
  });
});
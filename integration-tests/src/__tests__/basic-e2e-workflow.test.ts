import request from 'supertest';
import { createApp } from 'content-licensing-server/dist/app';
import { databaseService } from 'content-licensing-server/dist/services/database.service';

describe('Basic End-to-End Activation Workflow', () => {
  let server: any;
  let app: any;

  beforeAll(async () => {
    // Create app and start test server
    app = createApp();
    server = app.listen(0); // Use random port
  });

  afterAll(async () => {
    if (server) {
      server.close();
    }
  });

  beforeEach(async () => {
    // Clean database before each test
    try {
      await databaseService.query('DELETE FROM licenses');
      await databaseService.query('DELETE FROM activation_codes');
      await databaseService.query('DELETE FROM customers');
      await databaseService.query('DELETE FROM products');
    } catch (error) {
      console.log('Database cleanup error (expected in test environment):', error);
    }
  });

  describe('Server Health and Basic API', () => {
    it('should respond to health check', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body.status).toBeDefined();
      expect(response.body.timestamp).toBeDefined();
    });

    it('should respond to root endpoint', async () => {
      const response = await request(app)
        .get('/')
        .expect(200);

      expect(response.body.name).toBe('Content Licensing Server');
      expect(response.body.version).toBeDefined();
    });

    it('should handle 404 for unknown routes', async () => {
      await request(app)
        .get('/unknown-route')
        .expect(404);
    });
  });

  describe('Customer Management API', () => {
    it('should create a customer', async () => {
      const customerData = {
        email: 'test@example.com',
        name: 'Test Customer'
      };

      const response = await request(app)
        .post('/api/customers')
        .send(customerData)
        .expect(201);

      expect(response.body.id).toBeDefined();
      expect(response.body.email).toBe(customerData.email);
      expect(response.body.name).toBe(customerData.name);
    });

    it('should retrieve customers list', async () => {
      // Create a test customer first
      await request(app)
        .post('/api/customers')
        .send({
          email: 'list-test@example.com',
          name: 'List Test Customer'
        })
        .expect(201);

      const response = await request(app)
        .get('/api/customers')
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
    });
  });

  describe('Product Management API', () => {
    it('should create a product', async () => {
      const productData = {
        name: 'Test Product',
        version: '1.0.0',
        contentType: 'application',
        protectionLevel: 'basic'
      };

      const response = await request(app)
        .post('/api/products')
        .send(productData)
        .expect(201);

      expect(response.body.id).toBeDefined();
      expect(response.body.name).toBe(productData.name);
      expect(response.body.contentType).toBe(productData.contentType);
    });

    it('should retrieve products list', async () => {
      // Create a test product first
      await request(app)
        .post('/api/products')
        .send({
          name: 'List Test Product',
          version: '1.0.0',
          contentType: 'media'
        })
        .expect(201);

      const response = await request(app)
        .get('/api/products')
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
    });
  });

  describe('Activation Code Management API', () => {
    let testCustomerId: string;
    let testProductId: string;

    beforeEach(async () => {
      // Create test customer
      const customerResponse = await request(app)
        .post('/api/customers')
        .send({
          email: 'activation-test@example.com',
          name: 'Activation Test Customer'
        })
        .expect(201);
      testCustomerId = customerResponse.body.id;

      // Create test product
      const productResponse = await request(app)
        .post('/api/products')
        .send({
          name: 'Activation Test Product',
          version: '1.0.0',
          contentType: 'application'
        })
        .expect(201);
      testProductId = productResponse.body.id;
    });

    it('should create an activation code', async () => {
      const codeData = {
        customerId: testCustomerId,
        productId: testProductId
      };

      const response = await request(app)
        .post('/api/activation-codes')
        .send(codeData)
        .expect(201);

      expect(response.body.id).toBeDefined();
      expect(response.body.code).toBeDefined();
      expect(response.body.customerId).toBe(testCustomerId);
      expect(response.body.productId).toBe(testProductId);
      expect(response.body.status).toBe('active');
    });

    it('should retrieve activation codes list', async () => {
      // Create a test activation code first
      await request(app)
        .post('/api/activation-codes')
        .send({
          customerId: testCustomerId,
          productId: testProductId
        })
        .expect(201);

      const response = await request(app)
        .get('/api/activation-codes')
        .expect(200);

      expect(response.body.codes).toBeDefined();
      expect(Array.isArray(response.body.codes)).toBe(true);
      expect(response.body.total).toBeGreaterThan(0);
    });

    it('should filter activation codes by customer', async () => {
      // Create activation code
      await request(app)
        .post('/api/activation-codes')
        .send({
          customerId: testCustomerId,
          productId: testProductId
        })
        .expect(201);

      const response = await request(app)
        .get('/api/activation-codes')
        .query({ customerId: testCustomerId })
        .expect(200);

      expect(response.body.codes).toBeDefined();
      expect(response.body.codes.length).toBeGreaterThan(0);
      expect(response.body.codes[0].customerId).toBe(testCustomerId);
    });
  });

  describe('License Management API', () => {
    let testActivationCode: string;
    let testCustomerId: string;
    let testProductId: string;

    beforeEach(async () => {
      // Create test customer
      const customerResponse = await request(app)
        .post('/api/customers')
        .send({
          email: 'license-test@example.com',
          name: 'License Test Customer'
        })
        .expect(201);
      testCustomerId = customerResponse.body.id;

      // Create test product
      const productResponse = await request(app)
        .post('/api/products')
        .send({
          name: 'License Test Product',
          version: '1.0.0',
          contentType: 'application'
        })
        .expect(201);
      testProductId = productResponse.body.id;

      // Create test activation code
      const codeResponse = await request(app)
        .post('/api/activation-codes')
        .send({
          customerId: testCustomerId,
          productId: testProductId
        })
        .expect(201);
      testActivationCode = codeResponse.body.code;
    });

    it('should activate a license', async () => {
      const activationData = {
        activationCode: testActivationCode,
        deviceFingerprint: 'test-device-123'
      };

      const response = await request(app)
        .post('/api/licenses/activate')
        .send(activationData)
        .expect(201);

      expect(response.body.id).toBeDefined();
      expect(response.body.status).toBe('active');
      expect(response.body.deviceFingerprint).toBe('test-device-123');
    });

    it('should validate an active license', async () => {
      // First activate the license
      await request(app)
        .post('/api/licenses/activate')
        .send({
          activationCode: testActivationCode,
          deviceFingerprint: 'test-device-456'
        })
        .expect(201);

      // Then validate it
      const response = await request(app)
        .get('/api/licenses/validate')
        .query({ activationCode: testActivationCode })
        .expect(200);

      expect(response.body.status).toBe('active');
      expect(response.body.deviceFingerprint).toBe('test-device-456');
    });

    it('should reject validation of non-existent license', async () => {
      await request(app)
        .get('/api/licenses/validate')
        .query({ activationCode: 'INVALID-CODE-123' })
        .expect(404);
    });

    it('should prevent duplicate activation', async () => {
      // First activation should succeed
      await request(app)
        .post('/api/licenses/activate')
        .send({
          activationCode: testActivationCode,
          deviceFingerprint: 'test-device-789'
        })
        .expect(201);

      // Second activation should fail
      await request(app)
        .post('/api/licenses/activate')
        .send({
          activationCode: testActivationCode,
          deviceFingerprint: 'different-device-123'
        })
        .expect(409); // Conflict
    });
  });

  describe('Complete Activation Workflow', () => {
    it('should complete full customer-to-license workflow', async () => {
      // Step 1: Create customer
      const customerResponse = await request(app)
        .post('/api/customers')
        .send({
          email: 'workflow@example.com',
          name: 'Workflow Customer'
        })
        .expect(201);

      const customerId = customerResponse.body.id;
      expect(customerId).toBeDefined();

      // Step 2: Create product
      const productResponse = await request(app)
        .post('/api/products')
        .send({
          name: 'Workflow Product',
          version: '1.0.0',
          contentType: 'application',
          protectionLevel: 'advanced'
        })
        .expect(201);

      const productId = productResponse.body.id;
      expect(productId).toBeDefined();

      // Step 3: Create activation code
      const codeResponse = await request(app)
        .post('/api/activation-codes')
        .send({
          customerId,
          productId
        })
        .expect(201);

      const activationCode = codeResponse.body.code;
      expect(activationCode).toBeDefined();
      expect(codeResponse.body.status).toBe('active');

      // Step 4: Activate license
      const licenseResponse = await request(app)
        .post('/api/licenses/activate')
        .send({
          activationCode,
          deviceFingerprint: 'workflow-device-123'
        })
        .expect(201);

      expect(licenseResponse.body.status).toBe('active');
      expect(licenseResponse.body.deviceFingerprint).toBe('workflow-device-123');

      // Step 5: Validate license
      const validationResponse = await request(app)
        .get('/api/licenses/validate')
        .query({ activationCode })
        .expect(200);

      expect(validationResponse.body.status).toBe('active');

      // Step 6: Verify activation code is now used
      const codeCheckResponse = await request(app)
        .get(`/api/activation-codes/${codeResponse.body.id}`)
        .expect(200);

      expect(codeCheckResponse.body.status).toBe('used');
      expect(codeCheckResponse.body.usedAt).toBeDefined();
    });

    it('should handle multiple content types in workflow', async () => {
      const customer = await request(app)
        .post('/api/customers')
        .send({
          email: 'multi-content@example.com',
          name: 'Multi Content Customer'
        })
        .expect(201);

      const customerId = customer.body.id;

      // Create products for different content types
      const contentTypes = ['application', 'media', 'document'];
      const products = [];

      for (const contentType of contentTypes) {
        const productResponse = await request(app)
          .post('/api/products')
          .send({
            name: `${contentType} Product`,
            version: '1.0.0',
            contentType,
            protectionLevel: 'basic'
          })
          .expect(201);
        products.push(productResponse.body);
      }

      // Create activation codes for each product
      const activationCodes = [];
      for (const product of products) {
        const codeResponse = await request(app)
          .post('/api/activation-codes')
          .send({
            customerId,
            productId: product.id
          })
          .expect(201);
        activationCodes.push(codeResponse.body);
      }

      // Activate all licenses
      for (let i = 0; i < activationCodes.length; i++) {
        const code = activationCodes[i];
        const contentType = contentTypes[i];
        
        const licenseResponse = await request(app)
          .post('/api/licenses/activate')
          .send({
            activationCode: code.code,
            deviceFingerprint: `${contentType}-device-123`
          })
          .expect(201);

        expect(licenseResponse.body.status).toBe('active');

        // Validate each license
        const validationResponse = await request(app)
          .get('/api/licenses/validate')
          .query({ activationCode: code.code })
          .expect(200);

        expect(validationResponse.body.status).toBe('active');
      }
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid customer data', async () => {
      await request(app)
        .post('/api/customers')
        .send({
          email: 'invalid-email',
          name: ''
        })
        .expect(400);
    });

    it('should handle invalid product data', async () => {
      await request(app)
        .post('/api/products')
        .send({
          name: '',
          version: 'invalid-version',
          contentType: 'invalid-type'
        })
        .expect(400);
    });

    it('should handle activation code creation with invalid references', async () => {
      await request(app)
        .post('/api/activation-codes')
        .send({
          customerId: 'invalid-customer-id',
          productId: 'invalid-product-id'
        })
        .expect(400);
    });

    it('should handle license activation with invalid activation code', async () => {
      await request(app)
        .post('/api/licenses/activate')
        .send({
          activationCode: 'INVALID-CODE-123',
          deviceFingerprint: 'test-device'
        })
        .expect(404);
    });
  });
});
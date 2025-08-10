import request from 'supertest';
import { app } from 'content-licensing-server/dist/app';
import { LicenseClient } from 'content-licensing-client/dist/lib/license-client';
import { AuthService } from 'content-licensing-client/dist/dashboard/auth/auth.service';
import { AnalyticsService } from 'content-licensing-client/dist/dashboard/services/analytics.service';
import { DatabaseService } from 'content-licensing-server/dist/services/database.service';

describe('Component Integration Tests', () => {
  let server: any;
  let licenseClient: LicenseClient;
  let authService: AuthService;
  let analyticsService: AnalyticsService;
  let adminToken: string;

  beforeAll(async () => {
    server = app.listen(0);
    const port = server.address().port;
    const baseUrl = `http://localhost:${port}`;
    
    licenseClient = new LicenseClient({
      serverUrl: baseUrl,
      timeout: 5000,
      retryAttempts: 3
    });

    authService = new AuthService({ baseUrl });
    analyticsService = new AnalyticsService({ baseUrl });

    // Create admin user and get token
    await request(app)
      .post('/api/auth/register')
      .send({
        email: 'admin@example.com',
        password: 'admin123',
        role: 'admin'
      })
      .expect(201);

    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'admin@example.com',
        password: 'admin123'
      })
      .expect(200);

    adminToken = loginResponse.body.token;
  });

  afterAll(async () => {
    if (server) {
      server.close();
    }
  });

  beforeEach(async () => {
    const db = DatabaseService.getInstance();
    await db.query('DELETE FROM licenses');
    await db.query('DELETE FROM activation_codes');
    await db.query('DELETE FROM customers');
    await db.query('DELETE FROM products');
  });

  describe('Dashboard and Server Integration', () => {
    it('should integrate dashboard authentication with server APIs', async () => {
      // Test authentication service integration
      const loginResult = await authService.login('admin@example.com', 'admin123');
      expect(loginResult.success).toBe(true);
      expect(loginResult.token).toBeDefined();

      // Test authenticated API access
      const customersResponse = await request(app)
        .get('/api/customers')
        .set('Authorization', `Bearer ${loginResult.token}`)
        .expect(200);

      expect(Array.isArray(customersResponse.body)).toBe(true);
    });

    it('should integrate activation code management between dashboard and server', async () => {
      // Create customer via dashboard API
      const customerResponse = await request(app)
        .post('/api/customers')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: 'dashboard@example.com',
          name: 'Dashboard Customer'
        })
        .expect(201);

      const customerId = customerResponse.body.id;

      // Create product via dashboard API
      const productResponse = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Dashboard Product',
          version: '1.0.0',
          contentType: 'application'
        })
        .expect(201);

      const productId = productResponse.body.id;

      // Create activation code via dashboard
      const codeResponse = await request(app)
        .post('/api/activation-codes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          customerId,
          productId,
          quantity: 5
        })
        .expect(201);

      expect(Array.isArray(codeResponse.body)).toBe(true);
      expect(codeResponse.body).toHaveLength(5);

      // Verify codes can be retrieved via dashboard
      const codesListResponse = await request(app)
        .get('/api/activation-codes')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ customerId })
        .expect(200);

      expect(codesListResponse.body.codes).toHaveLength(5);
      expect(codesListResponse.body.total).toBe(5);

      // Test activation code filtering
      const filteredResponse = await request(app)
        .get('/api/activation-codes')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ 
          customerId,
          status: 'active',
          limit: 3
        })
        .expect(200);

      expect(filteredResponse.body.codes).toHaveLength(3);
    });

    it('should integrate license monitoring and analytics', async () => {
      // Create test data
      const customerResponse = await request(app)
        .post('/api/customers')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: 'analytics@example.com',
          name: 'Analytics Customer'
        })
        .expect(201);

      const productResponse = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Analytics Product',
          version: '1.0.0',
          contentType: 'application'
        })
        .expect(201);

      const codeResponse = await request(app)
        .post('/api/activation-codes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          customerId: customerResponse.body.id,
          productId: productResponse.body.id
        })
        .expect(201);

      const activationCode = codeResponse.body.code;

      // Activate license to generate analytics data
      await licenseClient.validateLicense(activationCode);

      // Test analytics integration
      const analyticsResponse = await request(app)
        .get('/api/analytics/license-usage')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({
          startDate: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
          endDate: new Date().toISOString()
        })
        .expect(200);

      expect(analyticsResponse.body.totalActivations).toBe(1);
      expect(analyticsResponse.body.activeUsers).toBe(1);

      // Test real-time monitoring
      const monitoringResponse = await request(app)
        .get('/api/analytics/real-time-stats')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(monitoringResponse.body.activeLicenses).toBe(1);
      expect(monitoringResponse.body.recentActivations).toHaveLength(1);
    });
  });

  describe('Client and Protection Integration', () => {
    it('should integrate license client with content protection components', async () => {
      // Create test license
      const customerResponse = await request(app)
        .post('/api/customers')
        .send({
          email: 'protection@example.com',
          name: 'Protection Customer'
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

      const codeResponse = await request(app)
        .post('/api/activation-codes')
        .send({
          customerId: customerResponse.body.id,
          productId: productResponse.body.id
        })
        .expect(201);

      const protectionCode = codeResponse.body.code;

      // Test license activation
      const activationResult = await licenseClient.validateLicense(protectionCode);
      expect(activationResult).toBe(true);

      // Test content protection integration
      const protectionResponse = await request(app)
        .post('/api/content/validate-access')
        .send({
          activationCode: protectionCode,
          contentId: 'test-content-123',
          accessType: 'launch'
        })
        .expect(200);

      expect(protectionResponse.body.accessGranted).toBe(true);
      expect(protectionResponse.body.permissions).toContain('application_launch');

      // Test encryption key retrieval for content protection
      const keyResponse = await request(app)
        .get('/api/content/encryption-key')
        .query({ activationCode: protectionCode })
        .expect(200);

      expect(keyResponse.body.key).toBeDefined();
      expect(keyResponse.body.algorithm).toBe('AES-256-GCM');
    });

    it('should handle offline license validation with protection components', async () => {
      // Create and activate license
      const customerResponse = await request(app)
        .post('/api/customers')
        .send({
          email: 'offline-protection@example.com',
          name: 'Offline Protection Customer'
        })
        .expect(201);

      const productResponse = await request(app)
        .post('/api/products')
        .send({
          name: 'Offline Protected Content',
          version: '1.0.0',
          contentType: 'media'
        })
        .expect(201);

      const codeResponse = await request(app)
        .post('/api/activation-codes')
        .send({
          customerId: customerResponse.body.id,
          productId: productResponse.body.id
        })
        .expect(201);

      const offlineCode = codeResponse.body.code;

      // Activate online first
      await licenseClient.validateLicense(offlineCode);

      // Test offline validation
      const offlineValidation = licenseClient.checkLocalLicense();
      expect(offlineValidation).toBe(true);

      // Test offline content access
      const offlineAccessResponse = await request(app)
        .post('/api/content/validate-offline-access')
        .send({
          licenseCache: licenseClient.getLicenseCache(),
          contentId: 'offline-content-123'
        })
        .expect(200);

      expect(offlineAccessResponse.body.accessGranted).toBe(true);
      expect(offlineAccessResponse.body.offlineMode).toBe(true);
    });
  });

  describe('Error Handling Integration', () => {
    it('should handle errors consistently across all components', async () => {
      const invalidCode = 'INVALID-TEST-CODE';

      // Test client error handling
      const clientResult = await licenseClient.validateLicense(invalidCode);
      expect(clientResult).toBe(false);

      // Test server error response
      const serverResponse = await request(app)
        .get('/api/licenses/validate')
        .query({ activationCode: invalidCode })
        .expect(404);

      expect(serverResponse.body.error).toBe('Activation code not found');

      // Test dashboard error handling
      const dashboardResponse = await request(app)
        .get('/api/activation-codes/invalid-id')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      expect(dashboardResponse.body.error).toBeDefined();
    });

    it('should handle network failures gracefully across components', async () => {
      // Create offline client
      const offlineClient = new LicenseClient({
        serverUrl: 'http://localhost:99999', // Invalid port
        timeout: 1000,
        retryAttempts: 1
      });

      // Test graceful failure
      const offlineResult = await offlineClient.validateLicense('TEST-CODE');
      expect(offlineResult).toBe(false);

      // Should fall back to cached validation if available
      const cachedResult = offlineClient.checkLocalLicense();
      expect(typeof cachedResult).toBe('boolean');
    });
  });

  describe('Performance Integration', () => {
    it('should handle concurrent license validations efficiently', async () => {
      // Create multiple test licenses
      const customerResponse = await request(app)
        .post('/api/customers')
        .send({
          email: 'concurrent@example.com',
          name: 'Concurrent Customer'
        })
        .expect(201);

      const productResponse = await request(app)
        .post('/api/products')
        .send({
          name: 'Concurrent Product',
          version: '1.0.0',
          contentType: 'application'
        })
        .expect(201);

      // Create multiple activation codes
      const codes = [];
      for (let i = 0; i < 10; i++) {
        const codeResponse = await request(app)
          .post('/api/activation-codes')
          .send({
            customerId: customerResponse.body.id,
            productId: productResponse.body.id
          })
          .expect(201);
        codes.push(codeResponse.body.code);
      }

      // Test concurrent activations
      const startTime = Date.now();
      const activationPromises = codes.map(code => 
        licenseClient.validateLicense(code)
      );

      const results = await Promise.all(activationPromises);
      const endTime = Date.now();

      // All should succeed
      expect(results.every(result => result === true)).toBe(true);

      // Should complete within reasonable time (less than 5 seconds for 10 concurrent requests)
      expect(endTime - startTime).toBeLessThan(5000);
    });

    it('should handle high-frequency license validations', async () => {
      // Create test license
      const customerResponse = await request(app)
        .post('/api/customers')
        .send({
          email: 'frequency@example.com',
          name: 'Frequency Customer'
        })
        .expect(201);

      const productResponse = await request(app)
        .post('/api/products')
        .send({
          name: 'Frequency Product',
          version: '1.0.0',
          contentType: 'application'
        })
        .expect(201);

      const codeResponse = await request(app)
        .post('/api/activation-codes')
        .send({
          customerId: customerResponse.body.id,
          productId: productResponse.body.id
        })
        .expect(201);

      const frequencyCode = codeResponse.body.code;

      // Activate once
      await licenseClient.validateLicense(frequencyCode);

      // Test high-frequency validations (should use cache)
      const startTime = Date.now();
      const validationPromises = [];
      
      for (let i = 0; i < 50; i++) {
        validationPromises.push(
          request(app)
            .get('/api/licenses/validate')
            .query({ activationCode: frequencyCode })
            .expect(200)
        );
      }

      await Promise.all(validationPromises);
      const endTime = Date.now();

      // Should complete quickly due to caching
      expect(endTime - startTime).toBeLessThan(3000);
    });
  });
});
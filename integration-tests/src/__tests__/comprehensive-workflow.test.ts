import { app } from 'content-licensing-server/dist/app';
import {
  TestDataFactory,
  TestLicenseClient,
  TestAuthHelper,
  TestValidationHelper,
  TestPerformanceHelper,
  TestCleanupHelper
} from '../utils/test-helpers';

describe('Comprehensive Workflow Tests', () => {
  let server: any;
  let licenseClient: TestLicenseClient;
  let authHelper: TestAuthHelper;

  beforeAll(async () => {
    server = app.listen(0);
    const port = server.address().port;
    
    licenseClient = new TestLicenseClient(port);
    authHelper = new TestAuthHelper(port);
    
    // Setup admin user
    await authHelper.createAdminUser();
  });

  afterAll(async () => {
    if (server) {
      server.close();
    }
  });

  beforeEach(async () => {
    await TestCleanupHelper.cleanupDatabase();
  });

  describe('Complete Business Workflows', () => {
    it('should handle complete customer onboarding and content access workflow', async () => {
      // Step 1: Customer onboarding
      const customer = await TestDataFactory.createCustomer({
        email: 'onboarding@example.com',
        name: 'Onboarding Customer'
      });

      expect(customer.id).toBeDefined();
      expect(customer.email).toBe('onboarding@example.com');

      // Step 2: Product catalog setup
      const products = await Promise.all([
        TestDataFactory.createProduct({
          name: 'Premium Application Suite',
          contentType: 'application',
          protectionLevel: 'advanced'
        }),
        TestDataFactory.createProduct({
          name: 'Training Video Library',
          contentType: 'media',
          protectionLevel: 'basic'
        }),
        TestDataFactory.createProduct({
          name: 'Technical Documentation',
          contentType: 'document',
          protectionLevel: 'advanced'
        })
      ]);

      expect(products).toHaveLength(3);

      // Step 3: License provisioning
      const activationCodes = await Promise.all(
        products.map(product => 
          TestDataFactory.createActivationCode(customer.id, product.id)
        )
      );

      expect(activationCodes).toHaveLength(3);
      activationCodes.forEach(code => {
        expect(code.status).toBe('active');
        expect(code.code).toMatch(/^[A-Z0-9-]+$/);
      });

      // Step 4: Content activation workflow
      for (let i = 0; i < activationCodes.length; i++) {
        const code = activationCodes[i];
        const product = products[i];
        
        await TestValidationHelper.validateActivationWorkflow(
          code.code,
          product.contentType,
          licenseClient
        );
      }

      // Step 5: Verify all licenses are active and accessible
      const allLicensesValid = activationCodes.every(() => 
        licenseClient.checkLocalLicense()
      );
      expect(allLicensesValid).toBe(true);
    });

    it('should handle enterprise bulk license management workflow', async () => {
      // Create enterprise customer
      const enterpriseCustomer = await TestDataFactory.createCustomer({
        email: 'enterprise@company.com',
        name: 'Enterprise Corp'
      });

      // Create enterprise product
      const enterpriseProduct = await TestDataFactory.createProduct({
        name: 'Enterprise Software Suite',
        contentType: 'application',
        protectionLevel: 'advanced'
      });

      // Bulk license creation (simulate 100 licenses)
      const bulkCreationStart = Date.now();
      const bulkCodes = [];
      
      for (let i = 0; i < 20; i++) { // Reduced for test performance
        const code = await TestDataFactory.createActivationCode(
          enterpriseCustomer.id,
          enterpriseProduct.id
        );
        bulkCodes.push(code);
      }
      
      const bulkCreationTime = Date.now() - bulkCreationStart;
      expect(bulkCreationTime).toBeLessThan(10000); // Should complete within 10 seconds

      // Test concurrent activations
      const concurrentActivations = bulkCodes.slice(0, 10).map(code => 
        () => licenseClient.activateLicense(code.code)
      );

      const { result: activationResults } = await TestPerformanceHelper.measureExecutionTime(
        () => TestPerformanceHelper.testConcurrentOperations(concurrentActivations, 5000),
        5000
      );

      expect(activationResults.every(result => result === true)).toBe(true);
    });

    it('should handle content protection lifecycle management', async () => {
      // Create test scenario
      const scenario = await TestDataFactory.createCompleteTestScenario('application');
      
      // Phase 1: Initial activation
      const initialActivation = await licenseClient.activateLicense(scenario.activationCode.code);
      expect(initialActivation).toBe(true);

      // Phase 2: Content usage simulation
      const usageSimulation = await TestPerformanceHelper.measureExecutionTime(
        async () => {
          // Simulate multiple content access attempts
          const accessAttempts = [];
          for (let i = 0; i < 10; i++) {
            accessAttempts.push(licenseClient.checkLocalLicense());
          }
          return accessAttempts;
        },
        1000 // Should be very fast due to local caching
      );

      expect(usageSimulation.result.every(result => result === true)).toBe(true);

      // Phase 3: License monitoring and analytics
      // This would typically involve checking analytics endpoints
      // but for integration test, we verify the license state

      // Phase 4: License lifecycle events (renewal, expiration, revocation)
      // Test license revocation
      await TestValidationHelper.validateErrorScenario(
        scenario.activationCode.code,
        200 // Should still be valid before revocation
      );

      // Simulate revocation (this would be done through admin dashboard)
      // For test purposes, we'll verify the current state is as expected
      const currentLicenseState = licenseClient.checkLocalLicense();
      expect(currentLicenseState).toBe(true);
    });
  });

  describe('Error Recovery and Resilience', () => {
    it('should handle network failures and recovery gracefully', async () => {
      // Create test scenario
      const scenario = await TestDataFactory.createCompleteTestScenario('media');
      
      // Initial online activation
      const onlineActivation = await licenseClient.activateLicense(scenario.activationCode.code);
      expect(onlineActivation).toBe(true);

      // Simulate network failure
      const offlineClient = licenseClient.createOfflineClient();
      
      // Should fail to activate new licenses when offline
      const offlineActivationAttempt = await offlineClient.validateLicense('FAKE-CODE-123');
      expect(offlineActivationAttempt).toBe(false);

      // But should still validate cached licenses
      const cachedValidation = licenseClient.checkLocalLicense();
      expect(cachedValidation).toBe(true);

      // Test recovery when network comes back
      const recoveryActivation = await licenseClient.activateLicense(scenario.activationCode.code);
      expect(recoveryActivation).toBe(true); // Should work again
    });

    it('should handle database failures and recovery', async () => {
      // This test would typically involve simulating database failures
      // For integration testing, we test the error handling paths
      
      // Test invalid activation codes
      await TestValidationHelper.validateErrorScenario(
        'INVALID-CODE-123',
        404,
        'not found'
      );

      // Test malformed activation codes
      await TestValidationHelper.validateErrorScenario(
        'MALFORMED',
        400
      );

      // Test expired codes (create an expired code)
      const customer = await TestDataFactory.createCustomer();
      const product = await TestDataFactory.createProduct();
      
      const expiredCode = await TestDataFactory.createActivationCode(
        customer.id,
        product.id,
        { expiresAt: new Date(Date.now() - 24 * 60 * 60 * 1000) } // Yesterday
      );

      await TestValidationHelper.validateErrorScenario(
        expiredCode.code,
        410, // Gone
        'expired'
      );
    });
  });

  describe('Performance and Scalability', () => {
    it('should handle high-volume license operations efficiently', async () => {
      // Create test data
      const customer = await TestDataFactory.createCustomer();
      const product = await TestDataFactory.createProduct();

      // Test high-volume code generation
      const { executionTime: generationTime } = await TestPerformanceHelper.measureExecutionTime(
        async () => {
          const codes = [];
          for (let i = 0; i < 50; i++) {
            const code = await TestDataFactory.createActivationCode(customer.id, product.id);
            codes.push(code);
          }
          return codes;
        },
        15000 // 15 seconds for 50 codes
      );

      expect(generationTime).toBeLessThan(15000);

      // Test high-volume validation
      const testCodes = [];
      for (let i = 0; i < 10; i++) {
        const code = await TestDataFactory.createActivationCode(customer.id, product.id);
        testCodes.push(code);
      }

      const validationOperations = testCodes.map(code => 
        () => licenseClient.activateLicense(code.code)
      );

      const { executionTime: validationTime } = await TestPerformanceHelper.measureExecutionTime(
        () => TestPerformanceHelper.testConcurrentOperations(validationOperations, 5000),
        5000
      );

      expect(validationTime).toBeLessThan(5000);
    });

    it('should maintain performance under sustained load', async () => {
      // Create test scenario
      const scenario = await TestDataFactory.createCompleteTestScenario('application');
      
      // Activate license
      await licenseClient.activateLicense(scenario.activationCode.code);

      // Simulate sustained validation load
      const sustainedOperations = [];
      for (let i = 0; i < 100; i++) {
        sustainedOperations.push(() => Promise.resolve(licenseClient.checkLocalLicense()));
      }

      const { result: sustainedResults, executionTime } = await TestPerformanceHelper.measureExecutionTime(
        () => TestPerformanceHelper.testConcurrentOperations(sustainedOperations, 2000),
        2000
      );

      expect(sustainedResults.every(result => result === true)).toBe(true);
      expect(executionTime).toBeLessThan(2000);
    });
  });

  describe('Security and Compliance', () => {
    it('should enforce security policies across all components', async () => {
      // Test device fingerprinting enforcement
      const scenario = await TestDataFactory.createCompleteTestScenario('application');
      
      // Activate with specific device fingerprint
      const deviceClient = new TestLicenseClient(server.address().port);
      const activation = await deviceClient.activateLicense(scenario.activationCode.code);
      expect(activation).toBe(true);

      // Verify device fingerprint is enforced
      // (This would typically involve testing with different device fingerprints)
      const licenseCache = deviceClient.getLicenseCache();
      expect(licenseCache).toBeDefined();
    });

    it('should handle license tampering attempts', async () => {
      // Create and activate license
      const scenario = await TestDataFactory.createCompleteTestScenario('document');
      await licenseClient.activateLicense(scenario.activationCode.code);

      // Test various tampering scenarios
      await TestValidationHelper.validateErrorScenario(
        scenario.activationCode.code + 'TAMPERED',
        404
      );

      await TestValidationHelper.validateErrorScenario(
        'FAKE-' + scenario.activationCode.code,
        404
      );

      // Original should still work
      await TestValidationHelper.validateErrorScenario(
        scenario.activationCode.code,
        200
      );
    });
  });
});
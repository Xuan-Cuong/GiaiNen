import request from 'supertest';
import { app } from 'content-licensing-server/dist/app';
import { ApplicationLauncher } from 'content-licensing-shared/dist/protection/application-launcher';
import { MediaPlayerWrapper } from 'content-licensing-shared/dist/protection/media-player-wrapper';
import { DocumentViewer } from 'content-licensing-shared/dist/protection/document-viewer';
import { LicenseClient } from 'content-licensing-client/dist/lib/license-client';
import { DatabaseService } from 'content-licensing-server/dist/services/database.service';

describe('Content Type Integration Tests', () => {
  let server: any;
  let licenseClient: LicenseClient;

  beforeAll(async () => {
    server = app.listen(0);
    const port = server.address().port;
    
    licenseClient = new LicenseClient({
      serverUrl: `http://localhost:${port}`,
      timeout: 5000,
      retryAttempts: 3
    });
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

  describe('Application Content Integration', () => {
    it('should integrate with application launcher for protected applications', async () => {
      // Setup test data
      const customerResponse = await request(app)
        .post('/api/customers')
        .send({
          email: 'app@example.com',
          name: 'App Customer'
        })
        .expect(201);

      const productResponse = await request(app)
        .post('/api/products')
        .send({
          name: 'Protected Application',
          version: '2.0.0',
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

      const appCode = activationCodeResponse.body.code;

      // Test application launcher integration
      const appLauncher = new ApplicationLauncher({
        licenseClient,
        applicationPath: '/test/app/path',
        requiredPermissions: ['application_launch', 'content_decrypt']
      });

      // Should require activation first
      let canLaunch = await appLauncher.canLaunch();
      expect(canLaunch).toBe(false);

      // Activate license
      const activationResult = await licenseClient.validateLicense(appCode);
      expect(activationResult).toBe(true);

      // Now should be able to launch
      canLaunch = await appLauncher.canLaunch();
      expect(canLaunch).toBe(true);

      // Test runtime validation
      const runtimeValid = await appLauncher.validateRuntime();
      expect(runtimeValid).toBe(true);
    });

    it('should handle application protection with device fingerprinting', async () => {
      // Create test data
      const customerResponse = await request(app)
        .post('/api/customers')
        .send({
          email: 'device@example.com',
          name: 'Device Customer'
        })
        .expect(201);

      const productResponse = await request(app)
        .post('/api/products')
        .send({
          name: 'Device-Locked App',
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

      const deviceCode = activationCodeResponse.body.code;

      // Activate with specific device fingerprint
      const deviceClient = new LicenseClient({
        serverUrl: `http://localhost:${server.address().port}`,
        deviceFingerprint: 'test-device-123'
      });

      const activationResult = await deviceClient.validateLicense(deviceCode);
      expect(activationResult).toBe(true);

      // Verify device fingerprint is stored
      const licenseResponse = await request(app)
        .get('/api/licenses/validate')
        .query({ activationCode: deviceCode })
        .expect(200);

      expect(licenseResponse.body.deviceFingerprint).toBe('test-device-123');

      // Test with different device (should fail)
      const differentDeviceClient = new LicenseClient({
        serverUrl: `http://localhost:${server.address().port}`,
        deviceFingerprint: 'different-device-456'
      });

      const differentDeviceValidation = await differentDeviceClient.validateLicense(deviceCode);
      expect(differentDeviceValidation).toBe(false);
    });
  });

  describe('Media Content Integration', () => {
    it('should integrate with media player wrapper for protected media', async () => {
      // Setup media test data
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
          name: 'Protected Video',
          version: '1.0.0',
          contentType: 'media',
          protectionLevel: 'basic'
        })
        .expect(201);

      const activationCodeResponse = await request(app)
        .post('/api/activation-codes')
        .send({
          customerId: customerResponse.body.id,
          productId: productResponse.body.id
        })
        .expect(201);

      const mediaCode = activationCodeResponse.body.code;

      // Test media player wrapper integration
      const mediaPlayer = new MediaPlayerWrapper({
        licenseClient,
        mediaPath: '/test/video.mp4',
        requiredPermissions: ['media_playback', 'streaming_access']
      });

      // Should require activation first
      let canPlay = await mediaPlayer.canPlay();
      expect(canPlay).toBe(false);

      // Activate license
      const activationResult = await licenseClient.validateLicense(mediaCode);
      expect(activationResult).toBe(true);

      // Now should be able to play
      canPlay = await mediaPlayer.canPlay();
      expect(canPlay).toBe(true);

      // Test streaming protection
      const streamingAllowed = await mediaPlayer.isStreamingAllowed();
      expect(streamingAllowed).toBe(true);
    });

    it('should handle media streaming with license validation', async () => {
      // Create streaming media test data
      const customerResponse = await request(app)
        .post('/api/customers')
        .send({
          email: 'streaming@example.com',
          name: 'Streaming Customer'
        })
        .expect(201);

      const productResponse = await request(app)
        .post('/api/products')
        .send({
          name: 'Streaming Content',
          version: '1.0.0',
          contentType: 'media',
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

      const streamCode = activationCodeResponse.body.code;

      // Activate license
      await licenseClient.validateLicense(streamCode);

      // Test streaming session validation
      const streamingResponse = await request(app)
        .post('/api/licenses/streaming-session')
        .send({
          activationCode: streamCode,
          mediaId: 'test-media-123',
          sessionDuration: 3600 // 1 hour
        })
        .expect(201);

      expect(streamingResponse.body.sessionToken).toBeDefined();
      expect(streamingResponse.body.expiresAt).toBeDefined();

      // Verify streaming session is valid
      const sessionValidation = await request(app)
        .get('/api/licenses/validate-streaming-session')
        .query({ sessionToken: streamingResponse.body.sessionToken })
        .expect(200);

      expect(sessionValidation.body.valid).toBe(true);
    });
  });

  describe('Document Content Integration', () => {
    it('should integrate with document viewer for protected documents', async () => {
      // Setup document test data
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
          name: 'Protected Document',
          version: '1.0.0',
          contentType: 'document',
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

      const docCode = activationCodeResponse.body.code;

      // Test document viewer integration
      const docViewer = new DocumentViewer({
        licenseClient,
        documentPath: '/test/document.pdf',
        requiredPermissions: ['document_view', 'document_decrypt']
      });

      // Should require activation first
      let canView = await docViewer.canView();
      expect(canView).toBe(false);

      // Activate license
      const activationResult = await licenseClient.validateLicense(docCode);
      expect(activationResult).toBe(true);

      // Now should be able to view
      canView = await docViewer.canView();
      expect(canView).toBe(true);

      // Test document decryption
      const canDecrypt = await docViewer.canDecrypt();
      expect(canDecrypt).toBe(true);
    });

    it('should handle document encryption/decryption workflow', async () => {
      // Create document test data
      const customerResponse = await request(app)
        .post('/api/customers')
        .send({
          email: 'encrypt@example.com',
          name: 'Encryption Customer'
        })
        .expect(201);

      const productResponse = await request(app)
        .post('/api/products')
        .send({
          name: 'Encrypted Document',
          version: '1.0.0',
          contentType: 'document',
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

      const encryptCode = activationCodeResponse.body.code;

      // Activate license
      await licenseClient.validateLicense(encryptCode);

      // Test document encryption key retrieval
      const keyResponse = await request(app)
        .get('/api/licenses/document-key')
        .query({ activationCode: encryptCode })
        .expect(200);

      expect(keyResponse.body.encryptionKey).toBeDefined();
      expect(keyResponse.body.keyId).toBeDefined();

      // Test document access logging
      const accessResponse = await request(app)
        .post('/api/licenses/document-access')
        .send({
          activationCode: encryptCode,
          documentId: 'test-doc-123',
          accessType: 'view'
        })
        .expect(201);

      expect(accessResponse.body.accessLogged).toBe(true);
    });
  });

  describe('Cross-Component Integration', () => {
    it('should handle license revocation across all content types', async () => {
      // Create test data for all content types
      const customerResponse = await request(app)
        .post('/api/customers')
        .send({
          email: 'revoke@example.com',
          name: 'Revoke Customer'
        })
        .expect(201);

      const customerId = customerResponse.body.id;

      // Create products for each content type
      const appProduct = await request(app)
        .post('/api/products')
        .send({
          name: 'App to Revoke',
          version: '1.0.0',
          contentType: 'application'
        })
        .expect(201);

      const mediaProduct = await request(app)
        .post('/api/products')
        .send({
          name: 'Media to Revoke',
          version: '1.0.0',
          contentType: 'media'
        })
        .expect(201);

      const docProduct = await request(app)
        .post('/api/products')
        .send({
          name: 'Doc to Revoke',
          version: '1.0.0',
          contentType: 'document'
        })
        .expect(201);

      // Create activation codes
      const appCodeResponse = await request(app)
        .post('/api/activation-codes')
        .send({ customerId, productId: appProduct.body.id })
        .expect(201);

      const mediaCodeResponse = await request(app)
        .post('/api/activation-codes')
        .send({ customerId, productId: mediaProduct.body.id })
        .expect(201);

      const docCodeResponse = await request(app)
        .post('/api/activation-codes')
        .send({ customerId, productId: docProduct.body.id })
        .expect(201);

      // Activate all licenses
      await licenseClient.validateLicense(appCodeResponse.body.code);
      await licenseClient.validateLicense(mediaCodeResponse.body.code);
      await licenseClient.validateLicense(docCodeResponse.body.code);

      // Verify all are active
      const appValidation = await request(app)
        .get('/api/licenses/validate')
        .query({ activationCode: appCodeResponse.body.code })
        .expect(200);

      const mediaValidation = await request(app)
        .get('/api/licenses/validate')
        .query({ activationCode: mediaCodeResponse.body.code })
        .expect(200);

      const docValidation = await request(app)
        .get('/api/licenses/validate')
        .query({ activationCode: docCodeResponse.body.code })
        .expect(200);

      expect(appValidation.body.status).toBe('active');
      expect(mediaValidation.body.status).toBe('active');
      expect(docValidation.body.status).toBe('active');

      // Revoke all licenses for customer
      await request(app)
        .delete(`/api/customers/${customerId}/licenses`)
        .expect(200);

      // Verify all are revoked
      await request(app)
        .get('/api/licenses/validate')
        .query({ activationCode: appCodeResponse.body.code })
        .expect(403); // Forbidden

      await request(app)
        .get('/api/licenses/validate')
        .query({ activationCode: mediaCodeResponse.body.code })
        .expect(403);

      await request(app)
        .get('/api/licenses/validate')
        .query({ activationCode: docCodeResponse.body.code })
        .expect(403);
    });
  });
});
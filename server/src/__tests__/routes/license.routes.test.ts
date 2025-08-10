import request from 'supertest';
import { createApp } from '../../app';
import { databaseService } from '../../services/database.service';
import { licenseRepository } from '../../repositories/license.repository';

// Mock the database service and repository
jest.mock('../../services/database.service');
jest.mock('../../repositories/license.repository');

describe('License Routes', () => {
  let app: any;

  beforeAll(() => {
    app = createApp();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock database health check
    (databaseService.healthCheck as jest.Mock).mockResolvedValue({
      status: 'healthy',
      timestamp: new Date().toISOString()
    });
  });

  describe('POST /api/licenses/activate', () => {
    it('should activate license with valid data', async () => {
      const mockLicense = {
        id: 'lic_123',
        activationCodeId: 'ac_123',
        deviceFingerprint: 'fp_abc123_1234567890123',
        status: 'active',
        activatedAt: new Date('2024-01-01T00:00:00Z'),
        lastValidatedAt: new Date('2024-01-01T00:00:00Z'),
        expiresAt: new Date('2024-12-31T23:59:59Z'),
        permissions: ['basic', 'read']
      };

      (licenseRepository.activate as jest.Mock).mockResolvedValue(mockLicense);

      const response = await request(app)
        .post('/api/licenses/activate')
        .send({
          activationCode: 'ABCD-EFGH-IJKL-MNOP',
          deviceFingerprint: 'fp_abc123_1234567890123'
        });

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        success: true,
        data: {
          id: 'lic_123',
          activationCodeId: 'ac_123',
          deviceFingerprint: 'fp_abc123_1234567890123',
          status: 'active',
          activatedAt: '2024-01-01T00:00:00.000Z',
          lastValidatedAt: '2024-01-01T00:00:00.000Z',
          expiresAt: '2024-12-31T23:59:59.000Z',
          permissions: ['basic', 'read']
        }
      });
    });

    it('should return 400 for invalid activation code', async () => {
      (licenseRepository.activate as jest.Mock).mockRejectedValue(new Error('Invalid activation code'));

      const response = await request(app)
        .post('/api/licenses/activate')
        .send({
          activationCode: 'INVALID-CODE',
          deviceFingerprint: 'fp_abc123_1234567890123'
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Invalid activation code');
    });

    it('should return 400 for missing required fields', async () => {
      const response = await request(app)
        .post('/api/licenses/activate')
        .send({
          activationCode: 'ABCD-EFGH-IJKL-MNOP'
          // Missing deviceFingerprint
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Validation Error');
    });
  });

  describe('GET /api/licenses/validate', () => {
    it('should validate license successfully', async () => {
      const mockLicense = {
        id: 'lic_123',
        activationCodeId: 'ac_123',
        deviceFingerprint: 'fp_abc123_1234567890123',
        status: 'active',
        activatedAt: new Date('2024-01-01T00:00:00Z'),
        lastValidatedAt: new Date('2024-01-01T00:00:00Z'),
        expiresAt: new Date('2024-12-31T23:59:59Z'),
        permissions: ['basic', 'read'],
        isValid: () => true
      };

      (licenseRepository.validate as jest.Mock).mockResolvedValue(mockLicense);

      const response = await request(app)
        .get('/api/licenses/validate')
        .query({
          licenseId: '123e4567-e89b-12d3-a456-426614174000',
          deviceFingerprint: 'fp_abc123_1234567890123'
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.valid).toBe(true);
      expect(response.body.data.license.id).toBe('lic_123');
    });

    it('should return 404 for non-existent license', async () => {
      (licenseRepository.validate as jest.Mock).mockResolvedValue(null);

      const response = await request(app)
        .get('/api/licenses/validate')
        .query({
          licenseId: '123e4567-e89b-12d3-a456-426614174999',
          deviceFingerprint: 'fp_abc123_1234567890123'
        });

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('License not found or device fingerprint mismatch');
    });

    it('should return 400 for invalid UUID', async () => {
      const response = await request(app)
        .get('/api/licenses/validate')
        .query({
          licenseId: 'invalid-uuid',
          deviceFingerprint: 'fp_abc123_1234567890123'
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Validation Error');
    });

    it('should return 400 for missing parameters', async () => {
      const response = await request(app)
        .get('/api/licenses/validate')
        .query({
          licenseId: '123e4567-e89b-12d3-a456-426614174000'
          // Missing deviceFingerprint
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Validation Error');
    });
  });

  describe('DELETE /api/licenses/revoke/:id', () => {
    it('should revoke license successfully', async () => {
      const mockLicense = {
        id: 'lic_123',
        activationCodeId: 'ac_123',
        deviceFingerprint: 'fp_abc123_1234567890123',
        status: 'revoked',
        activatedAt: new Date('2024-01-01T00:00:00Z'),
        lastValidatedAt: new Date('2024-01-01T00:00:00Z'),
        expiresAt: new Date('2024-12-31T23:59:59Z'),
        permissions: ['basic', 'read']
      };

      (licenseRepository.revoke as jest.Mock).mockResolvedValue(mockLicense);

      const response = await request(app)
        .delete('/api/licenses/revoke/123e4567-e89b-12d3-a456-426614174000');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('revoked');
      expect(response.body.message).toBe('License revoked successfully');
    });

    it('should return 404 for non-existent license', async () => {
      (licenseRepository.revoke as jest.Mock).mockResolvedValue(null);

      const response = await request(app)
        .delete('/api/licenses/revoke/123e4567-e89b-12d3-a456-426614174999');

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('License not found');
    });

    it('should return 400 for invalid UUID', async () => {
      const response = await request(app)
        .delete('/api/licenses/revoke/invalid-uuid');

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Validation Error');
    });
  });

  describe('GET /api/licenses/:id', () => {
    it('should get license by ID successfully', async () => {
      const mockLicense = {
        id: 'lic_123',
        activationCodeId: 'ac_123',
        deviceFingerprint: 'fp_abc123_1234567890123',
        status: 'active',
        activatedAt: new Date('2024-01-01T00:00:00Z'),
        lastValidatedAt: new Date('2024-01-01T00:00:00Z'),
        expiresAt: new Date('2024-12-31T23:59:59Z'),
        permissions: ['basic', 'read']
      };

      (licenseRepository.findById as jest.Mock).mockResolvedValue(mockLicense);

      const response = await request(app)
        .get('/api/licenses/123e4567-e89b-12d3-a456-426614174000');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe('lic_123');
    });

    it('should return 404 for non-existent license', async () => {
      (licenseRepository.findById as jest.Mock).mockResolvedValue(null);

      const response = await request(app)
        .get('/api/licenses/123e4567-e89b-12d3-a456-426614174999');

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('License not found');
    });
  });

  describe('GET /api/licenses', () => {
    it('should get licenses with default pagination', async () => {
      const mockResult = {
        data: [{
          id: 'lic_123',
          activationCodeId: 'ac_123',
          deviceFingerprint: 'fp_abc123_1234567890123',
          status: 'active',
          activatedAt: new Date('2024-01-01T00:00:00Z'),
          lastValidatedAt: new Date('2024-01-01T00:00:00Z'),
          expiresAt: new Date('2024-12-31T23:59:59Z'),
          permissions: ['basic', 'read']
        }],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1
      };

      (licenseRepository.findMany as jest.Mock).mockResolvedValue(mockResult);

      const response = await request(app)
        .get('/api/licenses');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.pagination).toEqual({
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1
      });
    });

    it('should get licenses with filters', async () => {
      const mockResult = {
        data: [],
        total: 0,
        page: 1,
        limit: 10,
        totalPages: 0
      };

      (licenseRepository.findMany as jest.Mock).mockResolvedValue(mockResult);

      const response = await request(app)
        .get('/api/licenses')
        .query({
          page: '1',
          limit: '10',
          activationCodeId: '123e4567-e89b-12d3-a456-426614174000',
          status: 'active'
        });

      expect(response.status).toBe(200);
      expect(licenseRepository.findMany).toHaveBeenCalledWith(
        {
          activationCodeId: '123e4567-e89b-12d3-a456-426614174000',
          status: 'active'
        },
        { page: 1, limit: 10 }
      );
    });

    it('should validate status filter', async () => {
      const response = await request(app)
        .get('/api/licenses')
        .query({
          status: 'invalid-status'
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Validation Error');
    });
  });
});
import request from 'supertest';
import { createApp } from '../../app';
import { databaseService } from '../../services/database.service';
import { activationCodeRepository } from '../../repositories/activation-code.repository';

// Mock the database service and repository
jest.mock('../../services/database.service');
jest.mock('../../repositories/activation-code.repository');

describe('Activation Code Routes', () => {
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

  describe('POST /api/activation-codes', () => {
    it('should create activation code with valid data', async () => {
      const mockActivationCode = {
        id: 'test-id',
        code: 'ABCD-EFGH-IJKL-MNOP',
        customerId: '123e4567-e89b-12d3-a456-426614174000',
        productId: '123e4567-e89b-12d3-a456-426614174001',
        status: 'active',
        createdAt: new Date('2024-01-01T00:00:00Z'),
        expiresAt: undefined
      };

      (activationCodeRepository.create as jest.Mock).mockResolvedValue(mockActivationCode);

      const response = await request(app)
        .post('/api/activation-codes')
        .send({
          customerId: '123e4567-e89b-12d3-a456-426614174000',
          productId: '123e4567-e89b-12d3-a456-426614174001'
        });

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        success: true,
        data: {
          id: 'test-id',
          code: 'ABCD-EFGH-IJKL-MNOP',
          customerId: '123e4567-e89b-12d3-a456-426614174000',
          productId: '123e4567-e89b-12d3-a456-426614174001',
          status: 'active',
          createdAt: '2024-01-01T00:00:00.000Z',
          expiresAt: undefined
        }
      });
    });

    it('should return 400 for invalid customer ID', async () => {
      const response = await request(app)
        .post('/api/activation-codes')
        .send({
          customerId: 'invalid-uuid',
          productId: '123e4567-e89b-12d3-a456-426614174001'
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Validation Error');
    });

    it('should return 400 for missing required fields', async () => {
      const response = await request(app)
        .post('/api/activation-codes')
        .send({
          customerId: '123e4567-e89b-12d3-a456-426614174000'
          // Missing productId
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Validation Error');
    });

    it('should handle creation with expiration date', async () => {
      const mockActivationCode = {
        id: 'test-id',
        code: 'ABCD-EFGH-IJKL-MNOP',
        customerId: '123e4567-e89b-12d3-a456-426614174000',
        productId: '123e4567-e89b-12d3-a456-426614174001',
        status: 'active',
        createdAt: new Date('2024-01-01T00:00:00Z'),
        expiresAt: new Date('2024-12-31T23:59:59Z')
      };

      (activationCodeRepository.create as jest.Mock).mockResolvedValue(mockActivationCode);

      const response = await request(app)
        .post('/api/activation-codes')
        .send({
          customerId: '123e4567-e89b-12d3-a456-426614174000',
          productId: '123e4567-e89b-12d3-a456-426614174001',
          expiresAt: '2024-12-31T23:59:59Z'
        });

      expect(response.status).toBe(201);
      expect(response.body.data.expiresAt).toBe('2024-12-31T23:59:59.000Z');
    });
  });

  describe('GET /api/activation-codes', () => {
    it('should get activation codes with default pagination', async () => {
      const mockResult = {
        data: [{
          id: 'test-id',
          code: 'ABCD-EFGH-IJKL-MNOP',
          customerId: '123e4567-e89b-12d3-a456-426614174000',
          productId: '123e4567-e89b-12d3-a456-426614174001',
          status: 'active',
          createdAt: new Date('2024-01-01T00:00:00Z'),
          usedAt: undefined,
          expiresAt: undefined
        }],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1
      };

      (activationCodeRepository.findMany as jest.Mock).mockResolvedValue(mockResult);

      const response = await request(app)
        .get('/api/activation-codes');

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

    it('should get activation codes with filters', async () => {
      const mockResult = {
        data: [],
        total: 0,
        page: 1,
        limit: 10,
        totalPages: 0
      };

      (activationCodeRepository.findMany as jest.Mock).mockResolvedValue(mockResult);

      const response = await request(app)
        .get('/api/activation-codes')
        .query({
          page: '1',
          limit: '10',
          customerId: '123e4567-e89b-12d3-a456-426614174000',
          status: 'active',
          search: 'TEST'
        });

      expect(response.status).toBe(200);
      expect(activationCodeRepository.findMany).toHaveBeenCalledWith(
        {
          customerId: '123e4567-e89b-12d3-a456-426614174000',
          status: 'active',
          search: 'TEST'
        },
        { page: 1, limit: 10 }
      );
    });

    it('should validate pagination parameters', async () => {
      const response = await request(app)
        .get('/api/activation-codes')
        .query({
          page: 'invalid',
          limit: '200' // Should be capped at 100
        });

      // Should still work with default values due to transform
      expect(response.status).toBe(200);
    });

    it('should validate status filter', async () => {
      const response = await request(app)
        .get('/api/activation-codes')
        .query({
          status: 'invalid-status'
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Validation Error');
    });
  });

  describe('GET /api/activation-codes/:id', () => {
    it('should get activation code by valid ID', async () => {
      const mockActivationCode = {
        id: '123e4567-e89b-12d3-a456-426614174002',
        code: 'ABCD-EFGH-IJKL-MNOP',
        customerId: '123e4567-e89b-12d3-a456-426614174000',
        productId: '123e4567-e89b-12d3-a456-426614174001',
        status: 'active',
        createdAt: new Date('2024-01-01T00:00:00Z'),
        usedAt: undefined,
        expiresAt: undefined
      };

      (activationCodeRepository.findById as jest.Mock).mockResolvedValue(mockActivationCode);

      const response = await request(app)
        .get('/api/activation-codes/123e4567-e89b-12d3-a456-426614174002');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe('123e4567-e89b-12d3-a456-426614174002');
    });

    it('should return 404 for non-existent ID', async () => {
      (activationCodeRepository.findById as jest.Mock).mockResolvedValue(null);

      const response = await request(app)
        .get('/api/activation-codes/123e4567-e89b-12d3-a456-426614174999');

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Activation code not found');
    });

    it('should return 400 for invalid UUID', async () => {
      const response = await request(app)
        .get('/api/activation-codes/invalid-uuid');

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Validation Error');
    });
  });
});
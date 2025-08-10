import request from 'supertest';
import { createApp } from '../app';
import { databaseService } from '../services/database.service';

// Mock the database service
jest.mock('../services/database.service', () => ({
  databaseService: {
    healthCheck: jest.fn()
  }
}));

const mockDatabaseService = databaseService as jest.Mocked<typeof databaseService>;

describe('Express App', () => {
  let app: any;

  beforeEach(() => {
    app = createApp();
    jest.clearAllMocks();
  });

  describe('GET /', () => {
    it('should return basic server info', async () => {
      const response = await request(app)
        .get('/')
        .expect(200);

      expect(response.body).toMatchObject({
        name: 'Content Licensing Server',
        version: '1.0.0',
        environment: expect.any(String),
        timestamp: expect.any(String)
      });
    });
  });

  describe('GET /health', () => {
    it('should return healthy status when database is healthy', async () => {
      mockDatabaseService.healthCheck.mockResolvedValue({
        status: 'healthy',
        message: 'Database connection is healthy'
      });

      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body).toMatchObject({
        status: 'ok',
        timestamp: expect.any(String),
        uptime: expect.any(Number),
        database: {
          status: 'healthy',
          message: 'Database connection is healthy'
        }
      });
    });

    it('should return unhealthy status when database is unhealthy', async () => {
      mockDatabaseService.healthCheck.mockResolvedValue({
        status: 'unhealthy',
        message: 'Database connection failed'
      });

      const response = await request(app)
        .get('/health')
        .expect(503);

      expect(response.body).toMatchObject({
        status: 'ok',
        timestamp: expect.any(String),
        uptime: expect.any(Number),
        database: {
          status: 'unhealthy',
          message: 'Database connection failed'
        }
      });
    });

    it('should handle database service errors', async () => {
      mockDatabaseService.healthCheck.mockRejectedValue(new Error('Database service error'));

      const response = await request(app)
        .get('/health')
        .expect(503);

      expect(response.body).toMatchObject({
        status: 'error',
        timestamp: expect.any(String),
        error: 'Database service error'
      });
    });
  });

  describe('404 handler', () => {
    it('should return 404 for unknown routes', async () => {
      const response = await request(app)
        .get('/unknown-route')
        .expect(404);

      expect(response.body).toMatchObject({
        error: 'Not Found',
        message: 'Route GET /unknown-route not found'
      });
    });
  });
});
import { Request, Response } from 'express';
import { analyticsController, AnalyticsController } from '../../controllers/analytics.controller';
import { analyticsRepository } from '../../repositories/analytics.repository';

// Mock the analytics repository
jest.mock('../../repositories/analytics.repository');
const mockAnalyticsRepository = analyticsRepository as jest.Mocked<typeof analyticsRepository>;

describe('AnalyticsController', () => {
  let controller: AnalyticsController;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;

  beforeEach(() => {
    controller = new AnalyticsController();
    mockRequest = {
      query: {}
    };
    mockResponse = {
      json: jest.fn(),
      status: jest.fn().mockReturnThis()
    };
    jest.clearAllMocks();
  });

  describe('getLicenseStats', () => {
    it('should return license statistics', async () => {
      const mockStats = {
        totalLicenses: 100,
        activeLicenses: 80,
        expiredLicenses: 15,
        revokedLicenses: 5,
        activationsToday: 10,
        activationsThisWeek: 25,
        activationsThisMonth: 60
      };

      mockAnalyticsRepository.getLicenseUsageStats.mockResolvedValue(mockStats);

      await controller.getLicenseStats(mockRequest as Request, mockResponse as Response);

      expect(mockAnalyticsRepository.getLicenseUsageStats).toHaveBeenCalled();
      expect(mockResponse.json).toHaveBeenCalledWith(mockStats);
    });

    it('should handle errors', async () => {
      const error = new Error('Database error');
      mockAnalyticsRepository.getLicenseUsageStats.mockRejectedValue(error);

      await controller.getLicenseStats(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Internal Server Error',
        message: 'Failed to retrieve license statistics'
      });
    });
  });

  describe('getRecentActivations', () => {
    it('should return recent activations with default limit', async () => {
      const mockActivations = [
        {
          id: 'license-1',
          activationCodeId: 'code-1',
          deviceFingerprint: 'device-1',
          activatedAt: new Date('2024-01-15T10:00:00Z'),
          productName: 'Test Product',
          status: 'active',
          isRecentActivity: true
        }
      ];

      mockAnalyticsRepository.getRecentActivations.mockResolvedValue(mockActivations);

      await controller.getRecentActivations(mockRequest as Request, mockResponse as Response);

      expect(mockAnalyticsRepository.getRecentActivations).toHaveBeenCalledWith(50);
      expect(mockResponse.json).toHaveBeenCalledWith(mockActivations);
    });

    it('should use custom limit from query parameter', async () => {
      mockRequest.query = { limit: '25' };
      mockAnalyticsRepository.getRecentActivations.mockResolvedValue([]);

      await controller.getRecentActivations(mockRequest as Request, mockResponse as Response);

      expect(mockAnalyticsRepository.getRecentActivations).toHaveBeenCalledWith(25);
    });

    it('should handle invalid limit parameter', async () => {
      mockRequest.query = { limit: 'invalid' };
      mockAnalyticsRepository.getRecentActivations.mockResolvedValue([]);

      await controller.getRecentActivations(mockRequest as Request, mockResponse as Response);

      expect(mockAnalyticsRepository.getRecentActivations).toHaveBeenCalledWith(50);
    });

    it('should handle errors', async () => {
      const error = new Error('Database error');
      mockAnalyticsRepository.getRecentActivations.mockRejectedValue(error);

      await controller.getRecentActivations(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Internal Server Error',
        message: 'Failed to retrieve recent activations'
      });
    });
  });

  describe('getSuspiciousActivities', () => {
    it('should return suspicious activities', async () => {
      const mockActivities = [
        {
          type: 'multiple_devices' as const,
          description: 'Multiple devices detected',
          severity: 'medium' as const,
          timestamp: new Date('2024-01-15T10:00:00Z'),
          details: { deviceCount: 3 }
        }
      ];

      mockAnalyticsRepository.detectSuspiciousActivities.mockResolvedValue(mockActivities);

      await controller.getSuspiciousActivities(mockRequest as Request, mockResponse as Response);

      expect(mockAnalyticsRepository.detectSuspiciousActivities).toHaveBeenCalled();
      expect(mockResponse.json).toHaveBeenCalledWith(mockActivities);
    });

    it('should handle errors', async () => {
      const error = new Error('Detection error');
      mockAnalyticsRepository.detectSuspiciousActivities.mockRejectedValue(error);

      await controller.getSuspiciousActivities(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Internal Server Error',
        message: 'Failed to detect suspicious activities'
      });
    });
  });

  describe('getTimeSeriesData', () => {
    it('should return time series data with default days', async () => {
      const mockData = [
        { date: '2024-01-15', activations: 5, validations: 10 },
        { date: '2024-01-16', activations: 3, validations: 8 }
      ];

      mockAnalyticsRepository.getTimeSeriesData.mockResolvedValue(mockData);

      await controller.getTimeSeriesData(mockRequest as Request, mockResponse as Response);

      expect(mockAnalyticsRepository.getTimeSeriesData).toHaveBeenCalledWith(30);
      expect(mockResponse.json).toHaveBeenCalledWith(mockData);
    });

    it('should use custom days from query parameter', async () => {
      mockRequest.query = { days: '7' };
      mockAnalyticsRepository.getTimeSeriesData.mockResolvedValue([]);

      await controller.getTimeSeriesData(mockRequest as Request, mockResponse as Response);

      expect(mockAnalyticsRepository.getTimeSeriesData).toHaveBeenCalledWith(7);
    });

    it('should handle invalid days parameter', async () => {
      mockRequest.query = { days: 'invalid' };
      mockAnalyticsRepository.getTimeSeriesData.mockResolvedValue([]);

      await controller.getTimeSeriesData(mockRequest as Request, mockResponse as Response);

      expect(mockAnalyticsRepository.getTimeSeriesData).toHaveBeenCalledWith(30);
    });

    it('should handle errors', async () => {
      const error = new Error('Database error');
      mockAnalyticsRepository.getTimeSeriesData.mockRejectedValue(error);

      await controller.getTimeSeriesData(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Internal Server Error',
        message: 'Failed to retrieve time series data'
      });
    });
  });
});
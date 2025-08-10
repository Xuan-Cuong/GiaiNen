import { analyticsRepository, AnalyticsRepository } from '../../repositories/analytics.repository';
import { databaseService } from '../../services/database.service';

// Mock the database service
jest.mock('../../services/database.service');
const mockDatabaseService = databaseService as jest.Mocked<typeof databaseService>;

describe('AnalyticsRepository', () => {
  let repository: AnalyticsRepository;

  beforeEach(() => {
    repository = new AnalyticsRepository();
    jest.clearAllMocks();
  });

  describe('getLicenseUsageStats', () => {
    it('should return license usage statistics', async () => {
      // Mock database responses
      const mockResults = [
        { rows: [{ count: '100' }] }, // total
        { rows: [{ count: '80' }] },  // active
        { rows: [{ count: '15' }] },  // expired
        { rows: [{ count: '5' }] },   // revoked
        { rows: [{ count: '10' }] },  // today
        { rows: [{ count: '25' }] },  // this week
        { rows: [{ count: '60' }] }   // this month
      ];

      mockDatabaseService.query
        .mockResolvedValueOnce(mockResults[0])
        .mockResolvedValueOnce(mockResults[1])
        .mockResolvedValueOnce(mockResults[2])
        .mockResolvedValueOnce(mockResults[3])
        .mockResolvedValueOnce(mockResults[4])
        .mockResolvedValueOnce(mockResults[5])
        .mockResolvedValueOnce(mockResults[6]);

      const stats = await repository.getLicenseUsageStats();

      expect(stats).toEqual({
        totalLicenses: 100,
        activeLicenses: 80,
        expiredLicenses: 15,
        revokedLicenses: 5,
        activationsToday: 10,
        activationsThisWeek: 25,
        activationsThisMonth: 60
      });

      expect(mockDatabaseService.query).toHaveBeenCalledTimes(7);
    });

    it('should handle database errors', async () => {
      mockDatabaseService.query.mockRejectedValue(new Error('Database error'));

      await expect(repository.getLicenseUsageStats()).rejects.toThrow('Database error');
    });
  });

  describe('getRecentActivations', () => {
    it('should return recent activation activities', async () => {
      const mockActivations = [
        {
          id: 'license-1',
          activation_code_id: 'code-1',
          device_fingerprint: 'device-1',
          activated_at: '2024-01-15T10:00:00Z',
          status: 'active',
          product_name: 'Test Product',
          is_recent_activity: true
        },
        {
          id: 'license-2',
          activation_code_id: 'code-2',
          device_fingerprint: 'device-2',
          activated_at: '2024-01-15T09:00:00Z',
          status: 'active',
          product_name: 'Another Product',
          is_recent_activity: false
        }
      ];

      mockDatabaseService.query.mockResolvedValue({ rows: mockActivations });

      const activities = await repository.getRecentActivations(50);

      expect(activities).toHaveLength(2);
      expect(activities[0]).toEqual({
        id: 'license-1',
        activationCodeId: 'code-1',
        deviceFingerprint: 'device-1',
        activatedAt: new Date('2024-01-15T10:00:00Z'),
        status: 'active',
        productName: 'Test Product',
        isRecentActivity: true
      });

      expect(mockDatabaseService.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT'),
        [50]
      );
    });

    it('should use default limit when not provided', async () => {
      mockDatabaseService.query.mockResolvedValue({ rows: [] });

      await repository.getRecentActivations();

      expect(mockDatabaseService.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT'),
        [50]
      );
    });
  });

  describe('detectSuspiciousActivities', () => {
    it('should detect multiple device usage', async () => {
      const mockMultipleDevices = [
        {
          code: 'TEST-CODE-1',
          device_count: '3',
          product_name: 'Test Product',
          latest_activation: '2024-01-15T10:00:00Z'
        }
      ];

      mockDatabaseService.query
        .mockResolvedValueOnce({ rows: mockMultipleDevices })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [] });

      const activities = await repository.detectSuspiciousActivities();

      expect(activities).toHaveLength(1);
      expect(activities[0]).toEqual({
        type: 'multiple_devices',
        description: 'Activation code used on 3 different devices for product Test Product',
        severity: 'medium',
        timestamp: new Date('2024-01-15T10:00:00Z'),
        details: {
          activationCode: 'TEST-CODE-1',
          deviceCount: '3',
          productName: 'Test Product'
        }
      });
    });

    it('should detect rapid activations', async () => {
      const mockRapidActivations = [
        {
          device_fingerprint: 'device-1',
          activation_count: '8',
          first_activation: '2024-01-15T10:00:00Z',
          last_activation: '2024-01-15T10:30:00Z'
        }
      ];

      mockDatabaseService.query
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: mockRapidActivations })
        .mockResolvedValueOnce({ rows: [] });

      const activities = await repository.detectSuspiciousActivities();

      expect(activities).toHaveLength(1);
      expect(activities[0]).toEqual({
        type: 'rapid_activations',
        description: '8 activations from same device within 1 hour',
        severity: 'medium',
        timestamp: new Date('2024-01-15T10:30:00Z'),
        details: {
          deviceFingerprint: 'device-1',
          activationCount: '8',
          timeSpan: '1 hour'
        }
      });
    });

    it('should mark high severity for many rapid activations', async () => {
      const mockRapidActivations = [
        {
          device_fingerprint: 'device-1',
          activation_count: '15',
          first_activation: '2024-01-15T10:00:00Z',
          last_activation: '2024-01-15T10:30:00Z'
        }
      ];

      mockDatabaseService.query
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: mockRapidActivations })
        .mockResolvedValueOnce({ rows: [] });

      const activities = await repository.detectSuspiciousActivities();

      expect(activities[0].severity).toBe('high');
    });

    it('should sort activities by timestamp descending', async () => {
      const mockMultipleDevices = [
        {
          code: 'TEST-CODE-1',
          device_count: '2',
          product_name: 'Test Product',
          latest_activation: '2024-01-15T09:00:00Z'
        }
      ];

      const mockRapidActivations = [
        {
          device_fingerprint: 'device-1',
          activation_count: '6',
          first_activation: '2024-01-15T10:00:00Z',
          last_activation: '2024-01-15T10:30:00Z'
        }
      ];

      mockDatabaseService.query
        .mockResolvedValueOnce({ rows: mockMultipleDevices })
        .mockResolvedValueOnce({ rows: mockRapidActivations })
        .mockResolvedValueOnce({ rows: [] });

      const activities = await repository.detectSuspiciousActivities();

      expect(activities).toHaveLength(2);
      // Should be sorted by timestamp descending (latest first)
      expect(activities[0].timestamp.getTime()).toBeGreaterThan(activities[1].timestamp.getTime());
    });
  });

  describe('getTimeSeriesData', () => {
    it('should return time series data for default 30 days', async () => {
      const mockTimeSeriesData = [
        { date: '2024-01-15', activations: '5', validations: '10' },
        { date: '2024-01-16', activations: '3', validations: '8' }
      ];

      mockDatabaseService.query.mockResolvedValue({ rows: mockTimeSeriesData });

      const data = await repository.getTimeSeriesData();

      expect(data).toHaveLength(2);
      expect(data[0]).toEqual({
        date: '2024-01-15',
        activations: 5,
        validations: 10
      });

      expect(mockDatabaseService.query).toHaveBeenCalledWith(
        expect.stringContaining('30 days')
      );
    });

    it('should accept custom number of days', async () => {
      mockDatabaseService.query.mockResolvedValue({ rows: [] });

      await repository.getTimeSeriesData(7);

      expect(mockDatabaseService.query).toHaveBeenCalledWith(
        expect.stringContaining('7 days')
      );
    });

    it('should handle database errors', async () => {
      mockDatabaseService.query.mockRejectedValue(new Error('Database error'));

      await expect(repository.getTimeSeriesData()).rejects.toThrow('Database error');
    });
  });
});
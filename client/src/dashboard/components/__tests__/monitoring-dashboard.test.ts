import { MonitoringDashboard } from '../monitoring-dashboard';
import { AnalyticsService } from '../../services/analytics.service';

// Mock the AnalyticsService
jest.mock('../../services/analytics.service');
const MockAnalyticsService = AnalyticsService as jest.MockedClass<typeof AnalyticsService>;

describe('MonitoringDashboard', () => {
  let dashboard: MonitoringDashboard;
  let mockAnalyticsService: jest.Mocked<AnalyticsService>;
  let container: HTMLElement;

  beforeEach(() => {
    // Create mock analytics service
    mockAnalyticsService = new MockAnalyticsService('http://localhost:3000') as jest.Mocked<AnalyticsService>;
    
    // Create dashboard instance
    dashboard = new MonitoringDashboard(mockAnalyticsService, {
      refreshInterval: 1000,
      maxRecentActivations: 10,
      enableRealTimeUpdates: false
    });

    // Create container element
    container = document.createElement('div');
    document.body.appendChild(container);

    // Mock analytics service methods
    mockAnalyticsService.getLicenseStats.mockResolvedValue({
      totalLicenses: 100,
      activeLicenses: 80,
      expiredLicenses: 15,
      revokedLicenses: 5,
      activationsToday: 10,
      activationsThisWeek: 25,
      activationsThisMonth: 60
    });

    mockAnalyticsService.getRecentActivations.mockResolvedValue([
      {
        id: 'license-1',
        activationCodeId: 'code-1',
        deviceFingerprint: 'device-fingerprint-1',
        activatedAt: new Date('2024-01-15T10:00:00Z'),
        productName: 'Test Product',
        status: 'active',
        isRecentActivity: true
      }
    ]);

    mockAnalyticsService.getSuspiciousActivities.mockResolvedValue([
      {
        type: 'multiple_devices',
        description: 'Multiple devices detected',
        severity: 'medium',
        timestamp: new Date('2024-01-15T10:00:00Z'),
        details: { deviceCount: 3 }
      }
    ]);

    mockAnalyticsService.getTimeSeriesData.mockResolvedValue([
      { date: '2024-01-15', activations: 5, validations: 10 },
      { date: '2024-01-16', activations: 3, validations: 8 }
    ]);

    jest.clearAllMocks();
  });

  afterEach(() => {
    dashboard.destroy();
    document.body.removeChild(container);
  });

  describe('render', () => {
    it('should render dashboard structure', async () => {
      await dashboard.render(container);

      expect(container.querySelector('.monitoring-dashboard')).toBeTruthy();
      expect(container.querySelector('.dashboard-header h2')).toBeTruthy();
      expect(container.querySelector('#stats-cards')).toBeTruthy();
      expect(container.querySelector('#time-series-chart')).toBeTruthy();
      expect(container.querySelector('#recent-activities')).toBeTruthy();
      expect(container.querySelector('#suspicious-activities')).toBeTruthy();
    });

    it('should load and display all dashboard data', async () => {
      await dashboard.render(container);

      expect(mockAnalyticsService.getLicenseStats).toHaveBeenCalled();
      expect(mockAnalyticsService.getRecentActivations).toHaveBeenCalledWith(10);
      expect(mockAnalyticsService.getSuspiciousActivities).toHaveBeenCalled();
      expect(mockAnalyticsService.getTimeSeriesData).toHaveBeenCalledWith(30);
    });

    it('should render statistics cards correctly', async () => {
      await dashboard.render(container);

      const statsCards = container.querySelectorAll('.stat-card');
      expect(statsCards).toHaveLength(7);

      // Check total licenses card
      const totalCard = statsCards[0];
      expect(totalCard.querySelector('.stat-value')?.textContent).toBe('100');
      expect(totalCard.querySelector('.stat-label')?.textContent).toBe('Total Licenses');
    });

    it('should render recent activities', async () => {
      await dashboard.render(container);

      const activitiesTable = container.querySelector('.activities-table');
      expect(activitiesTable).toBeTruthy();

      const tableRows = container.querySelectorAll('.table-row');
      expect(tableRows).toHaveLength(1);

      const firstRow = tableRows[0];
      expect(firstRow.querySelector('.col-product')?.textContent).toBe('Test Product');
      expect(firstRow.querySelector('.status-badge')?.textContent).toBe('active');
    });

    it('should render suspicious activities', async () => {
      await dashboard.render(container);

      const alertsContainer = container.querySelector('#suspicious-activities');
      expect(alertsContainer).toBeTruthy();

      const alertItems = container.querySelectorAll('.alert-item');
      expect(alertItems).toHaveLength(1);

      const firstAlert = alertItems[0];
      expect(firstAlert.querySelector('.alert-description')?.textContent).toBe('Multiple devices detected');
      expect(firstAlert.classList.contains('severity-medium')).toBe(true);
    });

    it('should render time series chart', async () => {
      await dashboard.render(container);

      const chartContainer = container.querySelector('#time-series-chart');
      expect(chartContainer).toBeTruthy();

      const chart = chartContainer?.querySelector('.simple-chart');
      expect(chart).toBeTruthy();

      const chartDays = chart?.querySelectorAll('.chart-day');
      expect(chartDays).toHaveLength(2);
    });

    it('should handle empty data gracefully', async () => {
      mockAnalyticsService.getRecentActivations.mockResolvedValue([]);
      mockAnalyticsService.getSuspiciousActivities.mockResolvedValue([]);

      await dashboard.render(container);

      const activitiesContainer = container.querySelector('#recent-activities');
      expect(activitiesContainer?.textContent).toContain('No recent activations');

      const alertsContainer = container.querySelector('#suspicious-activities');
      expect(alertsContainer?.textContent).toContain('No suspicious activities detected');
    });

    it('should handle API errors', async () => {
      mockAnalyticsService.getLicenseStats.mockRejectedValue(new Error('API Error'));

      await dashboard.render(container);

      // Should still render the structure even with errors
      expect(container.querySelector('.monitoring-dashboard')).toBeTruthy();
    });
  });

  describe('refresh functionality', () => {
    it('should refresh data when refresh button is clicked', async () => {
      await dashboard.render(container);

      // Clear previous calls
      jest.clearAllMocks();

      const refreshBtn = container.querySelector('#refresh-btn') as HTMLButtonElement;
      expect(refreshBtn).toBeTruthy();

      refreshBtn.click();

      // Wait for async operations
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(mockAnalyticsService.getLicenseStats).toHaveBeenCalled();
      expect(mockAnalyticsService.getRecentActivations).toHaveBeenCalled();
      expect(mockAnalyticsService.getSuspiciousActivities).toHaveBeenCalled();
      expect(mockAnalyticsService.getTimeSeriesData).toHaveBeenCalled();
    });

    it('should update last updated time', async () => {
      await dashboard.render(container);

      const lastUpdatedElement = container.querySelector('#last-updated');
      expect(lastUpdatedElement?.textContent).toContain('Last updated:');
    });
  });

  describe('time formatting', () => {
    it('should format time ago correctly', async () => {
      const recentTime = new Date();
      recentTime.setMinutes(recentTime.getMinutes() - 5);

      mockAnalyticsService.getRecentActivations.mockResolvedValue([
        {
          id: 'license-1',
          activationCodeId: 'code-1',
          deviceFingerprint: 'device-fingerprint-1',
          activatedAt: recentTime,
          productName: 'Test Product',
          status: 'active',
          isRecentActivity: false
        }
      ]);

      await dashboard.render(container);

      const timeElement = container.querySelector('.col-time');
      expect(timeElement?.textContent).toContain('5m ago');
    });
  });

  describe('device fingerprint display', () => {
    it('should truncate long device fingerprints', async () => {
      const longFingerprint = 'a'.repeat(32);
      
      mockAnalyticsService.getRecentActivations.mockResolvedValue([
        {
          id: 'license-1',
          activationCodeId: 'code-1',
          deviceFingerprint: longFingerprint,
          activatedAt: new Date(),
          productName: 'Test Product',
          status: 'active',
          isRecentActivity: false
        }
      ]);

      await dashboard.render(container);

      const deviceElement = container.querySelector('.col-device');
      expect(deviceElement?.textContent).toBe('aaaaaaaa...');
      expect(deviceElement?.getAttribute('title')).toBe(longFingerprint);
    });
  });

  describe('destroy', () => {
    it('should clean up resources when destroyed', async () => {
      await dashboard.render(container);

      dashboard.destroy();

      expect(container.innerHTML).toBe('');
    });
  });
});
import { HttpClient } from '../../utils/http-client';

export interface LicenseUsageStats {
  totalLicenses: number;
  activeLicenses: number;
  expiredLicenses: number;
  revokedLicenses: number;
  activationsToday: number;
  activationsThisWeek: number;
  activationsThisMonth: number;
}

export interface ActivationActivity {
  id: string;
  activationCodeId: string;
  deviceFingerprint: string;
  activatedAt: Date;
  productName: string;
  status: string;
  isRecentActivity?: boolean;
}

export interface SuspiciousActivity {
  type: 'multiple_devices' | 'rapid_activations' | 'expired_code_usage' | 'unusual_pattern';
  description: string;
  severity: 'low' | 'medium' | 'high';
  timestamp: Date;
  details: any;
}

export interface TimeSeriesData {
  date: string;
  activations: number;
  validations: number;
}

export class AnalyticsService {
  private httpClient: HttpClient;

  constructor(baseUrl: string) {
    this.httpClient = new HttpClient(baseUrl);
  }

  /**
   * Get license usage statistics
   */
  async getLicenseStats(): Promise<LicenseUsageStats> {
    const response = await this.httpClient.get('/api/analytics/stats');
    return response.data;
  }

  /**
   * Get recent activation activities
   */
  async getRecentActivations(limit: number = 50): Promise<ActivationActivity[]> {
    const response = await this.httpClient.get(`/api/analytics/activations/recent?limit=${limit}`);
    return response.data.map((activity: any) => ({
      ...activity,
      activatedAt: new Date(activity.activatedAt)
    }));
  }

  /**
   * Get suspicious activities
   */
  async getSuspiciousActivities(): Promise<SuspiciousActivity[]> {
    const response = await this.httpClient.get('/api/analytics/suspicious');
    return response.data.map((activity: any) => ({
      ...activity,
      timestamp: new Date(activity.timestamp)
    }));
  }

  /**
   * Get time series data
   */
  async getTimeSeriesData(days: number = 30): Promise<TimeSeriesData[]> {
    const response = await this.httpClient.get(`/api/analytics/timeseries?days=${days}`);
    return response.data;
  }
}
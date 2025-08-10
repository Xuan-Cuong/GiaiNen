import { AnalyticsService, LicenseUsageStats, ActivationActivity, SuspiciousActivity, TimeSeriesData } from '../services/analytics.service';

export interface MonitoringDashboardConfig {
  refreshInterval?: number; // in milliseconds
  maxRecentActivations?: number;
  enableRealTimeUpdates?: boolean;
}

export class MonitoringDashboard {
  private analyticsService: AnalyticsService;
  private config: MonitoringDashboardConfig;
  private refreshTimer?: number;
  private container?: HTMLElement;

  constructor(analyticsService: AnalyticsService, config: MonitoringDashboardConfig = {}) {
    this.analyticsService = analyticsService;
    this.config = {
      refreshInterval: 30000, // 30 seconds
      maxRecentActivations: 20,
      enableRealTimeUpdates: true,
      ...config
    };
  }

  /**
   * Render the monitoring dashboard
   */
  async render(container: HTMLElement): Promise<void> {
    this.container = container;
    
    // Create dashboard structure
    container.innerHTML = `
      <div class="monitoring-dashboard">
        <div class="dashboard-header">
          <h2>License Monitoring & Analytics</h2>
          <div class="refresh-controls">
            <button id="refresh-btn" class="btn btn-secondary">Refresh</button>
            <span id="last-updated" class="last-updated"></span>
          </div>
        </div>
        
        <div class="dashboard-content">
          <!-- Statistics Cards -->
          <div class="stats-section">
            <h3>License Usage Statistics</h3>
            <div id="stats-cards" class="stats-cards">
              <div class="loading">Loading statistics...</div>
            </div>
          </div>

          <!-- Time Series Chart -->
          <div class="chart-section">
            <h3>Activation Trends</h3>
            <div id="time-series-chart" class="chart-container">
              <div class="loading">Loading chart...</div>
            </div>
          </div>

          <!-- Recent Activities -->
          <div class="activities-section">
            <h3>Recent Activations</h3>
            <div id="recent-activities" class="activities-list">
              <div class="loading">Loading activities...</div>
            </div>
          </div>

          <!-- Suspicious Activities -->
          <div class="alerts-section">
            <h3>Security Alerts</h3>
            <div id="suspicious-activities" class="alerts-list">
              <div class="loading">Loading alerts...</div>
            </div>
          </div>
        </div>
      </div>
    `;

    // Add styles
    this.addStyles();

    // Set up event listeners
    this.setupEventListeners();

    // Load initial data
    await this.loadDashboardData();

    // Start auto-refresh if enabled
    if (this.config.enableRealTimeUpdates) {
      this.startAutoRefresh();
    }
  }

  /**
   * Load all dashboard data
   */
  private async loadDashboardData(): Promise<void> {
    try {
      const [stats, recentActivations, suspiciousActivities, timeSeriesData] = await Promise.all([
        this.analyticsService.getLicenseStats(),
        this.analyticsService.getRecentActivations(this.config.maxRecentActivations),
        this.analyticsService.getSuspiciousActivities(),
        this.analyticsService.getTimeSeriesData(30)
      ]);

      this.renderStats(stats);
      this.renderTimeSeriesChart(timeSeriesData);
      this.renderRecentActivities(recentActivations);
      this.renderSuspiciousActivities(suspiciousActivities);
      this.updateLastUpdatedTime();
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      this.showError('Failed to load dashboard data');
    }
  }

  /**
   * Render statistics cards
   */
  private renderStats(stats: LicenseUsageStats): void {
    const statsContainer = document.getElementById('stats-cards');
    if (!statsContainer) return;

    statsContainer.innerHTML = `
      <div class="stat-card">
        <div class="stat-value">${stats.totalLicenses}</div>
        <div class="stat-label">Total Licenses</div>
      </div>
      <div class="stat-card active">
        <div class="stat-value">${stats.activeLicenses}</div>
        <div class="stat-label">Active Licenses</div>
      </div>
      <div class="stat-card expired">
        <div class="stat-value">${stats.expiredLicenses}</div>
        <div class="stat-label">Expired Licenses</div>
      </div>
      <div class="stat-card revoked">
        <div class="stat-value">${stats.revokedLicenses}</div>
        <div class="stat-label">Revoked Licenses</div>
      </div>
      <div class="stat-card today">
        <div class="stat-value">${stats.activationsToday}</div>
        <div class="stat-label">Today's Activations</div>
      </div>
      <div class="stat-card week">
        <div class="stat-value">${stats.activationsThisWeek}</div>
        <div class="stat-label">This Week</div>
      </div>
      <div class="stat-card month">
        <div class="stat-value">${stats.activationsThisMonth}</div>
        <div class="stat-label">This Month</div>
      </div>
    `;
  }

  /**
   * Render time series chart (simple text-based for now)
   */
  private renderTimeSeriesChart(data: TimeSeriesData[]): void {
    const chartContainer = document.getElementById('time-series-chart');
    if (!chartContainer) return;

    // Create a simple text-based chart
    const maxActivations = Math.max(...data.map(d => d.activations));
    const maxValidations = Math.max(...data.map(d => d.validations));
    const maxValue = Math.max(maxActivations, maxValidations);

    let chartHtml = '<div class="simple-chart">';
    chartHtml += '<div class="chart-legend"><span class="activations">■ Activations</span><span class="validations">■ Validations</span></div>';
    
    // Show last 7 days for better visibility
    const recentData = data.slice(-7);
    
    for (const point of recentData) {
      const activationHeight = maxValue > 0 ? (point.activations / maxValue) * 100 : 0;
      const validationHeight = maxValue > 0 ? (point.validations / maxValue) * 100 : 0;
      
      chartHtml += `
        <div class="chart-day">
          <div class="chart-bars">
            <div class="bar activations-bar" style="height: ${activationHeight}%" title="Activations: ${point.activations}"></div>
            <div class="bar validations-bar" style="height: ${validationHeight}%" title="Validations: ${point.validations}"></div>
          </div>
          <div class="chart-date">${new Date(point.date).toLocaleDateString('vi-VN', { month: 'short', day: 'numeric' })}</div>
        </div>
      `;
    }
    
    chartHtml += '</div>';
    chartContainer.innerHTML = chartHtml;
  }
}  /**
   *
 Render recent activities
   */
  private renderRecentActivities(activities: ActivationActivity[]): void {
    const activitiesContainer = document.getElementById('recent-activities');
    if (!activitiesContainer) return;

    if (activities.length === 0) {
      activitiesContainer.innerHTML = '<div class="no-data">No recent activations</div>';
      return;
    }

    let activitiesHtml = '<div class="activities-table">';
    activitiesHtml += `
      <div class="table-header">
        <div class="col-time">Time</div>
        <div class="col-product">Product</div>
        <div class="col-device">Device</div>
        <div class="col-status">Status</div>
      </div>
    `;

    for (const activity of activities) {
      const timeAgo = this.getTimeAgo(activity.activatedAt);
      const deviceShort = activity.deviceFingerprint.substring(0, 8) + '...';
      const isRecent = activity.isRecentActivity ? 'recent' : '';
      
      activitiesHtml += `
        <div class="table-row ${isRecent}">
          <div class="col-time" title="${activity.activatedAt.toLocaleString('vi-VN')}">
            ${timeAgo}
            ${activity.isRecentActivity ? '<span class="recent-badge">New</span>' : ''}
          </div>
          <div class="col-product">${activity.productName}</div>
          <div class="col-device" title="${activity.deviceFingerprint}">${deviceShort}</div>
          <div class="col-status">
            <span class="status-badge ${activity.status}">${activity.status}</span>
          </div>
        </div>
      `;
    }

    activitiesHtml += '</div>';
    activitiesContainer.innerHTML = activitiesHtml;
  }

  /**
   * Render suspicious activities
   */
  private renderSuspiciousActivities(activities: SuspiciousActivity[]): void {
    const alertsContainer = document.getElementById('suspicious-activities');
    if (!alertsContainer) return;

    if (activities.length === 0) {
      alertsContainer.innerHTML = '<div class="no-alerts">No suspicious activities detected</div>';
      return;
    }

    let alertsHtml = '<div class="alerts-list">';
    
    for (const activity of activities) {
      const timeAgo = this.getTimeAgo(activity.timestamp);
      const severityClass = `severity-${activity.severity}`;
      
      alertsHtml += `
        <div class="alert-item ${severityClass}">
          <div class="alert-header">
            <span class="alert-type">${this.getActivityTypeLabel(activity.type)}</span>
            <span class="alert-severity ${severityClass}">${activity.severity.toUpperCase()}</span>
            <span class="alert-time">${timeAgo}</span>
          </div>
          <div class="alert-description">${activity.description}</div>
          <div class="alert-details">
            ${this.renderActivityDetails(activity.details)}
          </div>
        </div>
      `;
    }

    alertsHtml += '</div>';
    alertsContainer.innerHTML = alertsHtml;
  }

  /**
   * Setup event listeners
   */
  private setupEventListeners(): void {
    const refreshBtn = document.getElementById('refresh-btn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        this.loadDashboardData();
      });
    }
  }

  /**
   * Start auto-refresh timer
   */
  private startAutoRefresh(): void {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
    }

    this.refreshTimer = window.setInterval(() => {
      this.loadDashboardData();
    }, this.config.refreshInterval);
  }

  /**
   * Stop auto-refresh timer
   */
  private stopAutoRefresh(): void {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
      this.refreshTimer = undefined;
    }
  }

  /**
   * Update last updated time
   */
  private updateLastUpdatedTime(): void {
    const lastUpdatedElement = document.getElementById('last-updated');
    if (lastUpdatedElement) {
      lastUpdatedElement.textContent = `Last updated: ${new Date().toLocaleTimeString('vi-VN')}`;
    }
  }

  /**
   * Get time ago string
   */
  private getTimeAgo(date: Date): string {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${diffDays}d ago`;
  }

  /**
   * Get activity type label
   */
  private getActivityTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      'multiple_devices': 'Multiple Devices',
      'rapid_activations': 'Rapid Activations',
      'expired_code_usage': 'Expired Code Usage',
      'unusual_pattern': 'Unusual Pattern'
    };
    return labels[type] || type;
  }

  /**
   * Render activity details
   */
  private renderActivityDetails(details: any): string {
    let detailsHtml = '';
    
    for (const [key, value] of Object.entries(details)) {
      const label = key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
      detailsHtml += `<span class="detail-item"><strong>${label}:</strong> ${value}</span>`;
    }
    
    return detailsHtml;
  }

  /**
   * Show error message
   */
  private showError(message: string): void {
    if (this.container) {
      const errorDiv = document.createElement('div');
      errorDiv.className = 'error-message';
      errorDiv.textContent = message;
      this.container.appendChild(errorDiv);

      setTimeout(() => {
        errorDiv.remove();
      }, 5000);
    }
  }

  /**
   * Add dashboard styles
   */
  private addStyles(): void {
    if (document.getElementById('monitoring-dashboard-styles')) return;

    const styles = document.createElement('style');
    styles.id = 'monitoring-dashboard-styles';
    styles.textContent = `
      .monitoring-dashboard {
        padding: 1rem;
        max-width: 1200px;
        margin: 0 auto;
      }

      .dashboard-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 2rem;
        padding-bottom: 1rem;
        border-bottom: 1px solid #e0e0e0;
      }

      .dashboard-header h2 {
        margin: 0;
        color: #333;
      }

      .refresh-controls {
        display: flex;
        align-items: center;
        gap: 1rem;
      }

      .last-updated {
        font-size: 0.9rem;
        color: #666;
      }

      .dashboard-content > div {
        margin-bottom: 2rem;
      }

      .dashboard-content h3 {
        margin-bottom: 1rem;
        color: #333;
        font-size: 1.2rem;
      }

      /* Statistics Cards */
      .stats-cards {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 1rem;
        margin-bottom: 2rem;
      }

      .stat-card {
        background: white;
        border: 1px solid #e0e0e0;
        border-radius: 8px;
        padding: 1rem;
        text-align: center;
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
      }

      .stat-card.active { border-left: 4px solid #28a745; }
      .stat-card.expired { border-left: 4px solid #ffc107; }
      .stat-card.revoked { border-left: 4px solid #dc3545; }
      .stat-card.today { border-left: 4px solid #007bff; }
      .stat-card.week { border-left: 4px solid #6f42c1; }
      .stat-card.month { border-left: 4px solid #20c997; }

      .stat-value {
        font-size: 2rem;
        font-weight: bold;
        color: #333;
        margin-bottom: 0.5rem;
      }

      .stat-label {
        font-size: 0.9rem;
        color: #666;
      }

      /* Chart */
      .chart-container {
        background: white;
        border: 1px solid #e0e0e0;
        border-radius: 8px;
        padding: 1rem;
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
      }

      .simple-chart {
        display: flex;
        align-items: end;
        height: 200px;
        gap: 1rem;
        padding: 1rem 0;
      }

      .chart-legend {
        position: absolute;
        top: 1rem;
        right: 1rem;
        display: flex;
        gap: 1rem;
        font-size: 0.9rem;
      }

      .chart-legend .activations { color: #007bff; }
      .chart-legend .validations { color: #28a745; }

      .chart-day {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        height: 100%;
      }

      .chart-bars {
        flex: 1;
        display: flex;
        align-items: end;
        gap: 2px;
        width: 100%;
        justify-content: center;
      }

      .bar {
        width: 12px;
        min-height: 2px;
        border-radius: 2px 2px 0 0;
      }

      .activations-bar { background-color: #007bff; }
      .validations-bar { background-color: #28a745; }

      .chart-date {
        font-size: 0.8rem;
        color: #666;
        margin-top: 0.5rem;
      }

      /* Activities Table */
      .activities-table {
        background: white;
        border: 1px solid #e0e0e0;
        border-radius: 8px;
        overflow: hidden;
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
      }

      .table-header {
        display: grid;
        grid-template-columns: 1fr 2fr 1.5fr 1fr;
        gap: 1rem;
        padding: 1rem;
        background: #f8f9fa;
        font-weight: bold;
        color: #333;
        border-bottom: 1px solid #e0e0e0;
      }

      .table-row {
        display: grid;
        grid-template-columns: 1fr 2fr 1.5fr 1fr;
        gap: 1rem;
        padding: 1rem;
        border-bottom: 1px solid #f0f0f0;
        align-items: center;
      }

      .table-row:last-child {
        border-bottom: none;
      }

      .table-row.recent {
        background: #f8f9ff;
        border-left: 3px solid #007bff;
      }

      .recent-badge {
        background: #007bff;
        color: white;
        font-size: 0.7rem;
        padding: 2px 6px;
        border-radius: 10px;
        margin-left: 0.5rem;
      }

      .status-badge {
        padding: 4px 8px;
        border-radius: 4px;
        font-size: 0.8rem;
        font-weight: bold;
      }

      .status-badge.active {
        background: #d4edda;
        color: #155724;
      }

      .status-badge.expired {
        background: #fff3cd;
        color: #856404;
      }

      .status-badge.revoked {
        background: #f8d7da;
        color: #721c24;
      }

      /* Alerts */
      .alerts-list {
        background: white;
        border: 1px solid #e0e0e0;
        border-radius: 8px;
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
      }

      .alert-item {
        padding: 1rem;
        border-bottom: 1px solid #f0f0f0;
        border-left: 4px solid #ffc107;
      }

      .alert-item:last-child {
        border-bottom: none;
      }

      .alert-item.severity-high {
        border-left-color: #dc3545;
        background: #fdf2f2;
      }

      .alert-item.severity-medium {
        border-left-color: #ffc107;
        background: #fffdf2;
      }

      .alert-item.severity-low {
        border-left-color: #28a745;
        background: #f2fdf4;
      }

      .alert-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 0.5rem;
      }

      .alert-type {
        font-weight: bold;
        color: #333;
      }

      .alert-severity {
        padding: 2px 8px;
        border-radius: 4px;
        font-size: 0.8rem;
        font-weight: bold;
      }

      .alert-severity.severity-high {
        background: #dc3545;
        color: white;
      }

      .alert-severity.severity-medium {
        background: #ffc107;
        color: #333;
      }

      .alert-severity.severity-low {
        background: #28a745;
        color: white;
      }

      .alert-time {
        font-size: 0.9rem;
        color: #666;
      }

      .alert-description {
        color: #333;
        margin-bottom: 0.5rem;
      }

      .alert-details {
        display: flex;
        flex-wrap: wrap;
        gap: 1rem;
        font-size: 0.9rem;
        color: #666;
      }

      .detail-item {
        background: #f8f9fa;
        padding: 4px 8px;
        border-radius: 4px;
      }

      /* Utility classes */
      .loading {
        text-align: center;
        padding: 2rem;
        color: #666;
      }

      .no-data, .no-alerts {
        text-align: center;
        padding: 2rem;
        color: #666;
        font-style: italic;
      }

      .error-message {
        background: #f8d7da;
        color: #721c24;
        padding: 1rem;
        border-radius: 4px;
        margin: 1rem 0;
        border: 1px solid #f5c6cb;
      }

      .btn {
        padding: 0.5rem 1rem;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 0.9rem;
      }

      .btn-secondary {
        background: #6c757d;
        color: white;
      }

      .btn-secondary:hover {
        background: #5a6268;
      }
    `;
    
    document.head.appendChild(styles);
  }

  /**
   * Destroy the dashboard and clean up resources
   */
  destroy(): void {
    this.stopAutoRefresh();
    
    if (this.container) {
      this.container.innerHTML = '';
    }
  }
}
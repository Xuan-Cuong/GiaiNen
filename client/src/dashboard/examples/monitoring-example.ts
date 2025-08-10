import { AnalyticsService } from '../services/analytics.service';
import { MonitoringDashboard } from '../components/monitoring-dashboard';
import { RealtimeMonitorService } from '../services/realtime-monitor.service';
import { AlertSystem } from '../components/alert-system';

/**
 * Example usage of the monitoring dashboard
 */
export class MonitoringExample {
  private analyticsService: AnalyticsService;
  private monitoringDashboard: MonitoringDashboard;
  private realtimeMonitor: RealtimeMonitorService;
  private alertSystem: AlertSystem;

  constructor(apiBaseUrl: string) {
    // Initialize services
    this.analyticsService = new AnalyticsService(apiBaseUrl);
    this.realtimeMonitor = new RealtimeMonitorService({
      reconnectInterval: 5000,
      maxReconnectAttempts: 10,
      heartbeatInterval: 30000
    });

    // Initialize components
    this.monitoringDashboard = new MonitoringDashboard(this.analyticsService, {
      refreshInterval: 30000, // 30 seconds
      maxRecentActivations: 20,
      enableRealTimeUpdates: true
    });

    this.alertSystem = new AlertSystem(this.realtimeMonitor, {
      maxAlerts: 100,
      autoAcknowledgeAfter: 300000, // 5 minutes
      soundEnabled: true,
      notificationEnabled: true
    });
  }

  /**
   * Initialize and render the complete monitoring system
   */
  async initialize(container: HTMLElement): Promise<void> {
    // Create layout
    container.innerHTML = `
      <div class="monitoring-system">
        <div class="monitoring-header">
          <h1>License Monitoring System</h1>
          <div class="system-status">
            <span id="connection-status" class="status-indicator">Connecting...</span>
          </div>
        </div>
        
        <div class="monitoring-content">
          <div class="main-dashboard" id="main-dashboard"></div>
          <div class="alert-panel" id="alert-panel"></div>
        </div>
      </div>
    `;

    // Add styles
    this.addStyles();

    // Get containers
    const dashboardContainer = document.getElementById('main-dashboard');
    const alertContainer = document.getElementById('alert-panel');

    if (!dashboardContainer || !alertContainer) {
      throw new Error('Required containers not found');
    }

    // Render components
    await this.monitoringDashboard.render(dashboardContainer);
    this.alertSystem.render(alertContainer);

    // Setup real-time monitoring
    this.setupRealtimeMonitoring();

    // Start monitoring
    this.realtimeMonitor.start();
  }

  /**
   * Setup real-time monitoring event handlers
   */
  private setupRealtimeMonitoring(): void {
    const statusIndicator = document.getElementById('connection-status');

    // Connection status updates
    this.realtimeMonitor.on('connected', () => {
      if (statusIndicator) {
        statusIndicator.textContent = 'Connected';
        statusIndicator.className = 'status-indicator connected';
      }
    });

    this.realtimeMonitor.on('disconnected', () => {
      if (statusIndicator) {
        statusIndicator.textContent = 'Disconnected';
        statusIndicator.className = 'status-indicator disconnected';
      }
    });

    // Alert system event handlers
    this.alertSystem.on('alert_added', (alert) => {
      console.log('New alert:', alert);
      
      // Update dashboard if needed
      if (alert.severity === 'high') {
        // Force refresh dashboard for high severity alerts
        this.refreshDashboard();
      }
    });

    this.alertSystem.on('alert_acknowledged', (alert) => {
      console.log('Alert acknowledged:', alert);
    });
  }

  /**
   * Manually refresh the dashboard
   */
  private async refreshDashboard(): Promise<void> {
    try {
      // The dashboard has its own refresh mechanism
      // This could trigger a manual refresh if needed
      console.log('Dashboard refresh triggered');
    } catch (error) {
      console.error('Failed to refresh dashboard:', error);
    }
  }

  /**
   * Add monitoring system styles
   */
  private addStyles(): void {
    if (document.getElementById('monitoring-system-styles')) return;

    const styles = document.createElement('style');
    styles.id = 'monitoring-system-styles';
    styles.textContent = `
      .monitoring-system {
        min-height: 100vh;
        background: #f5f5f5;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      }

      .monitoring-header {
        background: white;
        padding: 1rem 2rem;
        border-bottom: 1px solid #e0e0e0;
        display: flex;
        justify-content: space-between;
        align-items: center;
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
      }

      .monitoring-header h1 {
        margin: 0;
        color: #333;
        font-size: 1.5rem;
      }

      .system-status {
        display: flex;
        align-items: center;
        gap: 1rem;
      }

      .status-indicator {
        padding: 0.5rem 1rem;
        border-radius: 20px;
        font-size: 0.9rem;
        font-weight: bold;
        text-transform: uppercase;
      }

      .status-indicator.connected {
        background: #d4edda;
        color: #155724;
      }

      .status-indicator.disconnected {
        background: #f8d7da;
        color: #721c24;
      }

      .status-indicator:not(.connected):not(.disconnected) {
        background: #fff3cd;
        color: #856404;
      }

      .monitoring-content {
        display: grid;
        grid-template-columns: 1fr 400px;
        gap: 1rem;
        padding: 1rem;
        min-height: calc(100vh - 80px);
      }

      .main-dashboard {
        background: white;
        border-radius: 8px;
        overflow: hidden;
      }

      .alert-panel {
        background: white;
        border-radius: 8px;
        overflow: hidden;
      }

      @media (max-width: 1200px) {
        .monitoring-content {
          grid-template-columns: 1fr;
          grid-template-rows: 1fr auto;
        }
        
        .alert-panel {
          max-height: 400px;
          overflow-y: auto;
        }
      }
    `;
    
    document.head.appendChild(styles);
  }

  /**
   * Destroy the monitoring system and clean up resources
   */
  destroy(): void {
    this.monitoringDashboard.destroy();
    this.alertSystem.destroy();
    this.realtimeMonitor.stop();
  }

  /**
   * Get current system status
   */
  getSystemStatus(): {
    isConnected: boolean;
    totalAlerts: number;
    unacknowledgedAlerts: number;
  } {
    const alerts = this.alertSystem.getAlerts();
    
    return {
      isConnected: this.realtimeMonitor.isServiceConnected(),
      totalAlerts: alerts.length,
      unacknowledgedAlerts: alerts.filter(a => !a.acknowledged).length
    };
  }
}

// Example usage function
export async function createMonitoringSystem(containerId: string, apiBaseUrl: string): Promise<MonitoringExample> {
  const container = document.getElementById(containerId);
  if (!container) {
    throw new Error(`Container with id '${containerId}' not found`);
  }

  const monitoringSystem = new MonitoringExample(apiBaseUrl);
  await monitoringSystem.initialize(container);
  
  return monitoringSystem;
}

// Export for browser usage
if (typeof window !== 'undefined') {
  (window as any).createMonitoringSystem = createMonitoringSystem;
}
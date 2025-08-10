import { RealtimeMonitorService, RealtimeEvent } from '../services/realtime-monitor.service';
import { SuspiciousActivity } from '../services/analytics.service';

export interface AlertRule {
  id: string;
  name: string;
  type: 'activation_threshold' | 'suspicious_activity' | 'license_expiry';
  condition: any;
  severity: 'low' | 'medium' | 'high';
  enabled: boolean;
}

export interface Alert {
  id: string;
  ruleId: string;
  title: string;
  message: string;
  severity: 'low' | 'medium' | 'high';
  timestamp: Date;
  acknowledged: boolean;
  data?: any;
}

export interface AlertSystemConfig {
  maxAlerts?: number;
  autoAcknowledgeAfter?: number; // milliseconds
  soundEnabled?: boolean;
  notificationEnabled?: boolean;
}

export class AlertSystem {
  private config: AlertSystemConfig;
  private realtimeMonitor: RealtimeMonitorService;
  private alerts: Alert[] = [];
  private rules: AlertRule[] = [];
  private container?: HTMLElement;
  private eventListeners: Map<string, Function[]> = new Map();

  constructor(realtimeMonitor: RealtimeMonitorService, config: AlertSystemConfig = {}) {
    this.realtimeMonitor = realtimeMonitor;
    this.config = {
      maxAlerts: 100,
      autoAcknowledgeAfter: 300000, // 5 minutes
      soundEnabled: true,
      notificationEnabled: true,
      ...config
    };

    this.setupDefaultRules();
    this.setupRealtimeListeners();
  }

  /**
   * Render the alert system UI
   */
  render(container: HTMLElement): void {
    this.container = container;
    
    container.innerHTML = `
      <div class="alert-system">
        <div class="alert-header">
          <h3>Security Alerts</h3>
          <div class="alert-controls">
            <button id="acknowledge-all-btn" class="btn btn-secondary">Acknowledge All</button>
            <button id="alert-settings-btn" class="btn btn-secondary">Settings</button>
          </div>
        </div>
        
        <div class="alert-stats">
          <div class="stat-item">
            <span class="stat-value" id="total-alerts">0</span>
            <span class="stat-label">Total Alerts</span>
          </div>
          <div class="stat-item">
            <span class="stat-value" id="unacknowledged-alerts">0</span>
            <span class="stat-label">Unacknowledged</span>
          </div>
          <div class="stat-item">
            <span class="stat-value" id="high-severity-alerts">0</span>
            <span class="stat-label">High Severity</span>
          </div>
        </div>

        <div class="alert-filters">
          <select id="severity-filter">
            <option value="">All Severities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <select id="status-filter">
            <option value="">All Status</option>
            <option value="unacknowledged">Unacknowledged</option>
            <option value="acknowledged">Acknowledged</option>
          </select>
        </div>

        <div id="alerts-list" class="alerts-list">
          <div class="no-alerts">No alerts to display</div>
        </div>
      </div>
    `;

    this.addStyles();
    this.setupEventListeners();
    this.renderAlerts();
    this.updateStats();
  }

  /**
   * Add a new alert
   */
  addAlert(alert: Omit<Alert, 'id' | 'timestamp' | 'acknowledged'>): void {
    const newAlert: Alert = {
      ...alert,
      id: this.generateId(),
      timestamp: new Date(),
      acknowledged: false
    };

    this.alerts.unshift(newAlert);

    // Limit number of alerts
    if (this.alerts.length > this.config.maxAlerts!) {
      this.alerts = this.alerts.slice(0, this.config.maxAlerts);
    }

    // Auto-acknowledge after timeout
    if (this.config.autoAcknowledgeAfter) {
      setTimeout(() => {
        this.acknowledgeAlert(newAlert.id);
      }, this.config.autoAcknowledgeAfter);
    }

    // Play sound if enabled
    if (this.config.soundEnabled && alert.severity === 'high') {
      this.playAlertSound();
    }

    // Show browser notification if enabled
    if (this.config.notificationEnabled) {
      this.showBrowserNotification(newAlert);
    }

    this.renderAlerts();
    this.updateStats();
    this.emit('alert_added', newAlert);
  }

  /**
   * Acknowledge an alert
   */
  acknowledgeAlert(alertId: string): void {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert && !alert.acknowledged) {
      alert.acknowledged = true;
      this.renderAlerts();
      this.updateStats();
      this.emit('alert_acknowledged', alert);
    }
  }

  /**
   * Acknowledge all alerts
   */
  acknowledgeAllAlerts(): void {
    let acknowledgedCount = 0;
    this.alerts.forEach(alert => {
      if (!alert.acknowledged) {
        alert.acknowledged = true;
        acknowledgedCount++;
      }
    });

    if (acknowledgedCount > 0) {
      this.renderAlerts();
      this.updateStats();
      this.emit('alerts_acknowledged', { count: acknowledgedCount });
    }
  }

  /**
   * Setup default alert rules
   */
  private setupDefaultRules(): void {
    this.rules = [
      {
        id: 'rapid-activations',
        name: 'Rapid Activations',
        type: 'activation_threshold',
        condition: { maxActivations: 5, timeWindow: 3600000 }, // 5 activations per hour
        severity: 'high',
        enabled: true
      },
      {
        id: 'multiple-devices',
        name: 'Multiple Device Usage',
        type: 'suspicious_activity',
        condition: { type: 'multiple_devices' },
        severity: 'medium',
        enabled: true
      },
      {
        id: 'expired-code-usage',
        name: 'Expired Code Usage',
        type: 'suspicious_activity',
        condition: { type: 'expired_code_usage' },
        severity: 'low',
        enabled: true
      }
    ];
  }

  /**
   * Setup realtime event listeners
   */
  private setupRealtimeListeners(): void {
    this.realtimeMonitor.on('suspicious_activity', (event: RealtimeEvent) => {
      const activity = event.data as SuspiciousActivity;
      
      const rule = this.rules.find(r => 
        r.enabled && 
        r.type === 'suspicious_activity' && 
        r.condition.type === activity.type
      );

      if (rule) {
        this.addAlert({
          ruleId: rule.id,
          title: `Security Alert: ${rule.name}`,
          message: activity.description,
          severity: activity.severity,
          data: activity
        });
      }
    });

    this.realtimeMonitor.on('activation', (event: RealtimeEvent) => {
      // Check for rapid activation patterns
      const recentActivations = this.alerts.filter(alert => 
        alert.ruleId === 'rapid-activations' &&
        Date.now() - alert.timestamp.getTime() < 3600000 // 1 hour
      );

      if (recentActivations.length >= 4) { // 5th activation triggers alert
        this.addAlert({
          ruleId: 'rapid-activations',
          title: 'Security Alert: Rapid Activations Detected',
          message: 'Multiple rapid activations detected within the last hour',
          severity: 'high',
          data: event.data
        });
      }
    });
  }

  /**
   * Render alerts list
   */
  private renderAlerts(): void {
    const alertsList = document.getElementById('alerts-list');
    if (!alertsList) return;

    const filteredAlerts = this.getFilteredAlerts();

    if (filteredAlerts.length === 0) {
      alertsList.innerHTML = '<div class="no-alerts">No alerts to display</div>';
      return;
    }

    let alertsHtml = '';
    for (const alert of filteredAlerts) {
      const timeAgo = this.getTimeAgo(alert.timestamp);
      const severityClass = `severity-${alert.severity}`;
      const acknowledgedClass = alert.acknowledged ? 'acknowledged' : 'unacknowledged';
      
      alertsHtml += `
        <div class="alert-item ${severityClass} ${acknowledgedClass}" data-alert-id="${alert.id}">
          <div class="alert-content">
            <div class="alert-main">
              <div class="alert-title">${alert.title}</div>
              <div class="alert-message">${alert.message}</div>
            </div>
            <div class="alert-meta">
              <span class="alert-severity ${severityClass}">${alert.severity.toUpperCase()}</span>
              <span class="alert-time">${timeAgo}</span>
              ${!alert.acknowledged ? `<button class="acknowledge-btn" data-alert-id="${alert.id}">Acknowledge</button>` : '<span class="acknowledged-badge">✓ Acknowledged</span>'}
            </div>
          </div>
        </div>
      `;
    }

    alertsList.innerHTML = alertsHtml;
  }

  /**
   * Get filtered alerts based on current filters
   */
  private getFilteredAlerts(): Alert[] {
    const severityFilter = (document.getElementById('severity-filter') as HTMLSelectElement)?.value;
    const statusFilter = (document.getElementById('status-filter') as HTMLSelectElement)?.value;

    return this.alerts.filter(alert => {
      if (severityFilter && alert.severity !== severityFilter) return false;
      if (statusFilter === 'acknowledged' && !alert.acknowledged) return false;
      if (statusFilter === 'unacknowledged' && alert.acknowledged) return false;
      return true;
    });
  }

  /**
   * Update alert statistics
   */
  private updateStats(): void {
    const totalAlertsEl = document.getElementById('total-alerts');
    const unacknowledgedAlertsEl = document.getElementById('unacknowledged-alerts');
    const highSeverityAlertsEl = document.getElementById('high-severity-alerts');

    if (totalAlertsEl) totalAlertsEl.textContent = this.alerts.length.toString();
    
    const unacknowledged = this.alerts.filter(a => !a.acknowledged).length;
    if (unacknowledgedAlertsEl) unacknowledgedAlertsEl.textContent = unacknowledged.toString();
    
    const highSeverity = this.alerts.filter(a => a.severity === 'high' && !a.acknowledged).length;
    if (highSeverityAlertsEl) highSeverityAlertsEl.textContent = highSeverity.toString();
  }
} 
 /**
   * Setup event listeners
   */
  private setupEventListeners(): void {
    if (!this.container) return;

    // Acknowledge all button
    const acknowledgeAllBtn = document.getElementById('acknowledge-all-btn');
    if (acknowledgeAllBtn) {
      acknowledgeAllBtn.addEventListener('click', () => {
        this.acknowledgeAllAlerts();
      });
    }

    // Filter changes
    const severityFilter = document.getElementById('severity-filter');
    const statusFilter = document.getElementById('status-filter');
    
    if (severityFilter) {
      severityFilter.addEventListener('change', () => {
        this.renderAlerts();
      });
    }
    
    if (statusFilter) {
      statusFilter.addEventListener('change', () => {
        this.renderAlerts();
      });
    }

    // Acknowledge individual alerts (event delegation)
    this.container.addEventListener('click', (event) => {
      const target = event.target as HTMLElement;
      if (target.classList.contains('acknowledge-btn')) {
        const alertId = target.getAttribute('data-alert-id');
        if (alertId) {
          this.acknowledgeAlert(alertId);
        }
      }
    });
  }

  /**
   * Play alert sound
   */
  private playAlertSound(): void {
    try {
      // Create a simple beep sound using Web Audio API
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.frequency.value = 800;
      oscillator.type = 'sine';

      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);

      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.5);
    } catch (error) {
      console.warn('Could not play alert sound:', error);
    }
  }

  /**
   * Show browser notification
   */
  private showBrowserNotification(alert: Alert): void {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(alert.title, {
        body: alert.message,
        icon: '/favicon.ico',
        tag: alert.id
      });
    } else if ('Notification' in window && Notification.permission !== 'denied') {
      Notification.requestPermission().then(permission => {
        if (permission === 'granted') {
          new Notification(alert.title, {
            body: alert.message,
            icon: '/favicon.ico',
            tag: alert.id
          });
        }
      });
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
   * Generate random ID
   */
  private generateId(): string {
    return Math.random().toString(36).substring(2, 15);
  }

  /**
   * Add event listener
   */
  on(event: string, callback: Function): void {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, []);
    }
    this.eventListeners.get(event)!.push(callback);
  }

  /**
   * Emit event
   */
  private emit(event: string, data: any): void {
    const listeners = this.eventListeners.get(event);
    if (listeners) {
      listeners.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error('Error in event listener:', error);
        }
      });
    }
  }

  /**
   * Add alert system styles
   */
  private addStyles(): void {
    if (document.getElementById('alert-system-styles')) return;

    const styles = document.createElement('style');
    styles.id = 'alert-system-styles';
    styles.textContent = `
      .alert-system {
        background: white;
        border: 1px solid #e0e0e0;
        border-radius: 8px;
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
      }

      .alert-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 1rem;
        border-bottom: 1px solid #e0e0e0;
        background: #f8f9fa;
        border-radius: 8px 8px 0 0;
      }

      .alert-header h3 {
        margin: 0;
        color: #333;
      }

      .alert-controls {
        display: flex;
        gap: 0.5rem;
      }

      .alert-stats {
        display: flex;
        padding: 1rem;
        gap: 2rem;
        border-bottom: 1px solid #e0e0e0;
      }

      .stat-item {
        text-align: center;
      }

      .stat-value {
        display: block;
        font-size: 1.5rem;
        font-weight: bold;
        color: #333;
      }

      .stat-label {
        font-size: 0.9rem;
        color: #666;
      }

      .alert-filters {
        display: flex;
        gap: 1rem;
        padding: 1rem;
        border-bottom: 1px solid #e0e0e0;
        background: #f8f9fa;
      }

      .alert-filters select {
        padding: 0.5rem;
        border: 1px solid #ccc;
        border-radius: 4px;
        background: white;
      }

      .alerts-list {
        max-height: 400px;
        overflow-y: auto;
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
      }

      .alert-item.severity-medium {
        border-left-color: #ffc107;
      }

      .alert-item.severity-low {
        border-left-color: #28a745;
      }

      .alert-item.acknowledged {
        opacity: 0.6;
        background: #f8f9fa;
      }

      .alert-item.unacknowledged {
        background: white;
      }

      .alert-content {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
      }

      .alert-main {
        flex: 1;
      }

      .alert-title {
        font-weight: bold;
        color: #333;
        margin-bottom: 0.5rem;
      }

      .alert-message {
        color: #666;
        font-size: 0.9rem;
      }

      .alert-meta {
        display: flex;
        align-items: center;
        gap: 1rem;
        flex-shrink: 0;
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

      .acknowledge-btn {
        padding: 4px 12px;
        background: #007bff;
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 0.8rem;
      }

      .acknowledge-btn:hover {
        background: #0056b3;
      }

      .acknowledged-badge {
        color: #28a745;
        font-size: 0.9rem;
        font-weight: bold;
      }

      .no-alerts {
        text-align: center;
        padding: 2rem;
        color: #666;
        font-style: italic;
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
   * Get current alerts
   */
  getAlerts(): Alert[] {
    return [...this.alerts];
  }

  /**
   * Get alert rules
   */
  getRules(): AlertRule[] {
    return [...this.rules];
  }

  /**
   * Update alert rule
   */
  updateRule(ruleId: string, updates: Partial<AlertRule>): void {
    const rule = this.rules.find(r => r.id === ruleId);
    if (rule) {
      Object.assign(rule, updates);
      this.emit('rule_updated', rule);
    }
  }

  /**
   * Clear all alerts
   */
  clearAllAlerts(): void {
    this.alerts = [];
    this.renderAlerts();
    this.updateStats();
    this.emit('alerts_cleared', {});
  }

  /**
   * Destroy the alert system
   */
  destroy(): void {
    if (this.container) {
      this.container.innerHTML = '';
    }
  }
}
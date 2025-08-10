import { AuthService } from './auth/auth.service';
import { RoleGuard } from './auth/role-guard';
import { SessionManager } from './auth/session-manager';
import { AuthGuard } from './components/auth-guard';
import { LoginForm } from './components/login-form';

export interface DashboardConfig {
  apiBaseUrl: string;
  sessionConfig?: {
    refreshThreshold?: number;
    maxIdleTime?: number;
    checkInterval?: number;
  };
}

export class Dashboard {
  private authService: AuthService;
  private roleGuard: RoleGuard;
  private sessionManager: SessionManager;
  private config: DashboardConfig;

  constructor(config: DashboardConfig) {
    this.config = config;
    this.authService = new AuthService(config.apiBaseUrl);
    this.roleGuard = new RoleGuard(this.authService);
    this.sessionManager = new SessionManager(this.authService, config.sessionConfig);

    this.setupSessionEventHandlers();
  }

  private setupSessionEventHandlers(): void {
    // Handle session expiration
    window.addEventListener('sessionExpired', (event: CustomEvent) => {
      const { reason } = event.detail;
      console.log(`Session expired: ${reason}`);
      
      // Show notification to user
      this.showSessionExpiredNotification(reason);
      
      // Redirect to login if needed
      if (reason === 'idle' || reason === 'refresh_failed') {
        this.redirectToLogin();
      }
    });
  }

  private showSessionExpiredNotification(reason: string): void {
    const message = reason === 'idle' 
      ? 'Your session has expired due to inactivity. Please log in again.'
      : 'Your session has expired. Please log in again.';
    
    // Create a simple notification
    const notification = document.createElement('div');
    notification.className = 'session-notification';
    notification.innerHTML = `
      <div class="notification-content">
        <span class="notification-icon">⚠️</span>
        <span class="notification-message">${message}</span>
        <button class="notification-close" onclick="this.parentElement.parentElement.remove()">×</button>
      </div>
    `;

    // Add styles if not already present
    if (!document.getElementById('session-notification-styles')) {
      const styles = document.createElement('style');
      styles.id = 'session-notification-styles';
      styles.textContent = `
        .session-notification {
          position: fixed;
          top: 20px;
          right: 20px;
          background: #fff3cd;
          border: 1px solid #ffeaa7;
          border-radius: 4px;
          padding: 1rem;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
          z-index: 10000;
          max-width: 400px;
        }

        .notification-content {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .notification-message {
          flex: 1;
          color: #856404;
          font-size: 0.9rem;
        }

        .notification-close {
          background: none;
          border: none;
          font-size: 1.2rem;
          cursor: pointer;
          color: #856404;
          padding: 0;
          width: 20px;
          height: 20px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .notification-close:hover {
          background: rgba(133, 100, 4, 0.1);
          border-radius: 2px;
        }
      `;
      document.head.appendChild(styles);
    }

    document.body.appendChild(notification);

    // Auto-remove after 10 seconds
    setTimeout(() => {
      if (notification.parentElement) {
        notification.remove();
      }
    }, 10000);
  }

  private redirectToLogin(): void {
    // Clear any existing content and show login form
    const mainContent = document.getElementById('dashboard-content');
    if (mainContent) {
      mainContent.innerHTML = '';
      const loginForm = new LoginForm(this.authService, {
        onSuccess: () => {
          window.location.reload();
        }
      });
      loginForm.render(mainContent);
    }
  }

  public getAuthService(): AuthService {
    return this.authService;
  }

  public getRoleGuard(): RoleGuard {
    return this.roleGuard;
  }

  public getSessionManager(): SessionManager {
    return this.sessionManager;
  }

  public createAuthGuard(config: any): AuthGuard {
    return new AuthGuard(this.authService, config);
  }

  public isAuthenticated(): boolean {
    return this.authService.isAuthenticated();
  }

  public getCurrentUser() {
    return this.authService.getCurrentUser();
  }

  public async logout(): Promise<void> {
    await this.authService.logout();
    this.redirectToLogin();
  }

  public destroy(): void {
    this.sessionManager.destroy();
    
    // Remove event listeners
    window.removeEventListener('sessionExpired', this.setupSessionEventHandlers);
  }
}

// Export all components for individual use
export {
  AuthService,
  RoleGuard,
  SessionManager,
  AuthGuard,
  LoginForm
};

// Export activation code management components
export { ActivationCodeManagement } from './components/activation-code-management';
export { ActivationCodeList } from './components/activation-code-list';
export { ActivationCodeForm } from './components/activation-code-form';

// Export monitoring and analytics components
export { MonitoringDashboard } from './components/monitoring-dashboard';
export { AlertSystem } from './components/alert-system';

// Export license revocation components
export { LicenseRevocation } from './components/license-revocation';

// Export services
export { AnalyticsService } from './services/analytics.service';
export { RealtimeMonitorService } from './services/realtime-monitor.service';
export { LicenseRevocationService } from './services/license-revocation.service';

// Export types
export type {
  LoginCredentials,
  AuthUser,
  AuthSession
} from './auth/auth.service';

export type {
  Permission,
  Role
} from './auth/role-guard';

export type {
  SessionConfig
} from './auth/session-manager';

export type {
  AuthGuardConfig
} from './components/auth-guard';

export type {
  LoginFormConfig
} from './components/login-form';

// Export activation code management types
export type {
  ActivationCodeManagementConfig
} from './components/activation-code-management';

export type {
  ActivationCodeListConfig,
  ActivationCodeFilters,
  PaginationInfo
} from './components/activation-code-list';

export type {
  ActivationCodeFormConfig,
  ActivationCodeFormData
} from './components/activation-code-form';

// Export monitoring and analytics types
export type {
  MonitoringDashboardConfig
} from './components/monitoring-dashboard';

export type {
  AlertSystemConfig,
  Alert,
  AlertRule
} from './components/alert-system';

export type {
  LicenseUsageStats,
  ActivationActivity,
  SuspiciousActivity,
  TimeSeriesData
} from './services/analytics.service';

export type {
  RealtimeEvent,
  RealtimeMonitorConfig
} from './services/realtime-monitor.service';

// Export license revocation types
export type {
  LicenseRevocationConfig
} from './components/license-revocation';

export type {
  License,
  LicenseFilters,
  BulkRevocationRequest,
  BulkRevocationResult
} from './services/license-revocation.service';
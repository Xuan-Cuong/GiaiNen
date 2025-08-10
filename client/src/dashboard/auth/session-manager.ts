import { AuthService } from './auth.service';

export interface SessionConfig {
  refreshThreshold: number; // Minutes before expiry to refresh
  maxIdleTime: number; // Minutes of inactivity before logout
  checkInterval: number; // Minutes between session checks
}

export class SessionManager {
  private authService: AuthService;
  private config: SessionConfig;
  private lastActivity: Date;
  private checkTimer: NodeJS.Timeout | null = null;
  private activityListeners: (() => void)[] = [];

  constructor(authService: AuthService, config: Partial<SessionConfig> = {}) {
    this.authService = authService;
    this.config = {
      refreshThreshold: 15, // 15 minutes
      maxIdleTime: 60, // 1 hour
      checkInterval: 5, // 5 minutes
      ...config
    };
    this.lastActivity = new Date();

    this.setupActivityTracking();
    this.startSessionCheck();
  }

  private setupActivityTracking(): void {
    const updateActivity = () => {
      this.lastActivity = new Date();
    };

    // Track various user activities
    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];
    
    events.forEach(event => {
      document.addEventListener(event, updateActivity, true);
    });

    // Store cleanup function
    this.activityListeners.push(() => {
      events.forEach(event => {
        document.removeEventListener(event, updateActivity, true);
      });
    });
  }

  private startSessionCheck(): void {
    this.checkTimer = setInterval(() => {
      this.checkSession();
    }, this.config.checkInterval * 60 * 1000);
  }

  private async checkSession(): Promise<void> {
    if (!this.authService.isAuthenticated()) {
      this.stopSessionCheck();
      return;
    }

    const now = new Date();
    const idleTime = (now.getTime() - this.lastActivity.getTime()) / (1000 * 60); // minutes

    // Check for idle timeout
    if (idleTime > this.config.maxIdleTime) {
      console.log('Session expired due to inactivity');
      await this.authService.logout();
      this.onSessionExpired('idle');
      return;
    }

    // Check if session needs refresh
    const user = this.authService.getCurrentUser();
    if (user) {
      try {
        const session = (this.authService as any).currentSession;
        if (session) {
          const timeToExpiry = (session.expiresAt.getTime() - now.getTime()) / (1000 * 60); // minutes
          
          if (timeToExpiry <= this.config.refreshThreshold) {
            console.log('Refreshing session token');
            await this.authService.refreshSession();
          }
        }
      } catch (error) {
        console.error('Session refresh failed:', error);
        this.onSessionExpired('refresh_failed');
      }
    }
  }

  private onSessionExpired(reason: 'idle' | 'refresh_failed'): void {
    // Emit custom event for session expiration
    const event = new CustomEvent('sessionExpired', { 
      detail: { reason } 
    });
    window.dispatchEvent(event);
  }

  public updateActivity(): void {
    this.lastActivity = new Date();
  }

  public getIdleTime(): number {
    const now = new Date();
    return (now.getTime() - this.lastActivity.getTime()) / (1000 * 60); // minutes
  }

  public getRemainingTime(): number | null {
    if (!this.authService.isAuthenticated()) {
      return null;
    }

    const session = (this.authService as any).currentSession;
    if (!session) return null;

    const now = new Date();
    const timeToExpiry = (session.expiresAt.getTime() - now.getTime()) / (1000 * 60); // minutes
    const timeToIdle = this.config.maxIdleTime - this.getIdleTime();

    return Math.min(timeToExpiry, timeToIdle);
  }

  public async extendSession(): Promise<void> {
    if (!this.authService.isAuthenticated()) {
      throw new Error('No active session to extend');
    }

    this.updateActivity();
    await this.authService.refreshSession();
  }

  public destroy(): void {
    this.stopSessionCheck();
    
    // Clean up activity listeners
    this.activityListeners.forEach(cleanup => cleanup());
    this.activityListeners = [];
  }

  private stopSessionCheck(): void {
    if (this.checkTimer) {
      clearInterval(this.checkTimer);
      this.checkTimer = null;
    }
  }
}
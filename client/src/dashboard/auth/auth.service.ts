import { HttpClient } from '../../utils/http-client';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'manager' | 'viewer';
  permissions: string[];
}

export interface AuthSession {
  token: string;
  user: AuthUser;
  expiresAt: Date;
}

export class AuthService {
  private httpClient: HttpClient;
  private currentSession: AuthSession | null = null;
  private sessionKey = 'dashboard_session';

  constructor(baseUrl: string) {
    this.httpClient = new HttpClient({
      baseUrl,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json'
      }
    });
    this.loadStoredSession();
  }

  async login(credentials: LoginCredentials): Promise<AuthSession> {
    try {
      const response = await this.httpClient.post<{
        token: string;
        user: AuthUser;
        expiresAt: string;
      }>('/api/auth/login', credentials);
      
      if (!response.success || !response.data) {
        throw new Error(response.error || 'Login failed');
      }

      const session: AuthSession = {
        token: response.data.token,
        user: response.data.user,
        expiresAt: new Date(response.data.expiresAt)
      };

      this.currentSession = session;
      this.storeSession(session);
      
      return session;
    } catch (error) {
      throw new Error(`Login failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async logout(): Promise<void> {
    if (this.currentSession) {
      try {
        await this.httpClient.post('/api/auth/logout', {}, {
          'Authorization': `Bearer ${this.currentSession.token}`
        });
      } catch (error) {
        // Continue with logout even if server request fails
        console.warn('Server logout failed:', error);
      }
    }

    this.currentSession = null;
    this.clearStoredSession();
  }

  isAuthenticated(): boolean {
    if (!this.currentSession) {
      return false;
    }

    // Check if session is expired
    if (new Date() >= this.currentSession.expiresAt) {
      this.logout();
      return false;
    }

    return true;
  }

  getCurrentUser(): AuthUser | null {
    return this.currentSession?.user || null;
  }

  getAuthToken(): string | null {
    return this.currentSession?.token || null;
  }

  hasPermission(permission: string): boolean {
    const user = this.getCurrentUser();
    return user?.permissions.includes(permission) || false;
  }

  hasRole(role: string): boolean {
    const user = this.getCurrentUser();
    return user?.role === role;
  }

  async refreshSession(): Promise<void> {
    if (!this.currentSession) {
      throw new Error('No active session to refresh');
    }

    try {
      const response = await this.httpClient.post<{
        token: string;
        expiresAt: string;
      }>('/api/auth/refresh', {}, {
        'Authorization': `Bearer ${this.currentSession.token}`
      });

      if (!response.success || !response.data) {
        throw new Error('Session refresh failed');
      }

      const updatedSession: AuthSession = {
        ...this.currentSession,
        token: response.data.token,
        expiresAt: new Date(response.data.expiresAt)
      };

      this.currentSession = updatedSession;
      this.storeSession(updatedSession);
    } catch (error) {
      // If refresh fails, logout user
      await this.logout();
      throw error;
    }
  }

  private storeSession(session: AuthSession): void {
    try {
      const sessionData = {
        token: session.token,
        user: session.user,
        expiresAt: session.expiresAt.toISOString()
      };
      localStorage.setItem(this.sessionKey, JSON.stringify(sessionData));
    } catch (error) {
      console.warn('Failed to store session:', error);
    }
  }

  private loadStoredSession(): void {
    try {
      const stored = localStorage.getItem(this.sessionKey);
      if (stored) {
        const sessionData = JSON.parse(stored);
        this.currentSession = {
          token: sessionData.token,
          user: sessionData.user,
          expiresAt: new Date(sessionData.expiresAt)
        };

        // Check if stored session is expired
        if (!this.isAuthenticated()) {
          this.clearStoredSession();
        }
      }
    } catch (error) {
      console.warn('Failed to load stored session:', error);
      this.clearStoredSession();
    }
  }

  private clearStoredSession(): void {
    try {
      localStorage.removeItem(this.sessionKey);
    } catch (error) {
      console.warn('Failed to clear stored session:', error);
    }
  }
}
import { SessionManager, SessionConfig } from '../session-manager';
import { AuthService } from '../auth.service';

// Mock AuthService
jest.mock('../auth.service');
const MockedAuthService = AuthService as jest.MockedClass<typeof AuthService>;

// Mock timers
jest.useFakeTimers();

describe('SessionManager', () => {
  let sessionManager: SessionManager;
  let mockAuthService: jest.Mocked<AuthService>;
  let mockConfig: SessionConfig;

  beforeEach(() => {
    mockAuthService = {
      isAuthenticated: jest.fn(),
      getCurrentUser: jest.fn(),
      refreshSession: jest.fn(),
      logout: jest.fn(),
      login: jest.fn(),
      getAuthToken: jest.fn(),
      hasPermission: jest.fn(),
      hasRole: jest.fn(),
    } as any;

    mockConfig = {
      refreshThreshold: 15,
      maxIdleTime: 60,
      checkInterval: 5
    };

    // Mock document event listeners
    document.addEventListener = jest.fn();
    document.removeEventListener = jest.fn();

    sessionManager = new SessionManager(mockAuthService, mockConfig);
  });

  afterEach(() => {
    sessionManager.destroy();
    jest.clearAllTimers();
    jest.clearAllMocks();
  });

  describe('constructor', () => {
    it('should setup activity tracking', () => {
      expect(document.addEventListener).toHaveBeenCalledWith('mousedown', expect.any(Function), true);
      expect(document.addEventListener).toHaveBeenCalledWith('mousemove', expect.any(Function), true);
      expect(document.addEventListener).toHaveBeenCalledWith('keypress', expect.any(Function), true);
      expect(document.addEventListener).toHaveBeenCalledWith('scroll', expect.any(Function), true);
      expect(document.addEventListener).toHaveBeenCalledWith('touchstart', expect.any(Function), true);
      expect(document.addEventListener).toHaveBeenCalledWith('click', expect.any(Function), true);
    });

    it('should start session check timer', () => {
      expect(setInterval).toHaveBeenCalledWith(expect.any(Function), 5 * 60 * 1000);
    });
  });

  describe('session checking', () => {
    beforeEach(() => {
      mockAuthService.isAuthenticated.mockReturnValue(true);
      mockAuthService.getCurrentUser.mockReturnValue({
        id: '1',
        email: 'user@example.com',
        name: 'User',
        role: 'admin',
        permissions: []
      });
    });

    it('should stop checking when user is not authenticated', async () => {
      mockAuthService.isAuthenticated.mockReturnValue(false);

      // Trigger session check
      jest.advanceTimersByTime(5 * 60 * 1000);

      expect(mockAuthService.refreshSession).not.toHaveBeenCalled();
      expect(mockAuthService.logout).not.toHaveBeenCalled();
    });

    it('should logout user when idle time exceeds limit', async () => {
      // Set last activity to 61 minutes ago
      const sessionManagerAny = sessionManager as any;
      sessionManagerAny.lastActivity = new Date(Date.now() - 61 * 60 * 1000);

      // Mock window.dispatchEvent
      const dispatchEventSpy = jest.spyOn(window, 'dispatchEvent');

      // Trigger session check
      jest.advanceTimersByTime(5 * 60 * 1000);
      await Promise.resolve(); // Wait for async operations

      expect(mockAuthService.logout).toHaveBeenCalled();
      expect(dispatchEventSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'sessionExpired',
          detail: { reason: 'idle' }
        })
      );

      dispatchEventSpy.mockRestore();
    });

    it('should refresh session when close to expiry', async () => {
      // Mock session that expires in 10 minutes
      const sessionManagerAny = sessionManager as any;
      sessionManagerAny.authService.currentSession = {
        token: 'test-token',
        user: { id: '1', email: 'user@example.com', name: 'User', role: 'admin', permissions: [] },
        expiresAt: new Date(Date.now() + 10 * 60 * 1000) // 10 minutes from now
      };

      mockAuthService.refreshSession.mockResolvedValue();

      // Trigger session check
      jest.advanceTimersByTime(5 * 60 * 1000);
      await Promise.resolve();

      expect(mockAuthService.refreshSession).toHaveBeenCalled();
    });

    it('should handle refresh failure', async () => {
      const sessionManagerAny = sessionManager as any;
      sessionManagerAny.authService.currentSession = {
        token: 'test-token',
        user: { id: '1', email: 'user@example.com', name: 'User', role: 'admin', permissions: [] },
        expiresAt: new Date(Date.now() + 10 * 60 * 1000)
      };

      mockAuthService.refreshSession.mockRejectedValue(new Error('Refresh failed'));

      const dispatchEventSpy = jest.spyOn(window, 'dispatchEvent');

      // Trigger session check
      jest.advanceTimersByTime(5 * 60 * 1000);
      await Promise.resolve();

      expect(dispatchEventSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'sessionExpired',
          detail: { reason: 'refresh_failed' }
        })
      );

      dispatchEventSpy.mockRestore();
    });
  });

  describe('updateActivity', () => {
    it('should update last activity time', () => {
      const beforeUpdate = new Date();
      sessionManager.updateActivity();
      const afterUpdate = new Date();

      const idleTime = sessionManager.getIdleTime();
      expect(idleTime).toBeLessThan(1); // Should be very close to 0
    });
  });

  describe('getIdleTime', () => {
    it('should return idle time in minutes', () => {
      const sessionManagerAny = sessionManager as any;
      sessionManagerAny.lastActivity = new Date(Date.now() - 30 * 60 * 1000); // 30 minutes ago

      const idleTime = sessionManager.getIdleTime();
      expect(idleTime).toBeCloseTo(30, 0);
    });
  });

  describe('getRemainingTime', () => {
    it('should return null when not authenticated', () => {
      mockAuthService.isAuthenticated.mockReturnValue(false);

      expect(sessionManager.getRemainingTime()).toBeNull();
    });

    it('should return minimum of session expiry and idle timeout', () => {
      mockAuthService.isAuthenticated.mockReturnValue(true);
      
      const sessionManagerAny = sessionManager as any;
      sessionManagerAny.authService.currentSession = {
        token: 'test-token',
        user: { id: '1', email: 'user@example.com', name: 'User', role: 'admin', permissions: [] },
        expiresAt: new Date(Date.now() + 30 * 60 * 1000) // 30 minutes from now
      };
      sessionManagerAny.lastActivity = new Date(Date.now() - 10 * 60 * 1000); // 10 minutes ago

      const remainingTime = sessionManager.getRemainingTime();
      expect(remainingTime).toBeCloseTo(30, 0); // Should be 30 minutes (session expiry is sooner)
    });
  });

  describe('extendSession', () => {
    it('should update activity and refresh session', async () => {
      mockAuthService.isAuthenticated.mockReturnValue(true);
      mockAuthService.refreshSession.mockResolvedValue();

      await sessionManager.extendSession();

      expect(mockAuthService.refreshSession).toHaveBeenCalled();
      expect(sessionManager.getIdleTime()).toBeLessThan(1);
    });

    it('should throw error when not authenticated', async () => {
      mockAuthService.isAuthenticated.mockReturnValue(false);

      await expect(sessionManager.extendSession()).rejects.toThrow('No active session to extend');
    });
  });

  describe('destroy', () => {
    it('should clean up timers and event listeners', () => {
      sessionManager.destroy();

      expect(clearInterval).toHaveBeenCalled();
      expect(document.removeEventListener).toHaveBeenCalledTimes(6); // 6 event types
    });
  });
});
import { AuthService, LoginCredentials, AuthSession } from '../auth.service';
import { HttpClient } from '../../../utils/http-client';

// Mock HttpClient
jest.mock('../../../utils/http-client');
const MockedHttpClient = HttpClient as jest.MockedClass<typeof HttpClient>;

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'localStorage', {
  value: localStorageMock
});

describe('AuthService', () => {
  let authService: AuthService;
  let mockHttpClient: jest.Mocked<HttpClient>;

  beforeEach(() => {
    jest.clearAllMocks();
    localStorageMock.getItem.mockReturnValue(null);
    
    mockHttpClient = {
      post: jest.fn(),
      get: jest.fn(),
      put: jest.fn(),
      delete: jest.fn(),
    } as any;

    MockedHttpClient.mockImplementation(() => mockHttpClient);
    
    authService = new AuthService('http://localhost:3000');
  });

  describe('login', () => {
    const validCredentials: LoginCredentials = {
      email: 'admin@example.com',
      password: 'password123'
    };

    const mockLoginResponse = {
      success: true,
      status: 200,
      data: {
        token: 'mock-jwt-token',
        user: {
          id: '1',
          email: 'admin@example.com',
          name: 'Admin User',
          role: 'admin',
          permissions: ['activation_codes:read', 'activation_codes:write']
        },
        expiresAt: new Date(Date.now() + 3600000).toISOString() // 1 hour from now
      }
    };

    it('should login successfully with valid credentials', async () => {
      mockHttpClient.post.mockResolvedValue(mockLoginResponse);

      const session = await authService.login(validCredentials);

      expect(mockHttpClient.post).toHaveBeenCalledWith('/api/auth/login', validCredentials);
      expect(session.token).toBe('mock-jwt-token');
      expect(session.user.email).toBe('admin@example.com');
      expect(session.user.role).toBe('admin');
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'dashboard_session',
        expect.stringContaining('mock-jwt-token')
      );
    });

    it('should throw error on login failure', async () => {
      mockHttpClient.post.mockResolvedValue({
        success: false,
        status: 401,
        error: 'Invalid credentials'
      });

      await expect(authService.login(validCredentials)).rejects.toThrow('Invalid credentials');
      expect(localStorageMock.setItem).not.toHaveBeenCalled();
    });

    it('should throw error on network failure', async () => {
      mockHttpClient.post.mockRejectedValue(new Error('Network error'));

      await expect(authService.login(validCredentials)).rejects.toThrow('Login failed: Network error');
    });
  });

  describe('logout', () => {
    beforeEach(async () => {
      // Setup authenticated state
      mockHttpClient.post.mockResolvedValue({
        success: true,
        status: 200,
        data: {
          token: 'mock-jwt-token',
          user: { id: '1', email: 'admin@example.com', name: 'Admin', role: 'admin', permissions: [] },
          expiresAt: new Date(Date.now() + 3600000).toISOString()
        }
      });
      await authService.login({ email: 'admin@example.com', password: 'password' });
      jest.clearAllMocks();
    });

    it('should logout successfully', async () => {
      mockHttpClient.post.mockResolvedValue({ success: true, status: 200 });

      await authService.logout();

      expect(mockHttpClient.post).toHaveBeenCalledWith('/api/auth/logout', {}, {
        'Authorization': 'Bearer mock-jwt-token'
      });
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('dashboard_session');
      expect(authService.isAuthenticated()).toBe(false);
    });

    it('should logout locally even if server request fails', async () => {
      mockHttpClient.post.mockRejectedValue(new Error('Server error'));

      await authService.logout();

      expect(localStorageMock.removeItem).toHaveBeenCalledWith('dashboard_session');
      expect(authService.isAuthenticated()).toBe(false);
    });
  });

  describe('isAuthenticated', () => {
    it('should return false when not logged in', () => {
      expect(authService.isAuthenticated()).toBe(false);
    });

    it('should return true when logged in with valid session', async () => {
      mockHttpClient.post.mockResolvedValue({
        success: true,
        status: 200,
        data: {
          token: 'mock-jwt-token',
          user: { id: '1', email: 'admin@example.com', name: 'Admin', role: 'admin', permissions: [] },
          expiresAt: new Date(Date.now() + 3600000).toISOString()
        }
      });

      await authService.login({ email: 'admin@example.com', password: 'password' });
      expect(authService.isAuthenticated()).toBe(true);
    });

    it('should return false when session is expired', async () => {
      mockHttpClient.post.mockResolvedValue({
        success: true,
        status: 200,
        data: {
          token: 'mock-jwt-token',
          user: { id: '1', email: 'admin@example.com', name: 'Admin', role: 'admin', permissions: [] },
          expiresAt: new Date(Date.now() - 1000).toISOString() // Expired 1 second ago
        }
      });

      await authService.login({ email: 'admin@example.com', password: 'password' });
      expect(authService.isAuthenticated()).toBe(false);
    });
  });

  describe('getCurrentUser', () => {
    it('should return null when not authenticated', () => {
      expect(authService.getCurrentUser()).toBeNull();
    });

    it('should return user when authenticated', async () => {
      const mockUser = { id: '1', email: 'admin@example.com', name: 'Admin', role: 'admin', permissions: [] };
      mockHttpClient.post.mockResolvedValue({
        success: true,
        status: 200,
        data: {
          token: 'mock-jwt-token',
          user: mockUser,
          expiresAt: new Date(Date.now() + 3600000).toISOString()
        }
      });

      await authService.login({ email: 'admin@example.com', password: 'password' });
      expect(authService.getCurrentUser()).toEqual(mockUser);
    });
  });

  describe('hasPermission', () => {
    beforeEach(async () => {
      mockHttpClient.post.mockResolvedValue({
        success: true,
        status: 200,
        data: {
          token: 'mock-jwt-token',
          user: { 
            id: '1', 
            email: 'admin@example.com', 
            name: 'Admin', 
            role: 'admin', 
            permissions: ['activation_codes:read', 'licenses:write'] 
          },
          expiresAt: new Date(Date.now() + 3600000).toISOString()
        }
      });
      await authService.login({ email: 'admin@example.com', password: 'password' });
    });

    it('should return true for existing permission', () => {
      expect(authService.hasPermission('activation_codes:read')).toBe(true);
      expect(authService.hasPermission('licenses:write')).toBe(true);
    });

    it('should return false for non-existing permission', () => {
      expect(authService.hasPermission('users:delete')).toBe(false);
    });
  });

  describe('refreshSession', () => {
    beforeEach(async () => {
      mockHttpClient.post.mockResolvedValue({
        success: true,
        status: 200,
        data: {
          token: 'original-token',
          user: { id: '1', email: 'admin@example.com', name: 'Admin', role: 'admin', permissions: [] },
          expiresAt: new Date(Date.now() + 3600000).toISOString()
        }
      });
      await authService.login({ email: 'admin@example.com', password: 'password' });
      jest.clearAllMocks();
    });

    it('should refresh session successfully', async () => {
      mockHttpClient.post.mockResolvedValue({
        success: true,
        status: 200,
        data: {
          token: 'new-token',
          expiresAt: new Date(Date.now() + 3600000).toISOString()
        }
      });

      await authService.refreshSession();

      expect(mockHttpClient.post).toHaveBeenCalledWith('/api/auth/refresh', {}, {
        'Authorization': 'Bearer original-token'
      });
      expect(authService.getAuthToken()).toBe('new-token');
    });

    it('should logout on refresh failure', async () => {
      mockHttpClient.post.mockResolvedValue({
        success: false,
        status: 401,
        error: 'Token expired'
      });

      await expect(authService.refreshSession()).rejects.toThrow();
      expect(authService.isAuthenticated()).toBe(false);
    });
  });

  describe('session persistence', () => {
    it('should load stored session on initialization', () => {
      const storedSession = {
        token: 'stored-token',
        user: { id: '1', email: 'admin@example.com', name: 'Admin', role: 'admin', permissions: [] },
        expiresAt: new Date(Date.now() + 3600000).toISOString()
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify(storedSession));

      const newAuthService = new AuthService('http://localhost:3000');
      expect(newAuthService.isAuthenticated()).toBe(true);
      expect(newAuthService.getAuthToken()).toBe('stored-token');
    });

    it('should clear expired stored session', () => {
      const expiredSession = {
        token: 'expired-token',
        user: { id: '1', email: 'admin@example.com', name: 'Admin', role: 'admin', permissions: [] },
        expiresAt: new Date(Date.now() - 1000).toISOString() // Expired
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify(expiredSession));

      const newAuthService = new AuthService('http://localhost:3000');
      expect(newAuthService.isAuthenticated()).toBe(false);
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('dashboard_session');
    });
  });
});
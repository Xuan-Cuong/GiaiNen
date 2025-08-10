import { AuthGuard } from '../auth-guard';
import { AuthService } from '../../auth/auth.service';
import { RoleGuard } from '../../auth/role-guard';

// Mock dependencies
jest.mock('../../auth/auth.service');
jest.mock('../../auth/role-guard');
jest.mock('../login-form');

const MockedAuthService = AuthService as jest.MockedClass<typeof AuthService>;
const MockedRoleGuard = RoleGuard as jest.MockedClass<typeof RoleGuard>;

describe('AuthGuard', () => {
  let authGuard: AuthGuard;
  let mockAuthService: jest.Mocked<AuthService>;
  let mockRoleGuard: jest.Mocked<RoleGuard>;
  let mockElement: HTMLElement;

  beforeEach(() => {
    mockAuthService = {
      isAuthenticated: jest.fn(),
      getCurrentUser: jest.fn(),
      login: jest.fn(),
      logout: jest.fn(),
      getAuthToken: jest.fn(),
      hasPermission: jest.fn(),
      hasRole: jest.fn(),
      refreshSession: jest.fn(),
    } as any;

    mockRoleGuard = {
      canAccess: jest.fn(),
      canAccessRole: jest.fn(),
      requirePermission: jest.fn(),
      requireRole: jest.fn(),
      getAccessibleFeatures: jest.fn(),
    } as any;

    MockedRoleGuard.mockImplementation(() => mockRoleGuard);

    mockElement = {
      innerHTML: '',
      appendChild: jest.fn(),
      querySelector: jest.fn(),
      addEventListener: jest.fn()
    } as any;

    authGuard = new AuthGuard(mockAuthService);
  });

  describe('canAccess', () => {
    it('should return false when user is not authenticated', () => {
      mockAuthService.isAuthenticated.mockReturnValue(false);

      const result = authGuard.canAccess();
      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('Not authenticated');
    });

    it('should return false when user lacks required role', () => {
      mockAuthService.isAuthenticated.mockReturnValue(true);
      mockRoleGuard.canAccessRole.mockReturnValue(false);

      const guardWithRole = new AuthGuard(mockAuthService, { requiredRole: 'admin' });
      const result = guardWithRole.canAccess();
      
      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('Insufficient role. Required: admin');
    });

    it('should return false when user lacks required permission', () => {
      mockAuthService.isAuthenticated.mockReturnValue(true);
      mockRoleGuard.canAccess.mockReturnValue(false);

      const guardWithPermission = new AuthGuard(mockAuthService, { 
        requiredPermissions: ['activation_codes:write'] 
      });
      const result = guardWithPermission.canAccess();
      
      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('Missing permission: activation_codes:write');
    });

    it('should return true when user has all required access', () => {
      mockAuthService.isAuthenticated.mockReturnValue(true);
      mockRoleGuard.canAccessRole.mockReturnValue(true);
      mockRoleGuard.canAccess.mockReturnValue(true);

      const guardWithRequirements = new AuthGuard(mockAuthService, { 
        requiredRole: 'manager',
        requiredPermissions: ['activation_codes:read'] 
      });
      const result = guardWithRequirements.canAccess();
      
      expect(result.allowed).toBe(true);
      expect(result.reason).toBeUndefined();
    });
  });

  describe('guard', () => {
    it('should return true and not modify element when access is allowed', () => {
      mockAuthService.isAuthenticated.mockReturnValue(true);

      const result = authGuard.guard(mockElement);
      
      expect(result).toBe(true);
      expect(mockElement.innerHTML).toBe('');
    });

    it('should return false and show login form when not authenticated', () => {
      mockAuthService.isAuthenticated.mockReturnValue(false);

      const result = authGuard.guard(mockElement);
      
      expect(result).toBe(false);
      expect(mockElement.innerHTML).toBe('');
      expect(mockElement.appendChild).toHaveBeenCalled();
    });

    it('should return false and show access denied when authenticated but insufficient permissions', () => {
      mockAuthService.isAuthenticated.mockReturnValue(true);
      mockRoleGuard.canAccess.mockReturnValue(false);

      const guardWithPermission = new AuthGuard(mockAuthService, { 
        requiredPermissions: ['users:write'] 
      });
      const result = guardWithPermission.guard(mockElement);
      
      expect(result).toBe(false);
      expect(mockElement.innerHTML).toBe('');
      expect(mockElement.appendChild).toHaveBeenCalled();
    });

    it('should call onUnauthorized callback when access is denied', () => {
      const onUnauthorized = jest.fn();
      mockAuthService.isAuthenticated.mockReturnValue(false);

      const guardWithCallback = new AuthGuard(mockAuthService, { onUnauthorized });
      guardWithCallback.guard(mockElement);
      
      expect(onUnauthorized).toHaveBeenCalledWith('Not authenticated');
    });
  });

  describe('static factory methods', () => {
    it('should create permission guard', () => {
      const guard = AuthGuard.createPermissionGuard(mockAuthService, ['activation_codes:read']);
      expect(guard).toBeInstanceOf(AuthGuard);
    });

    it('should create role guard', () => {
      const guard = AuthGuard.createRoleGuard(mockAuthService, 'admin');
      expect(guard).toBeInstanceOf(AuthGuard);
    });
  });
});
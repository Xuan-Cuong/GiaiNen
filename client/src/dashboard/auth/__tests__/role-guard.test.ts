import { RoleGuard, Permission, Role } from '../role-guard';
import { AuthService } from '../auth.service';

// Mock AuthService
jest.mock('../auth.service');
const MockedAuthService = AuthService as jest.MockedClass<typeof AuthService>;

describe('RoleGuard', () => {
  let roleGuard: RoleGuard;
  let mockAuthService: jest.Mocked<AuthService>;

  beforeEach(() => {
    mockAuthService = {
      isAuthenticated: jest.fn(),
      hasPermission: jest.fn(),
      getCurrentUser: jest.fn(),
      login: jest.fn(),
      logout: jest.fn(),
      getAuthToken: jest.fn(),
      hasRole: jest.fn(),
      refreshSession: jest.fn(),
    } as any;

    roleGuard = new RoleGuard(mockAuthService);
  });

  describe('canAccess', () => {
    it('should return false when user is not authenticated', () => {
      mockAuthService.isAuthenticated.mockReturnValue(false);

      expect(roleGuard.canAccess('activation_codes:read')).toBe(false);
    });

    it('should return true when user has required permission', () => {
      mockAuthService.isAuthenticated.mockReturnValue(true);
      mockAuthService.hasPermission.mockReturnValue(true);

      expect(roleGuard.canAccess('activation_codes:read')).toBe(true);
      expect(mockAuthService.hasPermission).toHaveBeenCalledWith('activation_codes:read');
    });

    it('should return false when user lacks required permission', () => {
      mockAuthService.isAuthenticated.mockReturnValue(true);
      mockAuthService.hasPermission.mockReturnValue(false);

      expect(roleGuard.canAccess('activation_codes:write')).toBe(false);
    });
  });

  describe('canAccessRole', () => {
    it('should return false when user is not authenticated', () => {
      mockAuthService.isAuthenticated.mockReturnValue(false);

      expect(roleGuard.canAccessRole('admin')).toBe(false);
    });

    it('should return false when user is null', () => {
      mockAuthService.isAuthenticated.mockReturnValue(true);
      mockAuthService.getCurrentUser.mockReturnValue(null);

      expect(roleGuard.canAccessRole('admin')).toBe(false);
    });

    it('should allow admin to access all roles', () => {
      mockAuthService.isAuthenticated.mockReturnValue(true);
      mockAuthService.getCurrentUser.mockReturnValue({
        id: '1',
        email: 'admin@example.com',
        name: 'Admin',
        role: 'admin',
        permissions: []
      });

      expect(roleGuard.canAccessRole('admin')).toBe(true);
      expect(roleGuard.canAccessRole('manager')).toBe(true);
      expect(roleGuard.canAccessRole('viewer')).toBe(true);
    });

    it('should allow manager to access manager and viewer roles', () => {
      mockAuthService.isAuthenticated.mockReturnValue(true);
      mockAuthService.getCurrentUser.mockReturnValue({
        id: '1',
        email: 'manager@example.com',
        name: 'Manager',
        role: 'manager',
        permissions: []
      });

      expect(roleGuard.canAccessRole('admin')).toBe(false);
      expect(roleGuard.canAccessRole('manager')).toBe(true);
      expect(roleGuard.canAccessRole('viewer')).toBe(true);
    });

    it('should allow viewer to access only viewer role', () => {
      mockAuthService.isAuthenticated.mockReturnValue(true);
      mockAuthService.getCurrentUser.mockReturnValue({
        id: '1',
        email: 'viewer@example.com',
        name: 'Viewer',
        role: 'viewer',
        permissions: []
      });

      expect(roleGuard.canAccessRole('admin')).toBe(false);
      expect(roleGuard.canAccessRole('manager')).toBe(false);
      expect(roleGuard.canAccessRole('viewer')).toBe(true);
    });
  });

  describe('requirePermission', () => {
    it('should not throw when user has permission', () => {
      mockAuthService.isAuthenticated.mockReturnValue(true);
      mockAuthService.hasPermission.mockReturnValue(true);

      expect(() => {
        roleGuard.requirePermission('activation_codes:read');
      }).not.toThrow();
    });

    it('should throw when user lacks permission', () => {
      mockAuthService.isAuthenticated.mockReturnValue(true);
      mockAuthService.hasPermission.mockReturnValue(false);

      expect(() => {
        roleGuard.requirePermission('activation_codes:write');
      }).toThrow('Access denied. Required permission: activation_codes:write');
    });

    it('should throw when user is not authenticated', () => {
      mockAuthService.isAuthenticated.mockReturnValue(false);

      expect(() => {
        roleGuard.requirePermission('activation_codes:read');
      }).toThrow('Access denied. Required permission: activation_codes:read');
    });
  });

  describe('requireRole', () => {
    it('should not throw when user has sufficient role', () => {
      mockAuthService.isAuthenticated.mockReturnValue(true);
      mockAuthService.getCurrentUser.mockReturnValue({
        id: '1',
        email: 'admin@example.com',
        name: 'Admin',
        role: 'admin',
        permissions: []
      });

      expect(() => {
        roleGuard.requireRole('manager');
      }).not.toThrow();
    });

    it('should throw when user has insufficient role', () => {
      mockAuthService.isAuthenticated.mockReturnValue(true);
      mockAuthService.getCurrentUser.mockReturnValue({
        id: '1',
        email: 'viewer@example.com',
        name: 'Viewer',
        role: 'viewer',
        permissions: []
      });

      expect(() => {
        roleGuard.requireRole('admin');
      }).toThrow('Access denied. Required role: admin or higher');
    });
  });

  describe('getAccessibleFeatures', () => {
    it('should return empty array when user is not authenticated', () => {
      mockAuthService.getCurrentUser.mockReturnValue(null);

      expect(roleGuard.getAccessibleFeatures()).toEqual([]);
    });

    it('should return features based on permissions', () => {
      mockAuthService.getCurrentUser.mockReturnValue({
        id: '1',
        email: 'user@example.com',
        name: 'User',
        role: 'manager',
        permissions: []
      });

      mockAuthService.isAuthenticated.mockReturnValue(true);
      mockAuthService.hasPermission
        .mockReturnValueOnce(true)  // activation_codes:read
        .mockReturnValueOnce(true)  // licenses:read
        .mockReturnValueOnce(true)  // analytics:read
        .mockReturnValueOnce(false); // users:read

      const features = roleGuard.getAccessibleFeatures();
      expect(features).toEqual(['activation-codes', 'licenses', 'analytics']);
    });
  });

  describe('getDefaultPermissions', () => {
    it('should return admin permissions for admin role', () => {
      const permissions = RoleGuard.getDefaultPermissions('admin');
      expect(permissions).toContain('activation_codes:read');
      expect(permissions).toContain('activation_codes:write');
      expect(permissions).toContain('activation_codes:delete');
      expect(permissions).toContain('licenses:read');
      expect(permissions).toContain('licenses:write');
      expect(permissions).toContain('licenses:revoke');
      expect(permissions).toContain('analytics:read');
      expect(permissions).toContain('users:read');
      expect(permissions).toContain('users:write');
    });

    it('should return manager permissions for manager role', () => {
      const permissions = RoleGuard.getDefaultPermissions('manager');
      expect(permissions).toContain('activation_codes:read');
      expect(permissions).toContain('activation_codes:write');
      expect(permissions).toContain('licenses:read');
      expect(permissions).toContain('licenses:revoke');
      expect(permissions).toContain('analytics:read');
      expect(permissions).not.toContain('activation_codes:delete');
      expect(permissions).not.toContain('users:read');
      expect(permissions).not.toContain('users:write');
    });

    it('should return viewer permissions for viewer role', () => {
      const permissions = RoleGuard.getDefaultPermissions('viewer');
      expect(permissions).toContain('activation_codes:read');
      expect(permissions).toContain('licenses:read');
      expect(permissions).toContain('analytics:read');
      expect(permissions).not.toContain('activation_codes:write');
      expect(permissions).not.toContain('licenses:write');
      expect(permissions).not.toContain('licenses:revoke');
    });

    it('should return empty array for unknown role', () => {
      const permissions = RoleGuard.getDefaultPermissions('unknown' as Role);
      expect(permissions).toEqual([]);
    });
  });
});
import { AuthService } from './auth.service';

export type Permission = 
  | 'activation_codes:read'
  | 'activation_codes:write'
  | 'activation_codes:delete'
  | 'licenses:read'
  | 'licenses:write'
  | 'licenses:revoke'
  | 'analytics:read'
  | 'users:read'
  | 'users:write';

export type Role = 'admin' | 'manager' | 'viewer';

export class RoleGuard {
  private authService: AuthService;

  constructor(authService: AuthService) {
    this.authService = authService;
  }

  canAccess(requiredPermission: Permission): boolean {
    if (!this.authService.isAuthenticated()) {
      return false;
    }

    return this.authService.hasPermission(requiredPermission);
  }

  canAccessRole(requiredRole: Role): boolean {
    if (!this.authService.isAuthenticated()) {
      return false;
    }

    const user = this.authService.getCurrentUser();
    if (!user) return false;

    // Role hierarchy: admin > manager > viewer
    const roleHierarchy: Record<Role, number> = {
      'viewer': 1,
      'manager': 2,
      'admin': 3
    };

    const userLevel = roleHierarchy[user.role];
    const requiredLevel = roleHierarchy[requiredRole];

    return userLevel >= requiredLevel;
  }

  requirePermission(permission: Permission): void {
    if (!this.canAccess(permission)) {
      throw new Error(`Access denied. Required permission: ${permission}`);
    }
  }

  requireRole(role: Role): void {
    if (!this.canAccessRole(role)) {
      throw new Error(`Access denied. Required role: ${role} or higher`);
    }
  }

  getAccessibleFeatures(): string[] {
    const user = this.authService.getCurrentUser();
    if (!user) return [];

    const features: string[] = [];

    // Check feature access based on permissions
    if (this.canAccess('activation_codes:read')) {
      features.push('activation-codes');
    }

    if (this.canAccess('licenses:read')) {
      features.push('licenses');
    }

    if (this.canAccess('analytics:read')) {
      features.push('analytics');
    }

    if (this.canAccess('users:read')) {
      features.push('user-management');
    }

    return features;
  }

  static getDefaultPermissions(role: Role): Permission[] {
    switch (role) {
      case 'admin':
        return [
          'activation_codes:read',
          'activation_codes:write',
          'activation_codes:delete',
          'licenses:read',
          'licenses:write',
          'licenses:revoke',
          'analytics:read',
          'users:read',
          'users:write'
        ];
      
      case 'manager':
        return [
          'activation_codes:read',
          'activation_codes:write',
          'licenses:read',
          'licenses:revoke',
          'analytics:read'
        ];
      
      case 'viewer':
        return [
          'activation_codes:read',
          'licenses:read',
          'analytics:read'
        ];
      
      default:
        return [];
    }
  }
}
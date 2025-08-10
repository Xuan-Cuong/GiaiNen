import { AuthService } from '../auth/auth.service';
import { RoleGuard, Permission, Role } from '../auth/role-guard';
import { LoginForm } from './login-form';

export interface AuthGuardConfig {
  requiredPermissions?: Permission[];
  requiredRole?: Role;
  redirectUrl?: string;
  onUnauthorized?: (reason: string) => void;
}

export class AuthGuard {
  private authService: AuthService;
  private roleGuard: RoleGuard;
  private config: AuthGuardConfig;

  constructor(authService: AuthService, config: AuthGuardConfig = {}) {
    this.authService = authService;
    this.roleGuard = new RoleGuard(authService);
    this.config = config;
  }

  public canAccess(): { allowed: boolean; reason?: string } {
    // Check if user is authenticated
    if (!this.authService.isAuthenticated()) {
      return { allowed: false, reason: 'Not authenticated' };
    }

    // Check role requirement
    if (this.config.requiredRole && !this.roleGuard.canAccessRole(this.config.requiredRole)) {
      return { allowed: false, reason: `Insufficient role. Required: ${this.config.requiredRole}` };
    }

    // Check permission requirements
    if (this.config.requiredPermissions) {
      for (const permission of this.config.requiredPermissions) {
        if (!this.roleGuard.canAccess(permission)) {
          return { allowed: false, reason: `Missing permission: ${permission}` };
        }
      }
    }

    return { allowed: true };
  }

  public guard(element: HTMLElement): boolean {
    const access = this.canAccess();
    
    if (!access.allowed) {
      this.handleUnauthorized(element, access.reason || 'Access denied');
      return false;
    }

    return true;
  }

  private handleUnauthorized(element: HTMLElement, reason: string): void {
    // Clear the element content
    element.innerHTML = '';

    if (!this.authService.isAuthenticated()) {
      // Show login form
      this.showLoginForm(element);
    } else {
      // Show access denied message
      this.showAccessDenied(element, reason);
    }

    this.config.onUnauthorized?.(reason);
  }

  private showLoginForm(element: HTMLElement): void {
    const loginForm = new LoginForm(this.authService, {
      onSuccess: () => {
        // Reload the page or re-render the protected content
        window.location.reload();
      },
      onError: (error) => {
        console.error('Login error:', error);
      },
      redirectUrl: this.config.redirectUrl
    });

    loginForm.render(element);
  }

  private showAccessDenied(element: HTMLElement, reason: string): void {
    const accessDeniedDiv = document.createElement('div');
    accessDeniedDiv.className = 'access-denied';
    accessDeniedDiv.innerHTML = `
      <div class="access-denied-container">
        <div class="access-denied-icon">
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>
          </svg>
        </div>
        <h2>Access Denied</h2>
        <p>${reason}</p>
        <div class="access-denied-actions">
          <button class="btn-secondary" onclick="history.back()">Go Back</button>
          <button class="btn-primary" onclick="window.location.href='/dashboard'">Dashboard</button>
        </div>
      </div>
    `;

    this.addAccessDeniedStyles();
    element.appendChild(accessDeniedDiv);
  }

  private addAccessDeniedStyles(): void {
    if (document.getElementById('access-denied-styles')) return;

    const styles = document.createElement('style');
    styles.id = 'access-denied-styles';
    styles.textContent = `
      .access-denied {
        display: flex;
        justify-content: center;
        align-items: center;
        min-height: 60vh;
        padding: 2rem;
      }

      .access-denied-container {
        text-align: center;
        max-width: 400px;
      }

      .access-denied-icon {
        color: #e74c3c;
        margin-bottom: 1rem;
      }

      .access-denied h2 {
        color: #333;
        margin-bottom: 1rem;
        font-size: 1.5rem;
      }

      .access-denied p {
        color: #666;
        margin-bottom: 2rem;
        line-height: 1.5;
      }

      .access-denied-actions {
        display: flex;
        gap: 1rem;
        justify-content: center;
      }

      .btn-primary, .btn-secondary {
        padding: 0.75rem 1.5rem;
        border: none;
        border-radius: 4px;
        font-size: 0.9rem;
        font-weight: 500;
        cursor: pointer;
        transition: background-color 0.2s;
        text-decoration: none;
        display: inline-block;
      }

      .btn-primary {
        background: #667eea;
        color: white;
      }

      .btn-primary:hover {
        background: #5a6fd8;
      }

      .btn-secondary {
        background: #f8f9fa;
        color: #333;
        border: 1px solid #ddd;
      }

      .btn-secondary:hover {
        background: #e9ecef;
      }
    `;

    document.head.appendChild(styles);
  }

  public static createPermissionGuard(authService: AuthService, permissions: Permission[]): AuthGuard {
    return new AuthGuard(authService, { requiredPermissions: permissions });
  }

  public static createRoleGuard(authService: AuthService, role: Role): AuthGuard {
    return new AuthGuard(authService, { requiredRole: role });
  }
}
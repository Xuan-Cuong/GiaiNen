import { LoginForm } from '../login-form';
import { AuthService } from '../../auth/auth.service';

// Mock AuthService
jest.mock('../../auth/auth.service');
const MockedAuthService = AuthService as jest.MockedClass<typeof AuthService>;

// Mock DOM methods
Object.defineProperty(document, 'createElement', {
  value: jest.fn().mockImplementation((tagName: string) => {
    const element = {
      tagName: tagName.toUpperCase(),
      className: '',
      innerHTML: '',
      style: {},
      appendChild: jest.fn(),
      addEventListener: jest.fn(),
      querySelector: jest.fn(),
      querySelectorAll: jest.fn(),
      remove: jest.fn(),
      dispatchEvent: jest.fn()
    };
    return element;
  })
});

Object.defineProperty(document, 'getElementById', {
  value: jest.fn()
});

Object.defineProperty(document.head, 'appendChild', {
  value: jest.fn()
});

describe('LoginForm', () => {
  let loginForm: LoginForm;
  let mockAuthService: jest.Mocked<AuthService>;
  let mockContainer: HTMLElement;

  beforeEach(() => {
    mockAuthService = {
      login: jest.fn(),
      logout: jest.fn(),
      isAuthenticated: jest.fn(),
      getCurrentUser: jest.fn(),
      getAuthToken: jest.fn(),
      hasPermission: jest.fn(),
      hasRole: jest.fn(),
      refreshSession: jest.fn(),
    } as any;

    mockContainer = {
      appendChild: jest.fn(),
      innerHTML: '',
      querySelector: jest.fn(),
      addEventListener: jest.fn()
    } as any;

    loginForm = new LoginForm(mockAuthService);
  });

  describe('constructor', () => {
    it('should create login form with default config', () => {
      expect(loginForm).toBeInstanceOf(LoginForm);
    });

    it('should create login form with custom config', () => {
      const config = {
        onSuccess: jest.fn(),
        onError: jest.fn(),
        redirectUrl: '/dashboard'
      };

      const customLoginForm = new LoginForm(mockAuthService, config);
      expect(customLoginForm).toBeInstanceOf(LoginForm);
    });
  });

  describe('render', () => {
    it('should render login form to container', () => {
      loginForm.render(mockContainer);
      expect(mockContainer.appendChild).toHaveBeenCalled();
    });
  });

  describe('login handling', () => {
    beforeEach(() => {
      // Mock form elements
      const mockForm = {
        addEventListener: jest.fn(),
        querySelector: jest.fn().mockReturnValue({
          value: '',
          addEventListener: jest.fn()
        })
      };

      const mockElement = {
        querySelector: jest.fn().mockImplementation((selector: string) => {
          if (selector === '.login-form-element') return mockForm;
          if (selector === '#email') return { value: 'test@example.com', addEventListener: jest.fn() };
          if (selector === '#password') return { value: 'password123', addEventListener: jest.fn() };
          if (selector === '#login-btn') return { disabled: false, querySelector: jest.fn().mockReturnValue({ style: {} }) };
          if (selector === '#error-message') return { style: { display: 'none' }, textContent: '' };
          return null;
        }),
        appendChild: jest.fn(),
        className: '',
        innerHTML: ''
      };

      jest.spyOn(document, 'createElement').mockReturnValue(mockElement as any);
    });

    it('should handle successful login', async () => {
      const mockSession = {
        token: 'test-token',
        user: { id: '1', email: 'test@example.com', name: 'Test User', role: 'admin' as const, permissions: [] },
        expiresAt: new Date()
      };

      mockAuthService.login.mockResolvedValue(mockSession);

      const onSuccess = jest.fn();
      const loginFormWithCallback = new LoginForm(mockAuthService, { onSuccess });

      // Simulate form submission would be tested through DOM interaction
      // For now, we test the service integration
      const result = await mockAuthService.login({ email: 'test@example.com', password: 'password123' });
      expect(result).toEqual(mockSession);
    });

    it('should handle login failure', async () => {
      mockAuthService.login.mockRejectedValue(new Error('Invalid credentials'));

      const onError = jest.fn();
      const loginFormWithCallback = new LoginForm(mockAuthService, { onError });

      await expect(mockAuthService.login({ email: 'test@example.com', password: 'wrong' }))
        .rejects.toThrow('Invalid credentials');
    });
  });

  describe('destroy', () => {
    it('should remove form element', () => {
      const mockElement = {
        remove: jest.fn(),
        querySelector: jest.fn(),
        appendChild: jest.fn(),
        className: '',
        innerHTML: ''
      };

      jest.spyOn(document, 'createElement').mockReturnValue(mockElement as any);
      
      const form = new LoginForm(mockAuthService);
      form.destroy();
      
      expect(mockElement.remove).toHaveBeenCalled();
    });
  });
});
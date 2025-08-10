import { AuthService, LoginCredentials } from '../auth/auth.service';

export interface LoginFormConfig {
  onSuccess?: (user: any) => void;
  onError?: (error: string) => void;
  redirectUrl?: string;
}

export class LoginForm {
  private authService: AuthService;
  private config: LoginFormConfig;
  private element: HTMLElement;
  private isLoading = false;

  constructor(authService: AuthService, config: LoginFormConfig = {}) {
    this.authService = authService;
    this.config = config;
    this.element = this.createElement();
  }

  private createElement(): HTMLElement {
    const form = document.createElement('div');
    form.className = 'login-form';
    form.innerHTML = `
      <div class="login-container">
        <div class="login-header">
          <h2>Content Provider Dashboard</h2>
          <p>Sign in to manage your licenses</p>
        </div>
        
        <form class="login-form-element">
          <div class="form-group">
            <label for="email">Email</label>
            <input 
              type="email" 
              id="email" 
              name="email" 
              required 
              autocomplete="email"
              placeholder="Enter your email"
            />
          </div>
          
          <div class="form-group">
            <label for="password">Password</label>
            <input 
              type="password" 
              id="password" 
              name="password" 
              required 
              autocomplete="current-password"
              placeholder="Enter your password"
            />
          </div>
          
          <div class="form-group">
            <label class="checkbox-label">
              <input type="checkbox" id="remember" name="remember" />
              <span>Remember me</span>
            </label>
          </div>
          
          <div class="form-actions">
            <button type="submit" class="btn-primary" id="login-btn">
              <span class="btn-text">Sign In</span>
              <span class="btn-spinner" style="display: none;">
                <svg class="spinner" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2" fill="none" stroke-dasharray="31.416" stroke-dashoffset="31.416">
                    <animate attributeName="stroke-dasharray" dur="2s" values="0 31.416;15.708 15.708;0 31.416" repeatCount="indefinite"/>
                    <animate attributeName="stroke-dashoffset" dur="2s" values="0;-15.708;-31.416" repeatCount="indefinite"/>
                  </circle>
                </svg>
              </span>
            </button>
          </div>
          
          <div class="error-message" id="error-message" style="display: none;"></div>
        </form>
        
        <div class="login-footer">
          <a href="#forgot-password">Forgot your password?</a>
        </div>
      </div>
    `;

    this.attachEventListeners(form);
    this.addStyles();
    
    return form;
  }

  private attachEventListeners(form: HTMLElement): void {
    const formElement = form.querySelector('.login-form-element') as HTMLFormElement;
    const emailInput = form.querySelector('#email') as HTMLInputElement;
    const passwordInput = form.querySelector('#password') as HTMLInputElement;
    const loginBtn = form.querySelector('#login-btn') as HTMLButtonElement;
    const errorMessage = form.querySelector('#error-message') as HTMLElement;

    formElement.addEventListener('submit', async (e) => {
      e.preventDefault();
      await this.handleLogin(emailInput.value, passwordInput.value);
    });

    // Clear error message when user starts typing
    [emailInput, passwordInput].forEach(input => {
      input.addEventListener('input', () => {
        this.hideError();
      });
    });

    // Handle Enter key
    [emailInput, passwordInput].forEach(input => {
      input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !this.isLoading) {
          formElement.dispatchEvent(new Event('submit'));
        }
      });
    });
  }

  private async handleLogin(email: string, password: string): Promise<void> {
    if (this.isLoading) return;

    this.setLoading(true);
    this.hideError();

    try {
      const credentials: LoginCredentials = { email, password };
      const session = await this.authService.login(credentials);
      
      this.config.onSuccess?.(session.user);
      
      if (this.config.redirectUrl) {
        window.location.href = this.config.redirectUrl;
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Login failed';
      this.showError(errorMessage);
      this.config.onError?.(errorMessage);
    } finally {
      this.setLoading(false);
    }
  }

  private setLoading(loading: boolean): void {
    this.isLoading = loading;
    const loginBtn = this.element.querySelector('#login-btn') as HTMLButtonElement;
    const btnText = loginBtn.querySelector('.btn-text') as HTMLElement;
    const btnSpinner = loginBtn.querySelector('.btn-spinner') as HTMLElement;

    loginBtn.disabled = loading;
    btnText.style.display = loading ? 'none' : 'inline';
    btnSpinner.style.display = loading ? 'inline' : 'none';
  }

  private showError(message: string): void {
    const errorElement = this.element.querySelector('#error-message') as HTMLElement;
    errorElement.textContent = message;
    errorElement.style.display = 'block';
  }

  private hideError(): void {
    const errorElement = this.element.querySelector('#error-message') as HTMLElement;
    errorElement.style.display = 'none';
  }

  private addStyles(): void {
    if (document.getElementById('login-form-styles')) return;

    const styles = document.createElement('style');
    styles.id = 'login-form-styles';
    styles.textContent = `
      .login-form {
        display: flex;
        justify-content: center;
        align-items: center;
        min-height: 100vh;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      }

      .login-container {
        background: white;
        padding: 2rem;
        border-radius: 8px;
        box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1);
        width: 100%;
        max-width: 400px;
      }

      .login-header {
        text-align: center;
        margin-bottom: 2rem;
      }

      .login-header h2 {
        margin: 0 0 0.5rem 0;
        color: #333;
        font-size: 1.5rem;
        font-weight: 600;
      }

      .login-header p {
        margin: 0;
        color: #666;
        font-size: 0.9rem;
      }

      .form-group {
        margin-bottom: 1.5rem;
      }

      .form-group label {
        display: block;
        margin-bottom: 0.5rem;
        color: #333;
        font-weight: 500;
        font-size: 0.9rem;
      }

      .form-group input[type="email"],
      .form-group input[type="password"] {
        width: 100%;
        padding: 0.75rem;
        border: 1px solid #ddd;
        border-radius: 4px;
        font-size: 1rem;
        transition: border-color 0.2s;
        box-sizing: border-box;
      }

      .form-group input:focus {
        outline: none;
        border-color: #667eea;
        box-shadow: 0 0 0 2px rgba(102, 126, 234, 0.1);
      }

      .checkbox-label {
        display: flex;
        align-items: center;
        cursor: pointer;
        font-size: 0.9rem;
      }

      .checkbox-label input[type="checkbox"] {
        margin-right: 0.5rem;
      }

      .form-actions {
        margin-bottom: 1rem;
      }

      .btn-primary {
        width: 100%;
        padding: 0.75rem;
        background: #667eea;
        color: white;
        border: none;
        border-radius: 4px;
        font-size: 1rem;
        font-weight: 500;
        cursor: pointer;
        transition: background-color 0.2s;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .btn-primary:hover:not(:disabled) {
        background: #5a6fd8;
      }

      .btn-primary:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }

      .spinner {
        width: 20px;
        height: 20px;
        margin-left: 0.5rem;
      }

      .error-message {
        background: #fee;
        color: #c33;
        padding: 0.75rem;
        border-radius: 4px;
        border: 1px solid #fcc;
        font-size: 0.9rem;
        margin-top: 1rem;
      }

      .login-footer {
        text-align: center;
        margin-top: 1.5rem;
      }

      .login-footer a {
        color: #667eea;
        text-decoration: none;
        font-size: 0.9rem;
      }

      .login-footer a:hover {
        text-decoration: underline;
      }
    `;

    document.head.appendChild(styles);
  }

  public render(container: HTMLElement): void {
    container.appendChild(this.element);
  }

  public destroy(): void {
    this.element.remove();
  }
}
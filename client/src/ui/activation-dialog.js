"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ActivationDialog = void 0;
class ActivationDialog {
    constructor(options = {}) {
        this.dialogElement = null;
        this.overlayElement = null;
        this.options = {
            title: options.title || 'License Activation',
            message: options.message || 'Please enter your activation code to continue:',
            placeholder: options.placeholder || 'Enter activation code...',
            submitText: options.submitText || 'Activate',
            cancelText: options.cancelText || 'Cancel',
            theme: options.theme || 'light',
            position: options.position || 'center',
            showProgress: options.showProgress !== false,
            allowClose: options.allowClose !== false
        };
    }
    /**
     * Shows the activation dialog
     * Requirements: 2.1, 2.2, 2.3
     */
    show() {
        return new Promise((resolve) => {
            this.createDialog();
            this.setupEventHandlers(resolve);
            this.showDialog();
        });
    }
    /**
     * Hides the activation dialog
     */
    hide() {
        if (this.dialogElement) {
            this.hideDialog();
            this.removeDialog();
        }
    }
    /**
     * Sets the submit handler
     */
    onSubmitHandler(handler) {
        this.onSubmit = handler;
    }
    /**
     * Sets the cancel handler
     */
    onCancelHandler(handler) {
        this.onCancel = handler;
    }
    /**
     * Shows progress indicator
     */
    showProgress(message = 'Activating...') {
        const progressElement = this.dialogElement?.querySelector('.activation-progress');
        const messageElement = this.dialogElement?.querySelector('.progress-message');
        if (progressElement && messageElement) {
            messageElement.textContent = message;
            progressElement.style.display = 'block';
        }
        // Disable form elements
        this.setFormEnabled(false);
    }
    /**
     * Hides progress indicator
     */
    hideProgress() {
        const progressElement = this.dialogElement?.querySelector('.activation-progress');
        if (progressElement) {
            progressElement.style.display = 'none';
        }
        // Re-enable form elements
        this.setFormEnabled(true);
    }
    /**
     * Shows error message
     */
    showError(message) {
        const errorElement = this.dialogElement?.querySelector('.activation-error');
        if (errorElement) {
            errorElement.textContent = message;
            errorElement.style.display = 'block';
        }
    }
    /**
     * Hides error message
     */
    hideError() {
        const errorElement = this.dialogElement?.querySelector('.activation-error');
        if (errorElement) {
            errorElement.style.display = 'none';
        }
    }
    createDialog() {
        // Create overlay
        this.overlayElement = document.createElement('div');
        this.overlayElement.className = `activation-overlay activation-theme-${this.options.theme}`;
        // Create dialog
        this.dialogElement = document.createElement('div');
        this.dialogElement.className = `activation-dialog activation-position-${this.options.position}`;
        this.dialogElement.innerHTML = `
      <div class="activation-header">
        <h3 class="activation-title">${this.options.title}</h3>
        ${this.options.allowClose ? '<button class="activation-close" type="button">&times;</button>' : ''}
      </div>
      
      <div class="activation-body">
        <p class="activation-message">${this.options.message}</p>
        
        <form class="activation-form">
          <div class="activation-input-group">
            <input 
              type="text" 
              class="activation-input" 
              placeholder="${this.options.placeholder}"
              autocomplete="off"
              spellcheck="false"
            />
          </div>
          
          <div class="activation-error" style="display: none;"></div>
          
          <div class="activation-progress" style="display: none;">
            <div class="progress-spinner"></div>
            <span class="progress-message">Activating...</span>
          </div>
          
          <div class="activation-buttons">
            <button type="submit" class="activation-submit">${this.options.submitText}</button>
            <button type="button" class="activation-cancel">${this.options.cancelText}</button>
          </div>
        </form>
      </div>
    `;
        this.overlayElement.appendChild(this.dialogElement);
        this.applyStyles();
    }
    setupEventHandlers(resolve) {
        if (!this.dialogElement || !this.overlayElement)
            return;
        const form = this.dialogElement.querySelector('.activation-form');
        const input = this.dialogElement.querySelector('.activation-input');
        const submitButton = this.dialogElement.querySelector('.activation-submit');
        const cancelButton = this.dialogElement.querySelector('.activation-cancel');
        const closeButton = this.dialogElement.querySelector('.activation-close');
        // Form submission
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const code = input.value.trim();
            if (!code) {
                this.showError('Please enter an activation code');
                return;
            }
            this.hideError();
            if (this.onSubmit) {
                this.showProgress();
                try {
                    const success = await this.onSubmit(code);
                    this.hideProgress();
                    if (success) {
                        resolve({ success: true, activationCode: code });
                        this.hide();
                    }
                    else {
                        this.showError('Invalid activation code. Please try again.');
                    }
                }
                catch (error) {
                    this.hideProgress();
                    this.showError(error instanceof Error ? error.message : 'Activation failed');
                }
            }
            else {
                resolve({ success: true, activationCode: code });
                this.hide();
            }
        });
        // Cancel button
        cancelButton.addEventListener('click', () => {
            if (this.onCancel) {
                this.onCancel();
            }
            resolve({ success: false, cancelled: true });
            this.hide();
        });
        // Close button
        if (closeButton) {
            closeButton.addEventListener('click', () => {
                resolve({ success: false, cancelled: true });
                this.hide();
            });
        }
        // Overlay click (if close is allowed)
        if (this.options.allowClose) {
            this.overlayElement.addEventListener('click', (e) => {
                if (e.target === this.overlayElement) {
                    resolve({ success: false, cancelled: true });
                    this.hide();
                }
            });
        }
        // Escape key
        if (this.options.allowClose) {
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    resolve({ success: false, cancelled: true });
                    this.hide();
                }
            });
        }
        // Focus input
        setTimeout(() => input.focus(), 100);
    }
    showDialog() {
        if (this.overlayElement) {
            document.body.appendChild(this.overlayElement);
            // Trigger animation
            setTimeout(() => {
                this.overlayElement.classList.add('activation-visible');
            }, 10);
        }
    }
    hideDialog() {
        if (this.overlayElement) {
            this.overlayElement.classList.remove('activation-visible');
            // Wait for animation to complete
            setTimeout(() => {
                if (this.overlayElement && this.overlayElement.parentNode) {
                    this.overlayElement.parentNode.removeChild(this.overlayElement);
                }
            }, 300);
        }
    }
    removeDialog() {
        this.dialogElement = null;
        this.overlayElement = null;
    }
    setFormEnabled(enabled) {
        const form = this.dialogElement?.querySelector('.activation-form');
        if (form) {
            const elements = form.querySelectorAll('input, button');
            elements.forEach((element) => {
                element.disabled = !enabled;
            });
        }
    }
    applyStyles() {
        if (!document.getElementById('activation-dialog-styles')) {
            const style = document.createElement('style');
            style.id = 'activation-dialog-styles';
            style.textContent = this.getStyles();
            document.head.appendChild(style);
        }
    }
    getStyles() {
        return `
      .activation-overlay {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10000;
        opacity: 0;
        transition: opacity 0.3s ease;
      }

      .activation-overlay.activation-visible {
        opacity: 1;
      }

      .activation-dialog {
        background: white;
        border-radius: 8px;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
        max-width: 400px;
        width: 90%;
        max-height: 90vh;
        overflow: auto;
        transform: scale(0.9);
        transition: transform 0.3s ease;
      }

      .activation-overlay.activation-visible .activation-dialog {
        transform: scale(1);
      }

      .activation-theme-dark .activation-dialog {
        background: #2d3748;
        color: white;
      }

      .activation-position-top .activation-dialog {
        align-self: flex-start;
        margin-top: 10vh;
      }

      .activation-position-bottom .activation-dialog {
        align-self: flex-end;
        margin-bottom: 10vh;
      }

      .activation-header {
        padding: 20px 20px 0;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }

      .activation-title {
        margin: 0;
        font-size: 1.25rem;
        font-weight: 600;
      }

      .activation-close {
        background: none;
        border: none;
        font-size: 1.5rem;
        cursor: pointer;
        padding: 0;
        width: 30px;
        height: 30px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 4px;
        transition: background-color 0.2s;
      }

      .activation-close:hover {
        background: rgba(0, 0, 0, 0.1);
      }

      .activation-theme-dark .activation-close:hover {
        background: rgba(255, 255, 255, 0.1);
      }

      .activation-body {
        padding: 20px;
      }

      .activation-message {
        margin: 0 0 20px;
        color: #666;
      }

      .activation-theme-dark .activation-message {
        color: #a0aec0;
      }

      .activation-input-group {
        margin-bottom: 15px;
      }

      .activation-input {
        width: 100%;
        padding: 12px;
        border: 2px solid #e2e8f0;
        border-radius: 6px;
        font-size: 1rem;
        transition: border-color 0.2s;
        box-sizing: border-box;
      }

      .activation-input:focus {
        outline: none;
        border-color: #3182ce;
      }

      .activation-theme-dark .activation-input {
        background: #4a5568;
        border-color: #4a5568;
        color: white;
      }

      .activation-theme-dark .activation-input:focus {
        border-color: #63b3ed;
      }

      .activation-error {
        background: #fed7d7;
        color: #c53030;
        padding: 10px;
        border-radius: 4px;
        margin-bottom: 15px;
        font-size: 0.9rem;
      }

      .activation-theme-dark .activation-error {
        background: #742a2a;
        color: #fc8181;
      }

      .activation-progress {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-bottom: 15px;
        padding: 10px;
        background: #ebf8ff;
        border-radius: 4px;
      }

      .activation-theme-dark .activation-progress {
        background: #2a4365;
      }

      .progress-spinner {
        width: 20px;
        height: 20px;
        border: 2px solid #e2e8f0;
        border-top: 2px solid #3182ce;
        border-radius: 50%;
        animation: spin 1s linear infinite;
      }

      .activation-theme-dark .progress-spinner {
        border-color: #4a5568;
        border-top-color: #63b3ed;
      }

      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }

      .progress-message {
        font-size: 0.9rem;
        color: #3182ce;
      }

      .activation-theme-dark .progress-message {
        color: #63b3ed;
      }

      .activation-buttons {
        display: flex;
        gap: 10px;
        justify-content: flex-end;
      }

      .activation-submit,
      .activation-cancel {
        padding: 10px 20px;
        border: none;
        border-radius: 6px;
        font-size: 1rem;
        cursor: pointer;
        transition: background-color 0.2s;
      }

      .activation-submit {
        background: #3182ce;
        color: white;
      }

      .activation-submit:hover:not(:disabled) {
        background: #2c5aa0;
      }

      .activation-submit:disabled {
        background: #a0aec0;
        cursor: not-allowed;
      }

      .activation-cancel {
        background: #e2e8f0;
        color: #4a5568;
      }

      .activation-cancel:hover:not(:disabled) {
        background: #cbd5e0;
      }

      .activation-theme-dark .activation-cancel {
        background: #4a5568;
        color: #e2e8f0;
      }

      .activation-theme-dark .activation-cancel:hover:not(:disabled) {
        background: #2d3748;
      }
    `;
    }
}
exports.ActivationDialog = ActivationDialog;
//# sourceMappingURL=activation-dialog.js.map
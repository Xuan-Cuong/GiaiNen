"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ErrorMessage = void 0;
class ErrorMessage {
    constructor(options) {
        this.element = null;
        this.overlayElement = null;
        this.options = {
            title: options.title || this.getDefaultTitle(options.type || 'error'),
            message: options.message,
            type: options.type || 'error',
            theme: options.theme || 'light',
            position: options.position || 'center',
            autoHide: options.autoHide || false,
            autoHideDelay: options.autoHideDelay || 5000,
            showRetry: options.showRetry || false,
            showClose: options.showClose !== false
        };
    }
    /**
     * Shows the error message
     * Requirements: 2.1, 2.2, 2.3
     */
    show() {
        return new Promise((resolve) => {
            this.createElement();
            this.setupEventHandlers(resolve);
            this.showElement();
            if (this.options.autoHide) {
                this.autoHideTimer = window.setTimeout(() => {
                    resolve({ action: 'timeout' });
                    this.hide();
                }, this.options.autoHideDelay);
            }
        });
    }
    /**
     * Hides the error message
     */
    hide() {
        if (this.autoHideTimer) {
            clearTimeout(this.autoHideTimer);
        }
        if (this.element) {
            this.hideElement();
            this.removeElement();
        }
    }
    /**
     * Updates the error message
     */
    updateMessage(message, title) {
        const messageElement = this.element?.querySelector('.error-message-text');
        const titleElement = this.element?.querySelector('.error-title');
        if (messageElement) {
            messageElement.textContent = message;
        }
        if (titleElement && title) {
            titleElement.textContent = title;
        }
    }
    /**
     * Sets the retry handler
     */
    onRetryHandler(handler) {
        this.onRetry = handler;
    }
    /**
     * Sets the close handler
     */
    onCloseHandler(handler) {
        this.onClose = handler;
    }
    getDefaultTitle(type) {
        switch (type) {
            case 'error':
                return 'Error';
            case 'warning':
                return 'Warning';
            case 'info':
                return 'Information';
            default:
                return 'Message';
        }
    }
    createElement() {
        // Create overlay
        this.overlayElement = document.createElement('div');
        this.overlayElement.className = `error-overlay error-theme-${this.options.theme}`;
        // Create error element
        this.element = document.createElement('div');
        this.element.className = `error-message error-type-${this.options.type} error-position-${this.options.position}`;
        const iconHtml = this.getIconHtml();
        this.element.innerHTML = `
      <div class="error-content">
        <div class="error-header">
          ${iconHtml}
          <div class="error-text">
            <h4 class="error-title">${this.options.title}</h4>
            <p class="error-message-text">${this.options.message}</p>
          </div>
          ${this.options.showClose ? '<button class="error-close" type="button">&times;</button>' : ''}
        </div>
        
        <div class="error-buttons">
          ${this.options.showRetry ? '<button class="error-retry">Try Again</button>' : ''}
          ${this.options.showClose ? '<button class="error-ok">OK</button>' : ''}
        </div>
      </div>
    `;
        this.overlayElement.appendChild(this.element);
        this.applyStyles();
    }
    getIconHtml() {
        switch (this.options.type) {
            case 'error':
                return `
          <div class="error-icon error-icon-error">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
            </svg>
          </div>
        `;
            case 'warning':
                return `
          <div class="error-icon error-icon-warning">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
              <path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/>
            </svg>
          </div>
        `;
            case 'info':
                return `
          <div class="error-icon error-icon-info">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/>
            </svg>
          </div>
        `;
            default:
                return '';
        }
    }
    setupEventHandlers(resolve) {
        if (!this.element)
            return;
        const retryButton = this.element.querySelector('.error-retry');
        const okButton = this.element.querySelector('.error-ok');
        const closeButton = this.element.querySelector('.error-close');
        if (retryButton) {
            retryButton.addEventListener('click', () => {
                if (this.onRetry) {
                    this.onRetry();
                }
                resolve({ action: 'retry' });
                this.hide();
            });
        }
        if (okButton) {
            okButton.addEventListener('click', () => {
                if (this.onClose) {
                    this.onClose();
                }
                resolve({ action: 'close' });
                this.hide();
            });
        }
        if (closeButton) {
            closeButton.addEventListener('click', () => {
                if (this.onClose) {
                    this.onClose();
                }
                resolve({ action: 'close' });
                this.hide();
            });
        }
        // Overlay click
        if (this.options.showClose) {
            this.overlayElement?.addEventListener('click', (e) => {
                if (e.target === this.overlayElement) {
                    resolve({ action: 'close' });
                    this.hide();
                }
            });
        }
        // Escape key
        if (this.options.showClose) {
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    resolve({ action: 'close' });
                    this.hide();
                }
            });
        }
    }
    showElement() {
        if (this.overlayElement) {
            document.body.appendChild(this.overlayElement);
            // Trigger animation
            setTimeout(() => {
                this.overlayElement.classList.add('error-visible');
            }, 10);
        }
    }
    hideElement() {
        if (this.overlayElement) {
            this.overlayElement.classList.remove('error-visible');
            // Wait for animation to complete
            setTimeout(() => {
                if (this.overlayElement && this.overlayElement.parentNode) {
                    this.overlayElement.parentNode.removeChild(this.overlayElement);
                }
            }, 300);
        }
    }
    removeElement() {
        this.element = null;
        this.overlayElement = null;
    }
    applyStyles() {
        if (!document.getElementById('error-message-styles')) {
            const style = document.createElement('style');
            style.id = 'error-message-styles';
            style.textContent = this.getStyles();
            document.head.appendChild(style);
        }
    }
    getStyles() {
        return `
      .error-overlay {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10002;
        opacity: 0;
        transition: opacity 0.3s ease;
      }

      .error-overlay.error-visible {
        opacity: 1;
      }

      .error-message {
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

      .error-overlay.error-visible .error-message {
        transform: scale(1);
      }

      .error-theme-dark .error-message {
        background: #2d3748;
        color: white;
      }

      .error-position-top .error-message {
        align-self: flex-start;
        margin-top: 10vh;
      }

      .error-position-bottom .error-message {
        align-self: flex-end;
        margin-bottom: 10vh;
      }

      .error-content {
        padding: 20px;
      }

      .error-header {
        display: flex;
        align-items: flex-start;
        gap: 15px;
        margin-bottom: 20px;
      }

      .error-icon {
        flex-shrink: 0;
        width: 24px;
        height: 24px;
        margin-top: 2px;
      }

      .error-icon-error {
        color: #e53e3e;
      }

      .error-icon-warning {
        color: #d69e2e;
      }

      .error-icon-info {
        color: #3182ce;
      }

      .error-text {
        flex: 1;
      }

      .error-title {
        margin: 0 0 8px;
        font-size: 1.1rem;
        font-weight: 600;
      }

      .error-message-text {
        margin: 0;
        color: #666;
        line-height: 1.5;
      }

      .error-theme-dark .error-message-text {
        color: #a0aec0;
      }

      .error-close {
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
        flex-shrink: 0;
      }

      .error-close:hover {
        background: rgba(0, 0, 0, 0.1);
      }

      .error-theme-dark .error-close:hover {
        background: rgba(255, 255, 255, 0.1);
      }

      .error-buttons {
        display: flex;
        gap: 10px;
        justify-content: flex-end;
      }

      .error-retry,
      .error-ok {
        padding: 10px 20px;
        border: none;
        border-radius: 6px;
        font-size: 1rem;
        cursor: pointer;
        transition: background-color 0.2s;
      }

      .error-retry {
        background: #3182ce;
        color: white;
      }

      .error-retry:hover {
        background: #2c5aa0;
      }

      .error-ok {
        background: #e2e8f0;
        color: #4a5568;
      }

      .error-ok:hover {
        background: #cbd5e0;
      }

      .error-theme-dark .error-ok {
        background: #4a5568;
        color: #e2e8f0;
      }

      .error-theme-dark .error-ok:hover {
        background: #2d3748;
      }

      .error-type-error {
        border-left: 4px solid #e53e3e;
      }

      .error-type-warning {
        border-left: 4px solid #d69e2e;
      }

      .error-type-info {
        border-left: 4px solid #3182ce;
      }
    `;
    }
}
exports.ErrorMessage = ErrorMessage;
//# sourceMappingURL=error-message.js.map
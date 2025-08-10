"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProgressIndicator = void 0;
class ProgressIndicator {
    constructor(options = {}) {
        this.element = null;
        this.overlayElement = null;
        this.progress = 0;
        this.options = {
            message: options.message || 'Processing...',
            type: options.type || 'spinner',
            theme: options.theme || 'light',
            position: options.position || 'center',
            showPercentage: options.showPercentage || false,
            allowCancel: options.allowCancel || false
        };
    }
    /**
     * Shows the progress indicator
     * Requirements: 2.1, 2.2, 2.3
     */
    show() {
        this.createElement();
        this.showElement();
    }
    /**
     * Hides the progress indicator
     */
    hide() {
        if (this.element) {
            this.hideElement();
            this.removeElement();
        }
    }
    /**
     * Updates the progress message
     */
    updateMessage(message) {
        const messageElement = this.element?.querySelector('.progress-message');
        if (messageElement) {
            messageElement.textContent = message;
        }
    }
    /**
     * Updates the progress percentage (for bar type)
     */
    updateProgress(percentage) {
        this.progress = Math.max(0, Math.min(100, percentage));
        const progressBar = this.element?.querySelector('.progress-bar-fill');
        const percentageElement = this.element?.querySelector('.progress-percentage');
        if (progressBar) {
            progressBar.style.width = `${this.progress}%`;
        }
        if (percentageElement && this.options.showPercentage) {
            percentageElement.textContent = `${Math.round(this.progress)}%`;
        }
    }
    /**
     * Sets the cancel handler
     */
    onCancelHandler(handler) {
        this.onCancel = handler;
    }
    createElement() {
        // Create overlay
        this.overlayElement = document.createElement('div');
        this.overlayElement.className = `progress-overlay progress-theme-${this.options.theme}`;
        // Create progress element
        this.element = document.createElement('div');
        this.element.className = `progress-indicator progress-position-${this.options.position}`;
        let progressContent = '';
        switch (this.options.type) {
            case 'spinner':
                progressContent = '<div class="progress-spinner"></div>';
                break;
            case 'bar':
                progressContent = `
          <div class="progress-bar">
            <div class="progress-bar-fill" style="width: ${this.progress}%"></div>
          </div>
        `;
                break;
            case 'dots':
                progressContent = `
          <div class="progress-dots">
            <div class="progress-dot"></div>
            <div class="progress-dot"></div>
            <div class="progress-dot"></div>
          </div>
        `;
                break;
        }
        this.element.innerHTML = `
      <div class="progress-content">
        ${progressContent}
        <div class="progress-message">${this.options.message}</div>
        ${this.options.showPercentage ? '<div class="progress-percentage">0%</div>' : ''}
        ${this.options.allowCancel ? '<button class="progress-cancel">Cancel</button>' : ''}
      </div>
    `;
        this.overlayElement.appendChild(this.element);
        this.setupEventHandlers();
        this.applyStyles();
    }
    setupEventHandlers() {
        if (!this.element)
            return;
        const cancelButton = this.element.querySelector('.progress-cancel');
        if (cancelButton && this.options.allowCancel) {
            cancelButton.addEventListener('click', () => {
                if (this.onCancel) {
                    this.onCancel();
                }
                this.hide();
            });
        }
    }
    showElement() {
        if (this.overlayElement) {
            document.body.appendChild(this.overlayElement);
            // Trigger animation
            setTimeout(() => {
                this.overlayElement.classList.add('progress-visible');
            }, 10);
        }
    }
    hideElement() {
        if (this.overlayElement) {
            this.overlayElement.classList.remove('progress-visible');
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
        if (!document.getElementById('progress-indicator-styles')) {
            const style = document.createElement('style');
            style.id = 'progress-indicator-styles';
            style.textContent = this.getStyles();
            document.head.appendChild(style);
        }
    }
    getStyles() {
        return `
      .progress-overlay {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10001;
        opacity: 0;
        transition: opacity 0.3s ease;
      }

      .progress-overlay.progress-visible {
        opacity: 1;
      }

      .progress-indicator {
        background: white;
        border-radius: 8px;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
        padding: 30px;
        max-width: 300px;
        width: 90%;
        text-align: center;
        transform: scale(0.9);
        transition: transform 0.3s ease;
      }

      .progress-overlay.progress-visible .progress-indicator {
        transform: scale(1);
      }

      .progress-theme-dark .progress-indicator {
        background: #2d3748;
        color: white;
      }

      .progress-position-top .progress-indicator {
        align-self: flex-start;
        margin-top: 10vh;
      }

      .progress-position-bottom .progress-indicator {
        align-self: flex-end;
        margin-bottom: 10vh;
      }

      .progress-content {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 15px;
      }

      .progress-spinner {
        width: 40px;
        height: 40px;
        border: 4px solid #e2e8f0;
        border-top: 4px solid #3182ce;
        border-radius: 50%;
        animation: spin 1s linear infinite;
      }

      .progress-theme-dark .progress-spinner {
        border-color: #4a5568;
        border-top-color: #63b3ed;
      }

      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }

      .progress-bar {
        width: 200px;
        height: 8px;
        background: #e2e8f0;
        border-radius: 4px;
        overflow: hidden;
      }

      .progress-theme-dark .progress-bar {
        background: #4a5568;
      }

      .progress-bar-fill {
        height: 100%;
        background: #3182ce;
        transition: width 0.3s ease;
        border-radius: 4px;
      }

      .progress-theme-dark .progress-bar-fill {
        background: #63b3ed;
      }

      .progress-dots {
        display: flex;
        gap: 8px;
      }

      .progress-dot {
        width: 12px;
        height: 12px;
        background: #3182ce;
        border-radius: 50%;
        animation: pulse 1.4s ease-in-out infinite both;
      }

      .progress-theme-dark .progress-dot {
        background: #63b3ed;
      }

      .progress-dot:nth-child(1) { animation-delay: -0.32s; }
      .progress-dot:nth-child(2) { animation-delay: -0.16s; }
      .progress-dot:nth-child(3) { animation-delay: 0s; }

      @keyframes pulse {
        0%, 80%, 100% {
          transform: scale(0.8);
          opacity: 0.5;
        }
        40% {
          transform: scale(1);
          opacity: 1;
        }
      }

      .progress-message {
        font-size: 1rem;
        color: #4a5568;
        margin: 0;
      }

      .progress-theme-dark .progress-message {
        color: #e2e8f0;
      }

      .progress-percentage {
        font-size: 0.9rem;
        color: #3182ce;
        font-weight: 600;
      }

      .progress-theme-dark .progress-percentage {
        color: #63b3ed;
      }

      .progress-cancel {
        padding: 8px 16px;
        background: #e2e8f0;
        color: #4a5568;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 0.9rem;
        transition: background-color 0.2s;
      }

      .progress-cancel:hover {
        background: #cbd5e0;
      }

      .progress-theme-dark .progress-cancel {
        background: #4a5568;
        color: #e2e8f0;
      }

      .progress-theme-dark .progress-cancel:hover {
        background: #2d3748;
      }
    `;
    }
}
exports.ProgressIndicator = ProgressIndicator;
//# sourceMappingURL=progress-indicator.js.map
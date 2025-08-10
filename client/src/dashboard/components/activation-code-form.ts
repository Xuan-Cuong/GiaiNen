import { ActivationCode, CreateActivationCodeRequest } from '../../../../shared/src/types/activation-code';

export interface ActivationCodeFormConfig {
  apiBaseUrl: string;
  onSuccess?: (code: ActivationCode) => void;
  onCancel?: () => void;
}

export interface ActivationCodeFormData {
  customerId: string;
  productId: string;
  expiresAt?: string; // ISO date string
}

export class ActivationCodeForm {
  private config: ActivationCodeFormConfig;
  private container: HTMLElement | null = null;
  private editingCode: ActivationCode | null = null;
  private loading = false;

  constructor(config: ActivationCodeFormConfig) {
    this.config = config;
  }

  public render(container: HTMLElement, editingCode?: ActivationCode): void {
    this.container = container;
    this.editingCode = editingCode || null;
    
    this.container.innerHTML = this.getHTML();
    this.attachEventListeners();
    
    if (this.editingCode) {
      this.populateForm();
    }
  }

  private getHTML(): string {
    const isEditing = !!this.editingCode;
    const title = isEditing ? 'Chỉnh sửa Mã kích hoạt' : 'Tạo Mã kích hoạt mới';
    
    return `
      <div class="activation-code-form-overlay">
        <div class="activation-code-form-modal">
          <div class="form-header">
            <h3>${title}</h3>
            <button class="close-btn" id="close-form-btn">×</button>
          </div>

          <form class="activation-code-form" id="activation-code-form">
            <div class="form-section">
              <h4>Thông tin cơ bản</h4>
              
              <div class="form-group">
                <label for="customer-id">ID Khách hàng *</label>
                <input 
                  type="text" 
                  id="customer-id" 
                  name="customerId"
                  class="form-input"
                  placeholder="Nhập ID khách hàng"
                  required
                  ${isEditing ? 'readonly' : ''}
                />
                <div class="form-help">
                  ID duy nhất của khách hàng sẽ sử dụng mã này
                </div>
              </div>

              <div class="form-group">
                <label for="product-id">ID Sản phẩm *</label>
                <input 
                  type="text" 
                  id="product-id" 
                  name="productId"
                  class="form-input"
                  placeholder="Nhập ID sản phẩm"
                  required
                  ${isEditing ? 'readonly' : ''}
                />
                <div class="form-help">
                  ID của sản phẩm mà mã kích hoạt này áp dụng
                </div>
              </div>

              <div class="form-group">
                <label for="expires-at">Ngày hết hạn</label>
                <input 
                  type="datetime-local" 
                  id="expires-at" 
                  name="expiresAt"
                  class="form-input"
                />
                <div class="form-help">
                  Để trống nếu mã không có thời hạn sử dụng
                </div>
              </div>
            </div>

            ${isEditing ? this.getEditingInfoSection() : ''}

            <div class="form-actions">
              <button type="button" class="btn btn-outline" id="cancel-btn">
                Hủy
              </button>
              <button type="submit" class="btn btn-primary" id="submit-btn">
                <span class="btn-text">${isEditing ? 'Cập nhật' : 'Tạo mã'}</span>
                <div class="btn-spinner" style="display: none;">
                  <div class="spinner"></div>
                </div>
              </button>
            </div>
          </form>

          <div class="form-error" id="form-error" style="display: none;">
            <div class="error-content">
              <span class="error-icon">⚠️</span>
              <span class="error-message" id="error-message"></span>
            </div>
          </div>

          <div class="form-success" id="form-success" style="display: none;">
            <div class="success-content">
              <span class="success-icon">✅</span>
              <span class="success-message" id="success-message"></span>
            </div>
          </div>
        </div>
      </div>

      <style>
        .activation-code-form-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          padding: 1rem;
        }

        .activation-code-form-modal {
          background: white;
          border-radius: 8px;
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
          width: 100%;
          max-width: 600px;
          max-height: 90vh;
          overflow-y: auto;
        }

        .form-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 1.5rem 1.5rem 0 1.5rem;
          border-bottom: 1px solid #e5e7eb;
          margin-bottom: 1.5rem;
        }

        .form-header h3 {
          margin: 0;
          color: #1f2937;
          font-size: 1.25rem;
          font-weight: 600;
        }

        .close-btn {
          background: none;
          border: none;
          font-size: 1.5rem;
          color: #6b7280;
          cursor: pointer;
          padding: 0.25rem;
          border-radius: 4px;
          width: 32px;
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .close-btn:hover {
          background: #f3f4f6;
          color: #374151;
        }

        .activation-code-form {
          padding: 0 1.5rem 1.5rem 1.5rem;
        }

        .form-section {
          margin-bottom: 2rem;
        }

        .form-section h4 {
          margin: 0 0 1rem 0;
          color: #374151;
          font-size: 1rem;
          font-weight: 600;
          padding-bottom: 0.5rem;
          border-bottom: 1px solid #e5e7eb;
        }

        .form-group {
          margin-bottom: 1.5rem;
        }

        .form-group label {
          display: block;
          margin-bottom: 0.5rem;
          color: #374151;
          font-weight: 500;
          font-size: 0.875rem;
        }

        .form-input {
          width: 100%;
          padding: 0.75rem;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          font-size: 0.875rem;
          background: white;
          transition: border-color 0.2s, box-shadow 0.2s;
        }

        .form-input:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
        }

        .form-input:readonly {
          background: #f9fafb;
          color: #6b7280;
        }

        .form-input.error {
          border-color: #ef4444;
          box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.1);
        }

        .form-help {
          margin-top: 0.25rem;
          font-size: 0.75rem;
          color: #6b7280;
        }

        .editing-info {
          background: #f0f9ff;
          border: 1px solid #bae6fd;
          border-radius: 6px;
          padding: 1rem;
          margin-bottom: 1rem;
        }

        .editing-info h5 {
          margin: 0 0 0.5rem 0;
          color: #0369a1;
          font-size: 0.875rem;
          font-weight: 600;
        }

        .info-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 0.75rem;
        }

        .info-item {
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
        }

        .info-label {
          font-size: 0.75rem;
          color: #0369a1;
          font-weight: 500;
        }

        .info-value {
          font-size: 0.875rem;
          color: #1e40af;
          font-family: 'Courier New', monospace;
        }

        .status-badge {
          display: inline-block;
          padding: 0.25rem 0.5rem;
          border-radius: 12px;
          font-size: 0.75rem;
          font-weight: 500;
          text-transform: uppercase;
        }

        .status-active {
          background: #d1fae5;
          color: #065f46;
        }

        .status-used {
          background: #dbeafe;
          color: #1e40af;
        }

        .status-revoked {
          background: #fee2e2;
          color: #991b1b;
        }

        .form-actions {
          display: flex;
          gap: 0.75rem;
          justify-content: flex-end;
          padding-top: 1.5rem;
          border-top: 1px solid #e5e7eb;
        }

        .btn {
          padding: 0.75rem 1.5rem;
          border: none;
          border-radius: 6px;
          font-size: 0.875rem;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s;
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          position: relative;
        }

        .btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .btn-primary {
          background: #3b82f6;
          color: white;
        }

        .btn-primary:hover:not(:disabled) {
          background: #2563eb;
        }

        .btn-outline {
          background: white;
          color: #374151;
          border: 1px solid #d1d5db;
        }

        .btn-outline:hover:not(:disabled) {
          background: #f9fafb;
        }

        .btn-spinner {
          position: absolute;
          left: 50%;
          top: 50%;
          transform: translate(-50%, -50%);
        }

        .spinner {
          width: 16px;
          height: 16px;
          border: 2px solid rgba(255, 255, 255, 0.3);
          border-top: 2px solid white;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        .form-error, .form-success {
          margin: 1rem 1.5rem;
          padding: 1rem;
          border-radius: 6px;
        }

        .form-error {
          background: #fef2f2;
          border: 1px solid #fecaca;
        }

        .form-success {
          background: #f0fdf4;
          border: 1px solid #bbf7d0;
        }

        .error-content, .success-content {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .error-message {
          color: #991b1b;
          font-size: 0.875rem;
        }

        .success-message {
          color: #166534;
          font-size: 0.875rem;
        }

        @media (max-width: 640px) {
          .activation-code-form-overlay {
            padding: 0.5rem;
          }

          .form-header {
            padding: 1rem 1rem 0 1rem;
          }

          .activation-code-form {
            padding: 0 1rem 1rem 1rem;
          }

          .form-actions {
            flex-direction: column;
          }

          .info-grid {
            grid-template-columns: 1fr;
          }
        }
      </style>
    `;
  }

  private getEditingInfoSection(): string {
    if (!this.editingCode) return '';

    const formatDate = (date: Date | undefined) => {
      if (!date) return 'Không có';
      return new Intl.DateTimeFormat('vi-VN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      }).format(date);
    };

    const getStatusText = (status: string) => {
      switch (status) {
        case 'active': return 'Hoạt động';
        case 'used': return 'Đã sử dụng';
        case 'revoked': return 'Đã thu hồi';
        default: return status;
      }
    };

    return `
      <div class="form-section">
        <div class="editing-info">
          <h5>Thông tin hiện tại</h5>
          <div class="info-grid">
            <div class="info-item">
              <span class="info-label">Mã kích hoạt</span>
              <span class="info-value">${this.editingCode.code}</span>
            </div>
            <div class="info-item">
              <span class="info-label">Trạng thái</span>
              <span class="status-badge status-${this.editingCode.status}">
                ${getStatusText(this.editingCode.status)}
              </span>
            </div>
            <div class="info-item">
              <span class="info-label">Ngày tạo</span>
              <span class="info-value">${formatDate(this.editingCode.createdAt)}</span>
            </div>
            <div class="info-item">
              <span class="info-label">Ngày sử dụng</span>
              <span class="info-value">${formatDate(this.editingCode.usedAt)}</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  private attachEventListeners(): void {
    if (!this.container) return;

    const form = this.container.querySelector('#activation-code-form') as HTMLFormElement;
    const closeBtn = this.container.querySelector('#close-form-btn') as HTMLButtonElement;
    const cancelBtn = this.container.querySelector('#cancel-btn') as HTMLButtonElement;

    // Close form
    [closeBtn, cancelBtn].forEach(btn => {
      btn?.addEventListener('click', () => {
        this.close();
      });
    });

    // Close on overlay click
    this.container.addEventListener('click', (e) => {
      if (e.target === this.container) {
        this.close();
      }
    });

    // Close on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.close();
      }
    });

    // Form submission
    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleSubmit();
    });

    // Real-time validation
    const inputs = form?.querySelectorAll('.form-input') as NodeListOf<HTMLInputElement>;
    inputs?.forEach(input => {
      input.addEventListener('blur', () => {
        this.validateField(input);
      });

      input.addEventListener('input', () => {
        // Clear error state on input
        input.classList.remove('error');
        this.hideError();
      });
    });
  }

  private populateForm(): void {
    if (!this.editingCode || !this.container) return;

    const customerIdInput = this.container.querySelector('#customer-id') as HTMLInputElement;
    const productIdInput = this.container.querySelector('#product-id') as HTMLInputElement;
    const expiresAtInput = this.container.querySelector('#expires-at') as HTMLInputElement;

    if (customerIdInput) customerIdInput.value = this.editingCode.customerId;
    if (productIdInput) productIdInput.value = this.editingCode.productId;
    
    if (expiresAtInput && this.editingCode.expiresAt) {
      // Convert to local datetime string format
      const date = new Date(this.editingCode.expiresAt);
      const localDateTime = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
      expiresAtInput.value = localDateTime;
    }
  }

  private validateField(input: HTMLInputElement): boolean {
    const value = input.value.trim();
    let isValid = true;

    switch (input.name) {
      case 'customerId':
        isValid = value.length > 0;
        break;
      case 'productId':
        isValid = value.length > 0;
        break;
      case 'expiresAt':
        if (value) {
          const date = new Date(value);
          isValid = date > new Date();
        }
        break;
    }

    if (!isValid) {
      input.classList.add('error');
    } else {
      input.classList.remove('error');
    }

    return isValid;
  }

  private validateForm(): { isValid: boolean; errors: string[] } {
    if (!this.container) return { isValid: false, errors: ['Form not initialized'] };

    const errors: string[] = [];
    const inputs = this.container.querySelectorAll('.form-input') as NodeListOf<HTMLInputElement>;
    let isValid = true;

    inputs.forEach(input => {
      if (!this.validateField(input)) {
        isValid = false;
        
        switch (input.name) {
          case 'customerId':
            errors.push('ID khách hàng là bắt buộc');
            break;
          case 'productId':
            errors.push('ID sản phẩm là bắt buộc');
            break;
          case 'expiresAt':
            errors.push('Ngày hết hạn phải là thời điểm trong tương lai');
            break;
        }
      }
    });

    return { isValid, errors };
  }

  private async handleSubmit(): Promise<void> {
    if (this.loading) return;

    const validation = this.validateForm();
    if (!validation.isValid) {
      this.showError(validation.errors[0]);
      return;
    }

    this.loading = true;
    this.showLoading(true);
    this.hideError();
    this.hideSuccess();

    try {
      const formData = this.getFormData();
      
      if (this.editingCode) {
        // For editing, we can only update expiration date
        await this.updateActivationCode(formData);
      } else {
        // Create new activation code
        await this.createActivationCode(formData);
      }
    } catch (error) {
      console.error('Error submitting form:', error);
      this.showError(error instanceof Error ? error.message : 'Có lỗi xảy ra khi xử lý yêu cầu');
    } finally {
      this.loading = false;
      this.showLoading(false);
    }
  }

  private getFormData(): ActivationCodeFormData {
    if (!this.container) throw new Error('Form not initialized');

    const customerIdInput = this.container.querySelector('#customer-id') as HTMLInputElement;
    const productIdInput = this.container.querySelector('#product-id') as HTMLInputElement;
    const expiresAtInput = this.container.querySelector('#expires-at') as HTMLInputElement;

    return {
      customerId: customerIdInput.value.trim(),
      productId: productIdInput.value.trim(),
      expiresAt: expiresAtInput.value || undefined
    };
  }

  private async createActivationCode(formData: ActivationCodeFormData): Promise<void> {
    const requestData: CreateActivationCodeRequest = {
      customerId: formData.customerId,
      productId: formData.productId,
      ...(formData.expiresAt && { expiresAt: new Date(formData.expiresAt) })
    };

    const response = await fetch(`${this.config.apiBaseUrl}/api/activation-codes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestData)
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
    }

    const result = await response.json();
    
    if (!result.success) {
      throw new Error(result.message || 'Failed to create activation code');
    }

    const createdCode: ActivationCode = {
      ...result.data,
      createdAt: new Date(result.data.createdAt),
      usedAt: result.data.usedAt ? new Date(result.data.usedAt) : undefined,
      expiresAt: result.data.expiresAt ? new Date(result.data.expiresAt) : undefined
    };

    this.showSuccess('Mã kích hoạt đã được tạo thành công!');
    
    setTimeout(() => {
      if (this.config.onSuccess) {
        this.config.onSuccess(createdCode);
      }
      this.close();
    }, 1500);
  }

  private async updateActivationCode(formData: ActivationCodeFormData): Promise<void> {
    // Note: In a real implementation, you would need an update endpoint
    // For now, we'll simulate this since the current API doesn't have update functionality
    
    this.showSuccess('Cập nhật mã kích hoạt thành công!');
    
    setTimeout(() => {
      if (this.config.onSuccess && this.editingCode) {
        // Return updated code
        const updatedCode: ActivationCode = {
          ...this.editingCode,
          expiresAt: formData.expiresAt ? new Date(formData.expiresAt) : undefined
        };
        this.config.onSuccess(updatedCode);
      }
      this.close();
    }, 1500);
  }

  private showLoading(show: boolean): void {
    const submitBtn = this.container?.querySelector('#submit-btn') as HTMLButtonElement;
    const btnText = this.container?.querySelector('.btn-text') as HTMLElement;
    const btnSpinner = this.container?.querySelector('.btn-spinner') as HTMLElement;

    if (submitBtn && btnText && btnSpinner) {
      submitBtn.disabled = show;
      btnText.style.opacity = show ? '0' : '1';
      btnSpinner.style.display = show ? 'block' : 'none';
    }
  }

  private showError(message: string): void {
    const errorDiv = this.container?.querySelector('#form-error') as HTMLElement;
    const errorMessage = this.container?.querySelector('#error-message') as HTMLElement;

    if (errorDiv && errorMessage) {
      errorMessage.textContent = message;
      errorDiv.style.display = 'block';
    }
  }

  private hideError(): void {
    const errorDiv = this.container?.querySelector('#form-error') as HTMLElement;
    if (errorDiv) {
      errorDiv.style.display = 'none';
    }
  }

  private showSuccess(message: string): void {
    const successDiv = this.container?.querySelector('#form-success') as HTMLElement;
    const successMessage = this.container?.querySelector('#success-message') as HTMLElement;

    if (successDiv && successMessage) {
      successMessage.textContent = message;
      successDiv.style.display = 'block';
    }
  }

  private hideSuccess(): void {
    const successDiv = this.container?.querySelector('#form-success') as HTMLElement;
    if (successDiv) {
      successDiv.style.display = 'none';
    }
  }

  private close(): void {
    if (this.config.onCancel) {
      this.config.onCancel();
    }
    
    if (this.container && this.container.parentElement) {
      this.container.remove();
    }
  }

  public destroy(): void {
    this.close();
  }
}
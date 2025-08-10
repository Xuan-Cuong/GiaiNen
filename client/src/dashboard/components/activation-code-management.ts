import { ActivationCode } from '../../../../shared/src/types/activation-code';
import { ActivationCodeList, ActivationCodeListConfig } from './activation-code-list';
import { ActivationCodeForm, ActivationCodeFormConfig } from './activation-code-form';

export interface ActivationCodeManagementConfig {
  apiBaseUrl: string;
}

export class ActivationCodeManagement {
  private config: ActivationCodeManagementConfig;
  private container: HTMLElement | null = null;
  private activationCodeList: ActivationCodeList | null = null;
  private currentForm: ActivationCodeForm | null = null;

  constructor(config: ActivationCodeManagementConfig) {
    this.config = config;
  }

  public async render(container: HTMLElement): Promise<void> {
    this.container = container;
    
    // Create the list component
    const listConfig: ActivationCodeListConfig = {
      apiBaseUrl: this.config.apiBaseUrl,
      onEdit: (code) => this.handleEditCode(code),
      onDelete: (code) => this.handleDeleteCode(code),
      onBulkAction: (action, codes) => this.handleBulkAction(action, codes)
    };

    this.activationCodeList = new ActivationCodeList(listConfig);
    
    // Override the showCreateCodeDialog method to use our form
    (this.activationCodeList as any).showCreateCodeDialog = () => {
      this.showCreateForm();
    };

    await this.activationCodeList.render(container);
  }

  private showCreateForm(): void {
    this.showForm();
  }

  private handleEditCode(code: ActivationCode): void {
    this.showForm(code);
  }

  private async handleDeleteCode(code: ActivationCode): Promise<void> {
    const confirmed = await this.showConfirmDialog(
      'Xác nhận xóa',
      `Bạn có chắc chắn muốn xóa mã kích hoạt "${code.code}"?`,
      'Xóa',
      'danger'
    );

    if (confirmed) {
      try {
        await this.deleteActivationCode(code.id);
        this.showNotification('Đã xóa mã kích hoạt thành công', 'success');
        this.refreshList();
      } catch (error) {
        console.error('Error deleting activation code:', error);
        this.showNotification('Không thể xóa mã kích hoạt. Vui lòng thử lại.', 'error');
      }
    }
  }

  private async handleBulkAction(action: string, codes: ActivationCode[]): Promise<void> {
    if (codes.length === 0) return;

    let title = '';
    let message = '';
    let buttonText = '';
    let buttonType: 'danger' | 'warning' = 'danger';

    switch (action) {
      case 'revoke':
        title = 'Xác nhận thu hồi';
        message = `Bạn có chắc chắn muốn thu hồi ${codes.length} mã kích hoạt đã chọn?`;
        buttonText = 'Thu hồi';
        buttonType = 'warning';
        break;
      case 'delete':
        title = 'Xác nhận xóa';
        message = `Bạn có chắc chắn muốn xóa ${codes.length} mã kích hoạt đã chọn?`;
        buttonText = 'Xóa';
        buttonType = 'danger';
        break;
      default:
        return;
    }

    const confirmed = await this.showConfirmDialog(title, message, buttonText, buttonType);

    if (confirmed) {
      try {
        if (action === 'revoke') {
          await this.bulkRevokeActivationCodes(codes.map(c => c.id));
          this.showNotification(`Đã thu hồi ${codes.length} mã kích hoạt`, 'success');
        } else if (action === 'delete') {
          await this.bulkDeleteActivationCodes(codes.map(c => c.id));
          this.showNotification(`Đã xóa ${codes.length} mã kích hoạt`, 'success');
        }
        
        this.refreshList();
        this.activationCodeList?.clearSelection();
      } catch (error) {
        console.error(`Error performing bulk ${action}:`, error);
        this.showNotification(`Không thể thực hiện thao tác. Vui lòng thử lại.`, 'error');
      }
    }
  }

  private showForm(editingCode?: ActivationCode): void {
    // Remove existing form if any
    if (this.currentForm) {
      this.currentForm.destroy();
    }

    const formConfig: ActivationCodeFormConfig = {
      apiBaseUrl: this.config.apiBaseUrl,
      onSuccess: (code) => {
        this.showNotification(
          editingCode ? 'Cập nhật mã kích hoạt thành công' : 'Tạo mã kích hoạt thành công',
          'success'
        );
        this.refreshList();
      },
      onCancel: () => {
        this.currentForm = null;
      }
    };

    this.currentForm = new ActivationCodeForm(formConfig);
    
    // Create form container
    const formContainer = document.createElement('div');
    document.body.appendChild(formContainer);
    
    this.currentForm.render(formContainer, editingCode);
  }

  private async deleteActivationCode(id: string): Promise<void> {
    // Note: The current API doesn't have a delete endpoint
    // In a real implementation, you would call DELETE /api/activation-codes/:id
    
    const response = await fetch(`${this.config.apiBaseUrl}/api/activation-codes/${id}`, {
      method: 'DELETE'
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
    }
  }

  private async bulkRevokeActivationCodes(ids: string[]): Promise<void> {
    // Note: This would typically be a PATCH request to update status
    // For now, we'll simulate the API call
    
    const promises = ids.map(id => 
      fetch(`${this.config.apiBaseUrl}/api/activation-codes/${id}/revoke`, {
        method: 'PATCH'
      })
    );

    const responses = await Promise.all(promises);
    
    for (const response of responses) {
      if (!response.ok) {
        throw new Error(`Failed to revoke activation code: ${response.status}`);
      }
    }
  }

  private async bulkDeleteActivationCodes(ids: string[]): Promise<void> {
    const promises = ids.map(id => this.deleteActivationCode(id));
    await Promise.all(promises);
  }

  private refreshList(): void {
    if (this.activationCodeList) {
      this.activationCodeList.refresh();
    }
  }

  private async showConfirmDialog(
    title: string,
    message: string,
    confirmText: string,
    type: 'danger' | 'warning' = 'danger'
  ): Promise<boolean> {
    return new Promise((resolve) => {
      const dialog = document.createElement('div');
      dialog.innerHTML = `
        <div class="confirm-dialog-overlay">
          <div class="confirm-dialog">
            <div class="dialog-header">
              <h3>${title}</h3>
            </div>
            <div class="dialog-body">
              <p>${message}</p>
            </div>
            <div class="dialog-actions">
              <button class="btn btn-outline" id="cancel-confirm">Hủy</button>
              <button class="btn btn-${type}" id="confirm-action">${confirmText}</button>
            </div>
          </div>
        </div>

        <style>
          .confirm-dialog-overlay {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.5);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 1100;
          }

          .confirm-dialog {
            background: white;
            border-radius: 8px;
            box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
            width: 100%;
            max-width: 400px;
            margin: 1rem;
          }

          .dialog-header {
            padding: 1.5rem 1.5rem 0 1.5rem;
          }

          .dialog-header h3 {
            margin: 0;
            color: #1f2937;
            font-size: 1.125rem;
            font-weight: 600;
          }

          .dialog-body {
            padding: 1rem 1.5rem;
          }

          .dialog-body p {
            margin: 0;
            color: #6b7280;
            line-height: 1.5;
          }

          .dialog-actions {
            display: flex;
            gap: 0.75rem;
            justify-content: flex-end;
            padding: 0 1.5rem 1.5rem 1.5rem;
          }

          .btn {
            padding: 0.5rem 1rem;
            border: none;
            border-radius: 4px;
            font-size: 0.875rem;
            font-weight: 500;
            cursor: pointer;
            transition: all 0.2s;
          }

          .btn-outline {
            background: white;
            color: #374151;
            border: 1px solid #d1d5db;
          }

          .btn-outline:hover {
            background: #f9fafb;
          }

          .btn-danger {
            background: #ef4444;
            color: white;
          }

          .btn-danger:hover {
            background: #dc2626;
          }

          .btn-warning {
            background: #f59e0b;
            color: white;
          }

          .btn-warning:hover {
            background: #d97706;
          }
        </style>
      `;

      document.body.appendChild(dialog);

      const cancelBtn = dialog.querySelector('#cancel-confirm') as HTMLButtonElement;
      const confirmBtn = dialog.querySelector('#confirm-action') as HTMLButtonElement;

      const cleanup = () => {
        document.body.removeChild(dialog);
      };

      cancelBtn.addEventListener('click', () => {
        cleanup();
        resolve(false);
      });

      confirmBtn.addEventListener('click', () => {
        cleanup();
        resolve(true);
      });

      // Close on overlay click
      dialog.addEventListener('click', (e) => {
        if (e.target === dialog.querySelector('.confirm-dialog-overlay')) {
          cleanup();
          resolve(false);
        }
      });

      // Close on Escape key
      const handleEscape = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          cleanup();
          resolve(false);
          document.removeEventListener('keydown', handleEscape);
        }
      };
      document.addEventListener('keydown', handleEscape);
    });
  }

  private showNotification(message: string, type: 'success' | 'error' | 'warning' = 'success'): void {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    
    const icon = type === 'success' ? '✅' : type === 'error' ? '❌' : '⚠️';
    
    notification.innerHTML = `
      <div class="notification-content">
        <span class="notification-icon">${icon}</span>
        <span class="notification-message">${message}</span>
        <button class="notification-close" onclick="this.parentElement.parentElement.remove()">×</button>
      </div>
    `;

    // Add styles if not already present
    if (!document.getElementById('notification-styles')) {
      const styles = document.createElement('style');
      styles.id = 'notification-styles';
      styles.textContent = `
        .notification {
          position: fixed;
          top: 20px;
          right: 20px;
          border-radius: 4px;
          padding: 1rem;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
          z-index: 10000;
          max-width: 400px;
        }

        .notification-success {
          background: #f0fdf4;
          border: 1px solid #bbf7d0;
        }

        .notification-error {
          background: #fef2f2;
          border: 1px solid #fecaca;
        }

        .notification-warning {
          background: #fff3cd;
          border: 1px solid #ffeaa7;
        }

        .notification-content {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .notification-message {
          flex: 1;
          font-size: 0.9rem;
        }

        .notification-success .notification-message {
          color: #166534;
        }

        .notification-error .notification-message {
          color: #991b1b;
        }

        .notification-warning .notification-message {
          color: #856404;
        }

        .notification-close {
          background: none;
          border: none;
          font-size: 1.2rem;
          cursor: pointer;
          padding: 0;
          width: 20px;
          height: 20px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .notification-success .notification-close {
          color: #166534;
        }

        .notification-error .notification-close {
          color: #991b1b;
        }

        .notification-warning .notification-close {
          color: #856404;
        }

        .notification-close:hover {
          opacity: 0.7;
        }
      `;
      document.head.appendChild(styles);
    }

    document.body.appendChild(notification);

    // Auto-remove after 5 seconds
    setTimeout(() => {
      if (notification.parentElement) {
        notification.remove();
      }
    }, 5000);
  }

  public destroy(): void {
    if (this.currentForm) {
      this.currentForm.destroy();
    }
    
    if (this.activationCodeList) {
      // Clean up any global references
      delete (window as any).activationCodeList;
    }
  }
}
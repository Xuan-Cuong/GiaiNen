import { 
  LicenseRevocationService, 
  License, 
  LicenseFilters, 
  BulkRevocationRequest,
  BulkRevocationResult 
} from '../services/license-revocation.service';

export interface LicenseRevocationConfig {
  apiBaseUrl: string;
  pageSize?: number;
  onRevocationComplete?: (result: BulkRevocationResult) => void;
  onError?: (error: Error) => void;
}

export class LicenseRevocation {
  private service: LicenseRevocationService;
  private config: LicenseRevocationConfig;
  private container: HTMLElement | null = null;
  private currentPage: number = 1;
  private currentFilters: LicenseFilters = {};
  private selectedLicenses: Set<string> = new Set();
  private licenses: License[] = [];
  private totalPages: number = 1;

  constructor(config: LicenseRevocationConfig) {
    this.config = {
      pageSize: 20,
      ...config
    };
    this.service = new LicenseRevocationService(config.apiBaseUrl);
  }

  /**
   * Render the license revocation interface
   */
  public render(container: HTMLElement): void {
    this.container = container;
    this.container.innerHTML = this.getHTML();
    this.attachEventListeners();
    this.loadLicenses();
  }

  /**
   * Get the HTML structure for the component
   */
  private getHTML(): string {
    return `
      <div class="license-revocation">
        <div class="license-revocation-header">
          <h2>Thu hồi Giấy phép</h2>
          <p class="description">Tìm kiếm và thu hồi giấy phép từ hệ thống</p>
        </div>

        <!-- Search and Filter Section -->
        <div class="search-section">
          <div class="search-row">
            <div class="search-field">
              <label for="search-input">Tìm kiếm:</label>
              <input 
                type="text" 
                id="search-input" 
                placeholder="Tìm theo ID giấy phép, mã kích hoạt hoặc device fingerprint..."
                class="search-input"
              />
            </div>
            <div class="filter-field">
              <label for="status-filter">Trạng thái:</label>
              <select id="status-filter" class="status-filter">
                <option value="">Tất cả</option>
                <option value="active">Đang hoạt động</option>
                <option value="expired">Đã hết hạn</option>
                <option value="revoked">Đã thu hồi</option>
              </select>
            </div>
            <button id="search-btn" class="btn btn-primary">Tìm kiếm</button>
            <button id="clear-filters-btn" class="btn btn-secondary">Xóa bộ lọc</button>
          </div>
        </div>

        <!-- Bulk Actions Section -->
        <div class="bulk-actions" style="display: none;">
          <div class="selected-count">
            <span id="selected-count">0</span> giấy phép được chọn
          </div>
          <div class="bulk-buttons">
            <input 
              type="text" 
              id="revocation-reason" 
              placeholder="Lý do thu hồi (tùy chọn)..."
              class="reason-input"
            />
            <button id="bulk-revoke-btn" class="btn btn-danger">Thu hồi đã chọn</button>
            <button id="clear-selection-btn" class="btn btn-secondary">Bỏ chọn tất cả</button>
          </div>
        </div>

        <!-- Loading State -->
        <div id="loading" class="loading" style="display: none;">
          <div class="spinner"></div>
          <span>Đang tải...</span>
        </div>

        <!-- Error State -->
        <div id="error-message" class="error-message" style="display: none;"></div>

        <!-- Results Section -->
        <div class="results-section">
          <div class="results-header">
            <div class="results-info">
              <span id="results-count">0 kết quả</span>
            </div>
            <div class="select-all-container">
              <label>
                <input type="checkbox" id="select-all-checkbox" />
                Chọn tất cả trang này
              </label>
            </div>
          </div>

          <!-- License Table -->
          <div class="license-table-container">
            <table class="license-table">
              <thead>
                <tr>
                  <th width="40"></th>
                  <th>ID Giấy phép</th>
                  <th>Mã kích hoạt</th>
                  <th>Device Fingerprint</th>
                  <th>Trạng thái</th>
                  <th>Ngày kích hoạt</th>
                  <th>Ngày hết hạn</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody id="license-table-body">
                <!-- License rows will be inserted here -->
              </tbody>
            </table>
          </div>

          <!-- Pagination -->
          <div class="pagination-container">
            <div class="pagination" id="pagination">
              <!-- Pagination buttons will be inserted here -->
            </div>
          </div>
        </div>

        <!-- Confirmation Modal -->
        <div id="confirmation-modal" class="modal" style="display: none;">
          <div class="modal-content">
            <div class="modal-header">
              <h3 id="modal-title">Xác nhận thu hồi</h3>
              <button class="modal-close" id="modal-close">&times;</button>
            </div>
            <div class="modal-body">
              <p id="modal-message"></p>
              <div class="reason-section">
                <label for="modal-reason">Lý do thu hồi:</label>
                <textarea 
                  id="modal-reason" 
                  placeholder="Nhập lý do thu hồi giấy phép..."
                  rows="3"
                ></textarea>
              </div>
            </div>
            <div class="modal-footer">
              <button id="confirm-revoke-btn" class="btn btn-danger">Xác nhận thu hồi</button>
              <button id="cancel-revoke-btn" class="btn btn-secondary">Hủy</button>
            </div>
          </div>
        </div>

        <!-- Results Modal -->
        <div id="results-modal" class="modal" style="display: none;">
          <div class="modal-content">
            <div class="modal-header">
              <h3>Kết quả thu hồi</h3>
              <button class="modal-close" id="results-modal-close">&times;</button>
            </div>
            <div class="modal-body">
              <div id="results-content"></div>
            </div>
            <div class="modal-footer">
              <button id="results-ok-btn" class="btn btn-primary">Đóng</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Attach event listeners to the interface elements
   */
  private attachEventListeners(): void {
    if (!this.container) return;

    // Search functionality
    const searchInput = this.container.querySelector('#search-input') as HTMLInputElement;
    const statusFilter = this.container.querySelector('#status-filter') as HTMLSelectElement;
    const searchBtn = this.container.querySelector('#search-btn') as HTMLButtonElement;
    const clearFiltersBtn = this.container.querySelector('#clear-filters-btn') as HTMLButtonElement;

    searchBtn?.addEventListener('click', () => this.handleSearch());
    clearFiltersBtn?.addEventListener('click', () => this.clearFilters());
    
    // Enter key search
    searchInput?.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        this.handleSearch();
      }
    });

    // Selection functionality
    const selectAllCheckbox = this.container.querySelector('#select-all-checkbox') as HTMLInputElement;
    selectAllCheckbox?.addEventListener('change', (e) => {
      this.handleSelectAll((e.target as HTMLInputElement).checked);
    });

    // Bulk actions
    const bulkRevokeBtn = this.container.querySelector('#bulk-revoke-btn') as HTMLButtonElement;
    const clearSelectionBtn = this.container.querySelector('#clear-selection-btn') as HTMLButtonElement;

    bulkRevokeBtn?.addEventListener('click', () => this.showBulkRevocationConfirmation());
    clearSelectionBtn?.addEventListener('click', () => this.clearSelection());

    // Modal functionality
    this.attachModalEventListeners();
  }

  /**
   * Attach modal event listeners
   */
  private attachModalEventListeners(): void {
    if (!this.container) return;

    // Confirmation modal
    const confirmationModal = this.container.querySelector('#confirmation-modal') as HTMLElement;
    const modalClose = this.container.querySelector('#modal-close') as HTMLButtonElement;
    const confirmRevokeBtn = this.container.querySelector('#confirm-revoke-btn') as HTMLButtonElement;
    const cancelRevokeBtn = this.container.querySelector('#cancel-revoke-btn') as HTMLButtonElement;

    modalClose?.addEventListener('click', () => this.hideModal(confirmationModal));
    cancelRevokeBtn?.addEventListener('click', () => this.hideModal(confirmationModal));
    confirmRevokeBtn?.addEventListener('click', () => this.executeRevocation());

    // Results modal
    const resultsModal = this.container.querySelector('#results-modal') as HTMLElement;
    const resultsModalClose = this.container.querySelector('#results-modal-close') as HTMLButtonElement;
    const resultsOkBtn = this.container.querySelector('#results-ok-btn') as HTMLButtonElement;

    resultsModalClose?.addEventListener('click', () => this.hideModal(resultsModal));
    resultsOkBtn?.addEventListener('click', () => this.hideModal(resultsModal));

    // Close modal when clicking outside
    [confirmationModal, resultsModal].forEach(modal => {
      modal?.addEventListener('click', (e) => {
        if (e.target === modal) {
          this.hideModal(modal);
        }
      });
    });
  }

  /**
   * Handle search functionality
   */
  private handleSearch(): void {
    if (!this.container) return;

    const searchInput = this.container.querySelector('#search-input') as HTMLInputElement;
    const statusFilter = this.container.querySelector('#status-filter') as HTMLSelectElement;

    this.currentFilters = {
      search: searchInput.value.trim() || undefined,
      status: statusFilter.value as any || undefined
    };

    this.currentPage = 1;
    this.loadLicenses();
  }

  /**
   * Clear all filters
   */
  private clearFilters(): void {
    if (!this.container) return;

    const searchInput = this.container.querySelector('#search-input') as HTMLInputElement;
    const statusFilter = this.container.querySelector('#status-filter') as HTMLSelectElement;

    searchInput.value = '';
    statusFilter.value = '';

    this.currentFilters = {};
    this.currentPage = 1;
    this.clearSelection();
    this.loadLicenses();
  }

  /**
   * Load licenses from the server
   */
  private async loadLicenses(): Promise<void> {
    if (!this.container) return;

    this.showLoading(true);
    this.hideError();

    try {
      const result = await this.service.searchLicenses(
        this.currentFilters,
        this.currentPage,
        this.config.pageSize || 20
      );

      this.licenses = result.data;
      this.totalPages = result.pagination.totalPages;

      this.renderLicenseTable();
      this.renderPagination(result.pagination);
      this.updateResultsInfo(result.pagination.total);

    } catch (error) {
      this.showError(error instanceof Error ? error.message : 'Có lỗi xảy ra khi tải dữ liệu');
    } finally {
      this.showLoading(false);
    }
  }

  /**
   * Render the license table
   */
  private renderLicenseTable(): void {
    if (!this.container) return;

    const tableBody = this.container.querySelector('#license-table-body') as HTMLElement;
    
    if (this.licenses.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="8" class="no-results">Không tìm thấy giấy phép nào</td>
        </tr>
      `;
      return;
    }

    tableBody.innerHTML = this.licenses.map(license => `
      <tr class="license-row" data-license-id="${license.id}">
        <td>
          <input 
            type="checkbox" 
            class="license-checkbox" 
            data-license-id="${license.id}"
            ${this.selectedLicenses.has(license.id) ? 'checked' : ''}
            ${license.status === 'revoked' ? 'disabled' : ''}
          />
        </td>
        <td class="license-id" title="${license.id}">${this.truncateText(license.id, 12)}</td>
        <td class="activation-code" title="${license.activationCodeId}">${this.truncateText(license.activationCodeId, 12)}</td>
        <td class="device-fingerprint" title="${license.deviceFingerprint}">${this.truncateText(license.deviceFingerprint, 16)}</td>
        <td>
          <span class="status-badge status-${license.status}">
            ${this.getStatusText(license.status)}
          </span>
        </td>
        <td>${this.formatDate(license.activatedAt)}</td>
        <td>${license.expiresAt ? this.formatDate(license.expiresAt) : 'Không giới hạn'}</td>
        <td>
          <button 
            class="btn btn-sm btn-danger revoke-single-btn" 
            data-license-id="${license.id}"
            ${license.status === 'revoked' ? 'disabled' : ''}
          >
            ${license.status === 'revoked' ? 'Đã thu hồi' : 'Thu hồi'}
          </button>
        </td>
      </tr>
    `).join('');

    // Attach event listeners for checkboxes and individual revoke buttons
    this.attachTableEventListeners();
  }

  /**
   * Attach event listeners for table elements
   */
  private attachTableEventListeners(): void {
    if (!this.container) return;

    // License checkboxes
    const checkboxes = this.container.querySelectorAll('.license-checkbox') as NodeListOf<HTMLInputElement>;
    checkboxes.forEach(checkbox => {
      checkbox.addEventListener('change', (e) => {
        const licenseId = (e.target as HTMLInputElement).dataset.licenseId!;
        const isChecked = (e.target as HTMLInputElement).checked;
        
        if (isChecked) {
          this.selectedLicenses.add(licenseId);
        } else {
          this.selectedLicenses.delete(licenseId);
        }
        
        this.updateSelectionUI();
      });
    });

    // Individual revoke buttons
    const revokeButtons = this.container.querySelectorAll('.revoke-single-btn') as NodeListOf<HTMLButtonElement>;
    revokeButtons.forEach(button => {
      button.addEventListener('click', (e) => {
        const licenseId = (e.target as HTMLButtonElement).dataset.licenseId!;
        this.showSingleRevocationConfirmation(licenseId);
      });
    });
  }

  /**
   * Handle select all functionality
   */
  private handleSelectAll(checked: boolean): void {
    if (!this.container) return;

    const checkboxes = this.container.querySelectorAll('.license-checkbox:not(:disabled)') as NodeListOf<HTMLInputElement>;
    
    checkboxes.forEach(checkbox => {
      checkbox.checked = checked;
      const licenseId = checkbox.dataset.licenseId!;
      
      if (checked) {
        this.selectedLicenses.add(licenseId);
      } else {
        this.selectedLicenses.delete(licenseId);
      }
    });

    this.updateSelectionUI();
  }

  /**
   * Clear all selections
   */
  private clearSelection(): void {
    this.selectedLicenses.clear();
    this.updateSelectionUI();
    
    if (this.container) {
      const checkboxes = this.container.querySelectorAll('.license-checkbox') as NodeListOf<HTMLInputElement>;
      checkboxes.forEach(checkbox => {
        checkbox.checked = false;
      });

      const selectAllCheckbox = this.container.querySelector('#select-all-checkbox') as HTMLInputElement;
      if (selectAllCheckbox) {
        selectAllCheckbox.checked = false;
      }
    }
  }

  /**
   * Update selection UI elements
   */
  private updateSelectionUI(): void {
    if (!this.container) return;

    const selectedCount = this.selectedLicenses.size;
    const bulkActions = this.container.querySelector('.bulk-actions') as HTMLElement;
    const selectedCountElement = this.container.querySelector('#selected-count') as HTMLElement;

    if (bulkActions && selectedCountElement) {
      if (selectedCount > 0) {
        bulkActions.style.display = 'flex';
        selectedCountElement.textContent = selectedCount.toString();
      } else {
        bulkActions.style.display = 'none';
      }
    }
  }

  /**
   * Show single license revocation confirmation
   */
  private showSingleRevocationConfirmation(licenseId: string): void {
    const license = this.licenses.find(l => l.id === licenseId);
    if (!license) return;

    this.showRevocationConfirmation(
      `Xác nhận thu hồi giấy phép`,
      `Bạn có chắc chắn muốn thu hồi giấy phép "${this.truncateText(license.id, 20)}"?`,
      () => this.revokeSingleLicense(licenseId)
    );
  }

  /**
   * Show bulk revocation confirmation
   */
  private showBulkRevocationConfirmation(): void {
    const count = this.selectedLicenses.size;
    this.showRevocationConfirmation(
      `Xác nhận thu hồi hàng loạt`,
      `Bạn có chắc chắn muốn thu hồi ${count} giấy phép đã chọn?`,
      () => this.revokeBulkLicenses()
    );
  }

  /**
   * Show revocation confirmation modal
   */
  private showRevocationConfirmation(title: string, message: string, onConfirm: () => void): void {
    if (!this.container) return;

    const modal = this.container.querySelector('#confirmation-modal') as HTMLElement;
    const modalTitle = this.container.querySelector('#modal-title') as HTMLElement;
    const modalMessage = this.container.querySelector('#modal-message') as HTMLElement;
    const confirmBtn = this.container.querySelector('#confirm-revoke-btn') as HTMLButtonElement;

    modalTitle.textContent = title;
    modalMessage.textContent = message;

    // Remove existing event listeners and add new one
    const newConfirmBtn = confirmBtn.cloneNode(true) as HTMLButtonElement;
    confirmBtn.parentNode?.replaceChild(newConfirmBtn, confirmBtn);
    
    newConfirmBtn.addEventListener('click', () => {
      this.hideModal(modal);
      onConfirm();
    });

    this.showModal(modal);
  }

  /**
   * Execute single license revocation
   */
  private async revokeSingleLicense(licenseId: string): Promise<void> {
    if (!this.container) return;

    const reasonInput = this.container.querySelector('#modal-reason') as HTMLTextAreaElement;
    const reason = reasonInput.value.trim() || undefined;

    try {
      this.showLoading(true);
      await this.service.revokeLicense(licenseId, reason);
      
      // Refresh the current page
      await this.loadLicenses();
      
      this.showSuccessMessage('Giấy phép đã được thu hồi thành công');
    } catch (error) {
      this.showError(error instanceof Error ? error.message : 'Có lỗi xảy ra khi thu hồi giấy phép');
    } finally {
      this.showLoading(false);
    }
  }

  /**
   * Execute bulk license revocation
   */
  private async revokeBulkLicenses(): Promise<void> {
    if (!this.container) return;

    const reasonInput = this.container.querySelector('#revocation-reason') as HTMLInputElement;
    const reason = reasonInput.value.trim() || undefined;

    const request: BulkRevocationRequest = {
      licenseIds: Array.from(this.selectedLicenses),
      reason
    };

    try {
      this.showLoading(true);
      const result = await this.service.bulkRevokeLicenses(request);
      
      // Clear selection and refresh
      this.clearSelection();
      await this.loadLicenses();
      
      // Show results
      this.showRevocationResults(result);
      
      // Call callback if provided
      if (this.config.onRevocationComplete) {
        this.config.onRevocationComplete(result);
      }
    } catch (error) {
      this.showError(error instanceof Error ? error.message : 'Có lỗi xảy ra khi thu hồi giấy phép');
    } finally {
      this.showLoading(false);
    }
  }

  /**
   * Execute revocation (called from confirmation modal)
   */
  private executeRevocation(): void {
    // This method is called from the confirmation modal
    // The actual revocation logic is handled by the specific methods above
  }

  /**
   * Show revocation results modal
   */
  private showRevocationResults(result: BulkRevocationResult): void {
    if (!this.container) return;

    const modal = this.container.querySelector('#results-modal') as HTMLElement;
    const resultsContent = this.container.querySelector('#results-content') as HTMLElement;

    let html = `
      <div class="revocation-summary">
        <div class="summary-item success">
          <strong>${result.revokedCount}</strong> giấy phép đã thu hồi thành công
        </div>
    `;

    if (result.failedCount > 0) {
      html += `
        <div class="summary-item error">
          <strong>${result.failedCount}</strong> giấy phép thu hồi thất bại
        </div>
      `;
    }

    html += `</div>`;

    if (result.failedLicenses.length > 0) {
      html += `
        <div class="failed-licenses">
          <h4>Giấy phép thu hồi thất bại:</h4>
          <ul>
            ${result.failedLicenses.map(failed => `
              <li>
                <strong>${this.truncateText(failed.id, 20)}</strong>: ${failed.error}
              </li>
            `).join('')}
          </ul>
        </div>
      `;
    }

    resultsContent.innerHTML = html;
    this.showModal(modal);
  }

  /**
   * Render pagination controls
   */
  private renderPagination(pagination: any): void {
    if (!this.container) return;

    const paginationContainer = this.container.querySelector('#pagination') as HTMLElement;
    
    if (pagination.totalPages <= 1) {
      paginationContainer.innerHTML = '';
      return;
    }

    let html = '';

    // Previous button
    if (pagination.page > 1) {
      html += `<button class="pagination-btn" data-page="${pagination.page - 1}">« Trước</button>`;
    }

    // Page numbers
    const startPage = Math.max(1, pagination.page - 2);
    const endPage = Math.min(pagination.totalPages, pagination.page + 2);

    if (startPage > 1) {
      html += `<button class="pagination-btn" data-page="1">1</button>`;
      if (startPage > 2) {
        html += `<span class="pagination-ellipsis">...</span>`;
      }
    }

    for (let i = startPage; i <= endPage; i++) {
      html += `
        <button 
          class="pagination-btn ${i === pagination.page ? 'active' : ''}" 
          data-page="${i}"
        >
          ${i}
        </button>
      `;
    }

    if (endPage < pagination.totalPages) {
      if (endPage < pagination.totalPages - 1) {
        html += `<span class="pagination-ellipsis">...</span>`;
      }
      html += `<button class="pagination-btn" data-page="${pagination.totalPages}">${pagination.totalPages}</button>`;
    }

    // Next button
    if (pagination.page < pagination.totalPages) {
      html += `<button class="pagination-btn" data-page="${pagination.page + 1}">Sau »</button>`;
    }

    paginationContainer.innerHTML = html;

    // Attach pagination event listeners
    const paginationButtons = paginationContainer.querySelectorAll('.pagination-btn') as NodeListOf<HTMLButtonElement>;
    paginationButtons.forEach(button => {
      button.addEventListener('click', (e) => {
        const page = parseInt((e.target as HTMLButtonElement).dataset.page!);
        this.currentPage = page;
        this.loadLicenses();
      });
    });
  }

  /**
   * Update results info
   */
  private updateResultsInfo(total: number): void {
    if (!this.container) return;

    const resultsCount = this.container.querySelector('#results-count') as HTMLElement;
    if (resultsCount) {
      resultsCount.textContent = `${total} kết quả`;
    }
  }

  /**
   * Show/hide loading state
   */
  private showLoading(show: boolean): void {
    if (!this.container) return;

    const loading = this.container.querySelector('#loading') as HTMLElement;
    if (loading) {
      loading.style.display = show ? 'flex' : 'none';
    }
  }

  /**
   * Show error message
   */
  private showError(message: string): void {
    if (!this.container) return;

    const errorElement = this.container.querySelector('#error-message') as HTMLElement;
    if (errorElement) {
      errorElement.textContent = message;
      errorElement.style.display = 'block';
    }

    if (this.config.onError) {
      this.config.onError(new Error(message));
    }
  }

  /**
   * Hide error message
   */
  private hideError(): void {
    if (!this.container) return;

    const errorElement = this.container.querySelector('#error-message') as HTMLElement;
    if (errorElement) {
      errorElement.style.display = 'none';
    }
  }

  /**
   * Show success message
   */
  private showSuccessMessage(message: string): void {
    // Create a temporary success notification
    if (!this.container) return;

    const notification = document.createElement('div');
    notification.className = 'success-notification';
    notification.textContent = message;
    
    this.container.appendChild(notification);
    
    setTimeout(() => {
      notification.remove();
    }, 3000);
  }

  /**
   * Show modal
   */
  private showModal(modal: HTMLElement): void {
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  }

  /**
   * Hide modal
   */
  private hideModal(modal: HTMLElement): void {
    modal.style.display = 'none';
    document.body.style.overflow = '';
    
    // Clear modal reason input
    const reasonInput = modal.querySelector('#modal-reason') as HTMLTextAreaElement;
    if (reasonInput) {
      reasonInput.value = '';
    }
  }

  /**
   * Utility methods
   */
  private truncateText(text: string, maxLength: number): string {
    return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
  }

  private formatDate(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('vi-VN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  private getStatusText(status: string): string {
    const statusMap: { [key: string]: string } = {
      'active': 'Đang hoạt động',
      'expired': 'Đã hết hạn',
      'revoked': 'Đã thu hồi'
    };
    return statusMap[status] || status;
  }

  /**
   * Destroy the component and clean up
   */
  public destroy(): void {
    if (this.container) {
      this.container.innerHTML = '';
    }
    this.selectedLicenses.clear();
    this.licenses = [];
  }
}
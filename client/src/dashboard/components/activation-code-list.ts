import { ActivationCode } from '../../../../shared/src/types/activation-code';

export interface ActivationCodeListConfig {
  apiBaseUrl: string;
  onEdit?: (code: ActivationCode) => void;
  onDelete?: (code: ActivationCode) => void;
  onBulkAction?: (action: string, codes: ActivationCode[]) => void;
}

export interface ActivationCodeFilters {
  search?: string;
  status?: 'active' | 'used' | 'revoked' | '';
  customerId?: string;
  productId?: string;
}

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export class ActivationCodeList {
  private config: ActivationCodeListConfig;
  private container: HTMLElement | null = null;
  private codes: ActivationCode[] = [];
  private selectedCodes: Set<string> = new Set();
  private filters: ActivationCodeFilters = {};
  private pagination: PaginationInfo = { page: 1, limit: 20, total: 0, totalPages: 0 };
  private loading = false;

  constructor(config: ActivationCodeListConfig) {
    this.config = config;
  }

  public async render(container: HTMLElement): Promise<void> {
    this.container = container;
    this.container.innerHTML = this.getHTML();
    this.attachEventListeners();
    await this.loadActivationCodes();
  }

  private getHTML(): string {
    return `
      <div class="activation-code-management">
        <div class="management-header">
          <h2>Quản lý Mã kích hoạt</h2>
          <div class="header-actions">
            <button class="btn btn-primary" id="create-code-btn">
              <span class="icon">+</span>
              Tạo mã mới
            </button>
          </div>
        </div>

        <div class="filters-section">
          <div class="filters-row">
            <div class="filter-group">
              <label for="search-input">Tìm kiếm:</label>
              <input 
                type="text" 
                id="search-input" 
                placeholder="Tìm theo mã, khách hàng, sản phẩm..."
                class="form-input"
              />
            </div>
            
            <div class="filter-group">
              <label for="status-filter">Trạng thái:</label>
              <select id="status-filter" class="form-select">
                <option value="">Tất cả</option>
                <option value="active">Hoạt động</option>
                <option value="used">Đã sử dụng</option>
                <option value="revoked">Đã thu hồi</option>
              </select>
            </div>

            <div class="filter-group">
              <label for="customer-filter">Khách hàng:</label>
              <input 
                type="text" 
                id="customer-filter" 
                placeholder="ID khách hàng"
                class="form-input"
              />
            </div>

            <div class="filter-group">
              <label for="product-filter">Sản phẩm:</label>
              <input 
                type="text" 
                id="product-filter" 
                placeholder="ID sản phẩm"
                class="form-input"
              />
            </div>

            <button class="btn btn-secondary" id="apply-filters-btn">Áp dụng</button>
            <button class="btn btn-outline" id="clear-filters-btn">Xóa bộ lọc</button>
          </div>
        </div>

        <div class="bulk-actions-section" id="bulk-actions" style="display: none;">
          <div class="bulk-actions-bar">
            <span class="selected-count">Đã chọn: <span id="selected-count">0</span> mã</span>
            <div class="bulk-actions-buttons">
              <button class="btn btn-warning" id="bulk-revoke-btn">Thu hồi</button>
              <button class="btn btn-danger" id="bulk-delete-btn">Xóa</button>
            </div>
          </div>
        </div>

        <div class="table-section">
          <div class="loading-overlay" id="loading-overlay" style="display: none;">
            <div class="spinner"></div>
            <span>Đang tải...</span>
          </div>

          <table class="activation-codes-table">
            <thead>
              <tr>
                <th>
                  <input type="checkbox" id="select-all-checkbox" />
                </th>
                <th>Mã kích hoạt</th>
                <th>Trạng thái</th>
                <th>Khách hàng</th>
                <th>Sản phẩm</th>
                <th>Ngày tạo</th>
                <th>Ngày sử dụng</th>
                <th>Ngày hết hạn</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody id="codes-table-body">
              <!-- Table rows will be inserted here -->
            </tbody>
          </table>

          <div class="empty-state" id="empty-state" style="display: none;">
            <div class="empty-icon">📋</div>
            <h3>Không có mã kích hoạt nào</h3>
            <p>Chưa có mã kích hoạt nào được tạo hoặc không có kết quả phù hợp với bộ lọc.</p>
            <button class="btn btn-primary" id="create-first-code-btn">Tạo mã đầu tiên</button>
          </div>
        </div>

        <div class="pagination-section" id="pagination-section">
          <div class="pagination-info">
            Hiển thị <span id="showing-from">0</span> - <span id="showing-to">0</span> 
            trong tổng số <span id="total-items">0</span> mã
          </div>
          <div class="pagination-controls">
            <button class="btn btn-outline" id="prev-page-btn" disabled>Trước</button>
            <div class="page-numbers" id="page-numbers"></div>
            <button class="btn btn-outline" id="next-page-btn" disabled>Sau</button>
          </div>
        </div>
      </div>

      <style>
        .activation-code-management {
          padding: 1.5rem;
          max-width: 1400px;
          margin: 0 auto;
        }

        .management-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 2rem;
          padding-bottom: 1rem;
          border-bottom: 1px solid #e5e7eb;
        }

        .management-header h2 {
          margin: 0;
          color: #1f2937;
          font-size: 1.5rem;
          font-weight: 600;
        }

        .header-actions {
          display: flex;
          gap: 0.75rem;
        }

        .filters-section {
          background: #f9fafb;
          padding: 1.5rem;
          border-radius: 8px;
          margin-bottom: 1.5rem;
        }

        .filters-row {
          display: flex;
          gap: 1rem;
          align-items: end;
          flex-wrap: wrap;
        }

        .filter-group {
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
          min-width: 150px;
        }

        .filter-group label {
          font-size: 0.875rem;
          font-weight: 500;
          color: #374151;
        }

        .form-input, .form-select {
          padding: 0.5rem 0.75rem;
          border: 1px solid #d1d5db;
          border-radius: 4px;
          font-size: 0.875rem;
          background: white;
        }

        .form-input:focus, .form-select:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
        }

        .bulk-actions-section {
          background: #fef3c7;
          border: 1px solid #f59e0b;
          border-radius: 6px;
          padding: 1rem;
          margin-bottom: 1rem;
        }

        .bulk-actions-bar {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .selected-count {
          font-weight: 500;
          color: #92400e;
        }

        .bulk-actions-buttons {
          display: flex;
          gap: 0.5rem;
        }

        .table-section {
          position: relative;
          background: white;
          border-radius: 8px;
          border: 1px solid #e5e7eb;
          overflow: hidden;
        }

        .loading-overlay {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(255, 255, 255, 0.9);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 1rem;
          z-index: 10;
        }

        .spinner {
          width: 32px;
          height: 32px;
          border: 3px solid #e5e7eb;
          border-top: 3px solid #3b82f6;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        .activation-codes-table {
          width: 100%;
          border-collapse: collapse;
        }

        .activation-codes-table th,
        .activation-codes-table td {
          padding: 0.75rem;
          text-align: left;
          border-bottom: 1px solid #e5e7eb;
        }

        .activation-codes-table th {
          background: #f9fafb;
          font-weight: 600;
          color: #374151;
          font-size: 0.875rem;
        }

        .activation-codes-table td {
          font-size: 0.875rem;
          color: #6b7280;
        }

        .activation-codes-table tbody tr:hover {
          background: #f9fafb;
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

        .code-display {
          font-family: 'Courier New', monospace;
          font-weight: 600;
          color: #1f2937;
        }

        .action-buttons {
          display: flex;
          gap: 0.5rem;
        }

        .btn {
          padding: 0.5rem 1rem;
          border: none;
          border-radius: 4px;
          font-size: 0.875rem;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s;
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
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

        .btn-secondary {
          background: #6b7280;
          color: white;
        }

        .btn-secondary:hover:not(:disabled) {
          background: #4b5563;
        }

        .btn-outline {
          background: white;
          color: #374151;
          border: 1px solid #d1d5db;
        }

        .btn-outline:hover:not(:disabled) {
          background: #f9fafb;
        }

        .btn-warning {
          background: #f59e0b;
          color: white;
        }

        .btn-warning:hover:not(:disabled) {
          background: #d97706;
        }

        .btn-danger {
          background: #ef4444;
          color: white;
        }

        .btn-danger:hover:not(:disabled) {
          background: #dc2626;
        }

        .btn-sm {
          padding: 0.25rem 0.5rem;
          font-size: 0.75rem;
        }

        .empty-state {
          text-align: center;
          padding: 3rem 1rem;
          color: #6b7280;
        }

        .empty-icon {
          font-size: 3rem;
          margin-bottom: 1rem;
        }

        .empty-state h3 {
          margin: 0 0 0.5rem 0;
          color: #374151;
        }

        .empty-state p {
          margin: 0 0 1.5rem 0;
        }

        .pagination-section {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-top: 1.5rem;
          padding-top: 1rem;
          border-top: 1px solid #e5e7eb;
        }

        .pagination-info {
          font-size: 0.875rem;
          color: #6b7280;
        }

        .pagination-controls {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .page-numbers {
          display: flex;
          gap: 0.25rem;
        }

        .page-number {
          padding: 0.5rem 0.75rem;
          border: 1px solid #d1d5db;
          background: white;
          color: #374151;
          text-decoration: none;
          border-radius: 4px;
          font-size: 0.875rem;
          cursor: pointer;
          transition: all 0.2s;
        }

        .page-number:hover {
          background: #f9fafb;
        }

        .page-number.active {
          background: #3b82f6;
          color: white;
          border-color: #3b82f6;
        }

        .icon {
          font-size: 1rem;
        }

        @media (max-width: 768px) {
          .filters-row {
            flex-direction: column;
            align-items: stretch;
          }

          .filter-group {
            min-width: auto;
          }

          .bulk-actions-bar {
            flex-direction: column;
            gap: 1rem;
            align-items: stretch;
          }

          .activation-codes-table {
            font-size: 0.75rem;
          }

          .activation-codes-table th,
          .activation-codes-table td {
            padding: 0.5rem 0.25rem;
          }

          .pagination-section {
            flex-direction: column;
            gap: 1rem;
          }
        }
      </style>
    `;
  }  private
 attachEventListeners(): void {
    if (!this.container) return;

    // Search and filter controls
    const searchInput = this.container.querySelector('#search-input') as HTMLInputElement;
    const statusFilter = this.container.querySelector('#status-filter') as HTMLSelectElement;
    const customerFilter = this.container.querySelector('#customer-filter') as HTMLInputElement;
    const productFilter = this.container.querySelector('#product-filter') as HTMLInputElement;
    const applyFiltersBtn = this.container.querySelector('#apply-filters-btn') as HTMLButtonElement;
    const clearFiltersBtn = this.container.querySelector('#clear-filters-btn') as HTMLButtonElement;

    // Create code button
    const createCodeBtn = this.container.querySelector('#create-code-btn') as HTMLButtonElement;
    const createFirstCodeBtn = this.container.querySelector('#create-first-code-btn') as HTMLButtonElement;

    // Bulk actions
    const selectAllCheckbox = this.container.querySelector('#select-all-checkbox') as HTMLInputElement;
    const bulkRevokeBtn = this.container.querySelector('#bulk-revoke-btn') as HTMLButtonElement;
    const bulkDeleteBtn = this.container.querySelector('#bulk-delete-btn') as HTMLButtonElement;

    // Pagination
    const prevPageBtn = this.container.querySelector('#prev-page-btn') as HTMLButtonElement;
    const nextPageBtn = this.container.querySelector('#next-page-btn') as HTMLButtonElement;

    // Apply filters on button click
    applyFiltersBtn?.addEventListener('click', () => {
      this.filters = {
        search: searchInput?.value.trim() || undefined,
        status: (statusFilter?.value as any) || undefined,
        customerId: customerFilter?.value.trim() || undefined,
        productId: productFilter?.value.trim() || undefined
      };
      this.pagination.page = 1;
      this.loadActivationCodes();
    });

    // Apply filters on Enter key
    [searchInput, customerFilter, productFilter].forEach(input => {
      input?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          applyFiltersBtn?.click();
        }
      });
    });

    // Clear filters
    clearFiltersBtn?.addEventListener('click', () => {
      if (searchInput) searchInput.value = '';
      if (statusFilter) statusFilter.value = '';
      if (customerFilter) customerFilter.value = '';
      if (productFilter) productFilter.value = '';
      
      this.filters = {};
      this.pagination.page = 1;
      this.loadActivationCodes();
    });

    // Create code buttons
    [createCodeBtn, createFirstCodeBtn].forEach(btn => {
      btn?.addEventListener('click', () => {
        this.showCreateCodeDialog();
      });
    });

    // Select all checkbox
    selectAllCheckbox?.addEventListener('change', (e) => {
      const checked = (e.target as HTMLInputElement).checked;
      this.toggleSelectAll(checked);
    });

    // Bulk actions
    bulkRevokeBtn?.addEventListener('click', () => {
      this.handleBulkAction('revoke');
    });

    bulkDeleteBtn?.addEventListener('click', () => {
      this.handleBulkAction('delete');
    });

    // Pagination
    prevPageBtn?.addEventListener('click', () => {
      if (this.pagination.page > 1) {
        this.pagination.page--;
        this.loadActivationCodes();
      }
    });

    nextPageBtn?.addEventListener('click', () => {
      if (this.pagination.page < this.pagination.totalPages) {
        this.pagination.page++;
        this.loadActivationCodes();
      }
    });
  }

  private async loadActivationCodes(): Promise<void> {
    if (this.loading) return;

    this.loading = true;
    this.showLoading(true);

    try {
      const queryParams = new URLSearchParams({
        page: this.pagination.page.toString(),
        limit: this.pagination.limit.toString(),
        ...Object.fromEntries(
          Object.entries(this.filters).filter(([_, value]) => value !== undefined)
        )
      });

      const response = await fetch(`${this.config.apiBaseUrl}/api/activation-codes?${queryParams}`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      
      if (result.success) {
        this.codes = result.data.map((code: any) => ({
          ...code,
          createdAt: new Date(code.createdAt),
          usedAt: code.usedAt ? new Date(code.usedAt) : undefined,
          expiresAt: code.expiresAt ? new Date(code.expiresAt) : undefined
        }));
        
        this.pagination = result.pagination;
        this.selectedCodes.clear();
        this.renderTable();
        this.updatePagination();
        this.updateBulkActions();
      } else {
        throw new Error(result.message || 'Failed to load activation codes');
      }
    } catch (error) {
      console.error('Error loading activation codes:', error);
      this.showError('Không thể tải danh sách mã kích hoạt. Vui lòng thử lại.');
    } finally {
      this.loading = false;
      this.showLoading(false);
    }
  }

  private renderTable(): void {
    const tableBody = this.container?.querySelector('#codes-table-body') as HTMLElement;
    const emptyState = this.container?.querySelector('#empty-state') as HTMLElement;
    const tableSection = this.container?.querySelector('.activation-codes-table') as HTMLElement;

    if (!tableBody) return;

    if (this.codes.length === 0) {
      tableSection.style.display = 'none';
      emptyState.style.display = 'block';
      return;
    }

    tableSection.style.display = 'table';
    emptyState.style.display = 'none';

    tableBody.innerHTML = this.codes.map(code => `
      <tr>
        <td>
          <input 
            type="checkbox" 
            class="code-checkbox" 
            data-code-id="${code.id}"
            ${this.selectedCodes.has(code.id) ? 'checked' : ''}
          />
        </td>
        <td>
          <span class="code-display">${code.code}</span>
        </td>
        <td>
          <span class="status-badge status-${code.status}">
            ${this.getStatusText(code.status)}
          </span>
        </td>
        <td>${code.customerId}</td>
        <td>${code.productId}</td>
        <td>${this.formatDate(code.createdAt)}</td>
        <td>${code.usedAt ? this.formatDate(code.usedAt) : '-'}</td>
        <td>${code.expiresAt ? this.formatDate(code.expiresAt) : 'Không giới hạn'}</td>
        <td>
          <div class="action-buttons">
            <button 
              class="btn btn-outline btn-sm" 
              onclick="window.activationCodeList.editCode('${code.id}')"
            >
              Sửa
            </button>
            <button 
              class="btn btn-danger btn-sm" 
              onclick="window.activationCodeList.deleteCode('${code.id}')"
              ${code.status === 'used' ? 'disabled' : ''}
            >
              Xóa
            </button>
          </div>
        </td>
      </tr>
    `).join('');

    // Attach checkbox event listeners
    const checkboxes = tableBody.querySelectorAll('.code-checkbox') as NodeListOf<HTMLInputElement>;
    checkboxes.forEach(checkbox => {
      checkbox.addEventListener('change', (e) => {
        const codeId = (e.target as HTMLInputElement).dataset.codeId!;
        const checked = (e.target as HTMLInputElement).checked;
        
        if (checked) {
          this.selectedCodes.add(codeId);
        } else {
          this.selectedCodes.delete(codeId);
        }
        
        this.updateBulkActions();
        this.updateSelectAllCheckbox();
      });
    });

    // Make methods available globally for onclick handlers
    (window as any).activationCodeList = {
      editCode: (id: string) => this.editCode(id),
      deleteCode: (id: string) => this.deleteCode(id)
    };
  }

  private updatePagination(): void {
    const showingFrom = this.container?.querySelector('#showing-from') as HTMLElement;
    const showingTo = this.container?.querySelector('#showing-to') as HTMLElement;
    const totalItems = this.container?.querySelector('#total-items') as HTMLElement;
    const pageNumbers = this.container?.querySelector('#page-numbers') as HTMLElement;
    const prevPageBtn = this.container?.querySelector('#prev-page-btn') as HTMLButtonElement;
    const nextPageBtn = this.container?.querySelector('#next-page-btn') as HTMLButtonElement;
    const paginationSection = this.container?.querySelector('#pagination-section') as HTMLElement;

    if (!showingFrom || !showingTo || !totalItems || !pageNumbers) return;

    // Hide pagination if no items
    if (this.pagination.total === 0) {
      paginationSection.style.display = 'none';
      return;
    }

    paginationSection.style.display = 'flex';

    // Update showing info
    const from = (this.pagination.page - 1) * this.pagination.limit + 1;
    const to = Math.min(this.pagination.page * this.pagination.limit, this.pagination.total);
    
    showingFrom.textContent = from.toString();
    showingTo.textContent = to.toString();
    totalItems.textContent = this.pagination.total.toString();

    // Update page numbers
    pageNumbers.innerHTML = this.generatePageNumbers();

    // Update navigation buttons
    prevPageBtn.disabled = this.pagination.page <= 1;
    nextPageBtn.disabled = this.pagination.page >= this.pagination.totalPages;
  }

  private generatePageNumbers(): string {
    const current = this.pagination.page;
    const total = this.pagination.totalPages;
    const pages: (number | string)[] = [];

    if (total <= 7) {
      // Show all pages if 7 or fewer
      for (let i = 1; i <= total; i++) {
        pages.push(i);
      }
    } else {
      // Always show first page
      pages.push(1);

      if (current > 4) {
        pages.push('...');
      }

      // Show pages around current
      const start = Math.max(2, current - 1);
      const end = Math.min(total - 1, current + 1);

      for (let i = start; i <= end; i++) {
        pages.push(i);
      }

      if (current < total - 3) {
        pages.push('...');
      }

      // Always show last page
      if (total > 1) {
        pages.push(total);
      }
    }

    return pages.map(page => {
      if (page === '...') {
        return '<span class="page-ellipsis">...</span>';
      }
      
      const isActive = page === current;
      return `
        <button 
          class="page-number ${isActive ? 'active' : ''}" 
          onclick="window.activationCodeList.goToPage(${page})"
          ${isActive ? 'disabled' : ''}
        >
          ${page}
        </button>
      `;
    }).join('');
  }

  private updateBulkActions(): void {
    const bulkActionsSection = this.container?.querySelector('#bulk-actions') as HTMLElement;
    const selectedCount = this.container?.querySelector('#selected-count') as HTMLElement;

    if (!bulkActionsSection || !selectedCount) return;

    const count = this.selectedCodes.size;
    
    if (count > 0) {
      bulkActionsSection.style.display = 'block';
      selectedCount.textContent = count.toString();
    } else {
      bulkActionsSection.style.display = 'none';
    }
  }

  private updateSelectAllCheckbox(): void {
    const selectAllCheckbox = this.container?.querySelector('#select-all-checkbox') as HTMLInputElement;
    if (!selectAllCheckbox) return;

    const totalCodes = this.codes.length;
    const selectedCount = this.selectedCodes.size;

    if (selectedCount === 0) {
      selectAllCheckbox.checked = false;
      selectAllCheckbox.indeterminate = false;
    } else if (selectedCount === totalCodes) {
      selectAllCheckbox.checked = true;
      selectAllCheckbox.indeterminate = false;
    } else {
      selectAllCheckbox.checked = false;
      selectAllCheckbox.indeterminate = true;
    }
  }

  private toggleSelectAll(checked: boolean): void {
    if (checked) {
      this.codes.forEach(code => this.selectedCodes.add(code.id));
    } else {
      this.selectedCodes.clear();
    }

    // Update checkboxes in table
    const checkboxes = this.container?.querySelectorAll('.code-checkbox') as NodeListOf<HTMLInputElement>;
    checkboxes.forEach(checkbox => {
      checkbox.checked = checked;
    });

    this.updateBulkActions();
  }

  private showLoading(show: boolean): void {
    const loadingOverlay = this.container?.querySelector('#loading-overlay') as HTMLElement;
    if (loadingOverlay) {
      loadingOverlay.style.display = show ? 'flex' : 'none';
    }
  }

  private showError(message: string): void {
    // Create error notification
    const notification = document.createElement('div');
    notification.className = 'error-notification';
    notification.innerHTML = `
      <div class="notification-content">
        <span class="notification-icon">❌</span>
        <span class="notification-message">${message}</span>
        <button class="notification-close" onclick="this.parentElement.parentElement.remove()">×</button>
      </div>
    `;

    // Add styles if not already present
    if (!document.getElementById('error-notification-styles')) {
      const styles = document.createElement('style');
      styles.id = 'error-notification-styles';
      styles.textContent = `
        .error-notification {
          position: fixed;
          top: 20px;
          right: 20px;
          background: #fef2f2;
          border: 1px solid #fecaca;
          border-radius: 4px;
          padding: 1rem;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
          z-index: 10000;
          max-width: 400px;
        }

        .error-notification .notification-content {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .error-notification .notification-message {
          flex: 1;
          color: #991b1b;
          font-size: 0.9rem;
        }

        .error-notification .notification-close {
          background: none;
          border: none;
          font-size: 1.2rem;
          cursor: pointer;
          color: #991b1b;
          padding: 0;
          width: 20px;
          height: 20px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .error-notification .notification-close:hover {
          background: rgba(153, 27, 27, 0.1);
          border-radius: 2px;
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

  private getStatusText(status: string): string {
    switch (status) {
      case 'active': return 'Hoạt động';
      case 'used': return 'Đã sử dụng';
      case 'revoked': return 'Đã thu hồi';
      default: return status;
    }
  }

  private formatDate(date: Date): string {
    return new Intl.DateTimeFormat('vi-VN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  }

  // Public methods for external access
  public goToPage(page: number): void {
    if (page >= 1 && page <= this.pagination.totalPages) {
      this.pagination.page = page;
      this.loadActivationCodes();
    }
  }

  public editCode(id: string): void {
    const code = this.codes.find(c => c.id === id);
    if (code && this.config.onEdit) {
      this.config.onEdit(code);
    }
  }

  public deleteCode(id: string): void {
    const code = this.codes.find(c => c.id === id);
    if (code && this.config.onDelete) {
      this.config.onDelete(code);
    }
  }

  private handleBulkAction(action: string): void {
    if (this.selectedCodes.size === 0) return;

    const selectedCodeObjects = this.codes.filter(code => this.selectedCodes.has(code.id));
    
    if (this.config.onBulkAction) {
      this.config.onBulkAction(action, selectedCodeObjects);
    }
  }

  private showCreateCodeDialog(): void {
    // This will be implemented when we create the form component
    console.log('Create code dialog - to be implemented');
  }

  public refresh(): void {
    this.loadActivationCodes();
  }

  public getSelectedCodes(): ActivationCode[] {
    return this.codes.filter(code => this.selectedCodes.has(code.id));
  }

  public clearSelection(): void {
    this.selectedCodes.clear();
    this.updateBulkActions();
    this.updateSelectAllCheckbox();
    
    // Update checkboxes in table
    const checkboxes = this.container?.querySelectorAll('.code-checkbox') as NodeListOf<HTMLInputElement>;
    checkboxes.forEach(checkbox => {
      checkbox.checked = false;
    });
  }
}
import { LicenseRevocation } from '../license-revocation';
import { LicenseRevocationService } from '../../services/license-revocation.service';

// Mock the service
jest.mock('../../services/license-revocation.service');

describe('LicenseRevocation', () => {
  let component: LicenseRevocation;
  let container: HTMLElement;
  let mockService: jest.Mocked<LicenseRevocationService>;

  const mockConfig = {
    apiBaseUrl: 'http://localhost:3000',
    pageSize: 10
  };

  const mockLicenses = [
    {
      id: 'lic_123',
      activationCodeId: 'ac_456',
      deviceFingerprint: 'fp_789',
      status: 'active' as const,
      activatedAt: '2024-01-01T00:00:00Z',
      lastValidatedAt: '2024-01-02T00:00:00Z',
      expiresAt: '2024-12-31T23:59:59Z',
      permissions: ['basic']
    },
    {
      id: 'lic_456',
      activationCodeId: 'ac_789',
      deviceFingerprint: 'fp_012',
      status: 'revoked' as const,
      activatedAt: '2024-01-01T00:00:00Z',
      lastValidatedAt: '2024-01-02T00:00:00Z',
      permissions: ['basic']
    }
  ];

  const mockSearchResult = {
    data: mockLicenses,
    pagination: {
      page: 1,
      limit: 10,
      total: 2,
      totalPages: 1
    }
  };

  beforeEach(() => {
    // Setup DOM
    document.body.innerHTML = '<div id="test-container"></div>';
    container = document.getElementById('test-container')!;

    // Setup mocks
    mockService = new LicenseRevocationService(mockConfig.apiBaseUrl) as jest.Mocked<LicenseRevocationService>;
    (LicenseRevocationService as jest.Mock).mockImplementation(() => mockService);

    mockService.searchLicenses.mockResolvedValue(mockSearchResult);

    // Create component
    component = new LicenseRevocation(mockConfig);

    // Mock localStorage for auth token
    Object.defineProperty(window, 'localStorage', {
      value: {
        getItem: jest.fn(() => 'mock-token'),
        setItem: jest.fn(),
        removeItem: jest.fn(),
        clear: jest.fn()
      },
      writable: true
    });
  });

  afterEach(() => {
    component.destroy();
    jest.clearAllMocks();
  });

  describe('Initialization', () => {
    test('should create component with default config', () => {
      expect(component).toBeInstanceOf(LicenseRevocation);
    });

    test('should render initial HTML structure', () => {
      component.render(container);

      expect(container.querySelector('.license-revocation')).toBeTruthy();
      expect(container.querySelector('#search-input')).toBeTruthy();
      expect(container.querySelector('#status-filter')).toBeTruthy();
      expect(container.querySelector('.license-table')).toBeTruthy();
    });

    test('should load licenses on initial render', async () => {
      component.render(container);

      // Wait for async operations
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(mockService.searchLicenses).toHaveBeenCalledWith({}, 1, 10);
    });
  });

  describe('Search Functionality', () => {
    beforeEach(() => {
      component.render(container);
    });

    test('should handle search input', async () => {
      const searchInput = container.querySelector('#search-input') as HTMLInputElement;
      const searchBtn = container.querySelector('#search-btn') as HTMLButtonElement;

      searchInput.value = 'lic_123';
      searchBtn.click();

      await new Promise(resolve => setTimeout(resolve, 0));

      expect(mockService.searchLicenses).toHaveBeenCalledWith(
        { search: 'lic_123' },
        1,
        10
      );
    });

    test('should handle status filter', async () => {
      const statusFilter = container.querySelector('#status-filter') as HTMLSelectElement;
      const searchBtn = container.querySelector('#search-btn') as HTMLButtonElement;

      statusFilter.value = 'active';
      searchBtn.click();

      await new Promise(resolve => setTimeout(resolve, 0));

      expect(mockService.searchLicenses).toHaveBeenCalledWith(
        { status: 'active' },
        1,
        10
      );
    });

    test('should clear filters', async () => {
      const searchInput = container.querySelector('#search-input') as HTMLInputElement;
      const statusFilter = container.querySelector('#status-filter') as HTMLSelectElement;
      const clearBtn = container.querySelector('#clear-filters-btn') as HTMLButtonElement;

      // Set some values
      searchInput.value = 'test';
      statusFilter.value = 'active';

      clearBtn.click();

      expect(searchInput.value).toBe('');
      expect(statusFilter.value).toBe('');

      await new Promise(resolve => setTimeout(resolve, 0));

      expect(mockService.searchLicenses).toHaveBeenCalledWith({}, 1, 10);
    });

    test('should handle Enter key in search input', async () => {
      const searchInput = container.querySelector('#search-input') as HTMLInputElement;

      searchInput.value = 'test';
      
      const enterEvent = new KeyboardEvent('keypress', { key: 'Enter' });
      searchInput.dispatchEvent(enterEvent);

      await new Promise(resolve => setTimeout(resolve, 0));

      expect(mockService.searchLicenses).toHaveBeenCalledWith(
        { search: 'test' },
        1,
        10
      );
    });
  });

  describe('License Table', () => {
    beforeEach(async () => {
      component.render(container);
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    test('should render license table with data', () => {
      const tableBody = container.querySelector('#license-table-body');
      const rows = tableBody?.querySelectorAll('tr');

      expect(rows).toHaveLength(2);
      expect(container.textContent).toContain('lic_123');
      expect(container.textContent).toContain('lic_456');
    });

    test('should show correct status badges', () => {
      const statusBadges = container.querySelectorAll('.status-badge');
      
      expect(statusBadges[0]).toHaveClass('status-active');
      expect(statusBadges[1]).toHaveClass('status-revoked');
    });

    test('should disable checkboxes for revoked licenses', () => {
      const checkboxes = container.querySelectorAll('.license-checkbox') as NodeListOf<HTMLInputElement>;
      
      expect(checkboxes[0].disabled).toBe(false); // active license
      expect(checkboxes[1].disabled).toBe(true);  // revoked license
    });

    test('should disable revoke buttons for revoked licenses', () => {
      const revokeButtons = container.querySelectorAll('.revoke-single-btn') as NodeListOf<HTMLButtonElement>;
      
      expect(revokeButtons[0].disabled).toBe(false); // active license
      expect(revokeButtons[1].disabled).toBe(true);  // revoked license
    });
  });

  describe('Selection Functionality', () => {
    beforeEach(async () => {
      component.render(container);
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    test('should handle individual license selection', () => {
      const checkbox = container.querySelector('.license-checkbox:not(:disabled)') as HTMLInputElement;
      const bulkActions = container.querySelector('.bulk-actions') as HTMLElement;

      // Initially hidden
      expect((bulkActions as HTMLElement).style.display).toBe('none');

      // Select license
      checkbox.checked = true;
      checkbox.dispatchEvent(new Event('change'));

      expect((bulkActions as HTMLElement).style.display).toBe('flex');
      expect(container.querySelector('#selected-count')?.textContent).toBe('1');
    });

    test('should handle select all functionality', () => {
      const selectAllCheckbox = container.querySelector('#select-all-checkbox') as HTMLInputElement;
      const licenseCheckboxes = container.querySelectorAll('.license-checkbox:not(:disabled)') as NodeListOf<HTMLInputElement>;

      selectAllCheckbox.checked = true;
      selectAllCheckbox.dispatchEvent(new Event('change'));

      licenseCheckboxes.forEach(checkbox => {
        expect(checkbox.checked).toBe(true);
      });

      expect(container.querySelector('#selected-count')?.textContent).toBe('1'); // Only 1 non-disabled checkbox
    });

    test('should clear selection', () => {
      const checkbox = container.querySelector('.license-checkbox:not(:disabled)') as HTMLInputElement;
      const clearSelectionBtn = container.querySelector('#clear-selection-btn') as HTMLButtonElement;

      // Select license first
      checkbox.checked = true;
      checkbox.dispatchEvent(new Event('change'));

      // Clear selection
      clearSelectionBtn.click();

      expect(checkbox.checked).toBe(false);
      expect((container.querySelector('.bulk-actions') as HTMLElement)?.style.display).toBe('none');
    });
  });

  describe('Single License Revocation', () => {
    beforeEach(async () => {
      component.render(container);
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    test('should show confirmation modal for single revocation', () => {
      const revokeBtn = container.querySelector('.revoke-single-btn:not(:disabled)') as HTMLButtonElement;
      const modal = container.querySelector('#confirmation-modal') as HTMLElement;

      revokeBtn.click();

      expect(modal.style.display).toBe('flex');
      expect(container.querySelector('#modal-title')?.textContent).toContain('Xác nhận thu hồi');
    });

    test('should execute single license revocation', async () => {
      const mockRevokedLicense = { ...mockLicenses[0], status: 'revoked' as const };
      mockService.revokeLicense.mockResolvedValue(mockRevokedLicense);

      const revokeBtn = container.querySelector('.revoke-single-btn:not(:disabled)') as HTMLButtonElement;
      
      revokeBtn.click();

      const confirmBtn = container.querySelector('#confirm-revoke-btn') as HTMLButtonElement;
      confirmBtn.click();

      await new Promise(resolve => setTimeout(resolve, 0));

      expect(mockService.revokeLicense).toHaveBeenCalledWith('lic_123', undefined);
    });
  });

  describe('Bulk License Revocation', () => {
    beforeEach(async () => {
      component.render(container);
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    test('should show confirmation modal for bulk revocation', () => {
      const checkbox = container.querySelector('.license-checkbox:not(:disabled)') as HTMLInputElement;
      const bulkRevokeBtn = container.querySelector('#bulk-revoke-btn') as HTMLButtonElement;
      const modal = container.querySelector('#confirmation-modal') as HTMLElement;

      // Select license first
      checkbox.checked = true;
      checkbox.dispatchEvent(new Event('change'));

      bulkRevokeBtn.click();

      expect(modal.style.display).toBe('flex');
      expect(container.querySelector('#modal-message')?.textContent).toContain('1 giấy phép');
    });

    test('should execute bulk license revocation', async () => {
      const mockBulkResult = {
        revokedCount: 1,
        failedCount: 0,
        revokedLicenses: [{ ...mockLicenses[0], status: 'revoked' as const }],
        failedLicenses: []
      };
      mockService.bulkRevokeLicenses.mockResolvedValue(mockBulkResult);

      const checkbox = container.querySelector('.license-checkbox:not(:disabled)') as HTMLInputElement;
      const reasonInput = container.querySelector('#revocation-reason') as HTMLInputElement;
      const bulkRevokeBtn = container.querySelector('#bulk-revoke-btn') as HTMLButtonElement;

      // Select license and set reason
      checkbox.checked = true;
      checkbox.dispatchEvent(new Event('change'));
      reasonInput.value = 'Test reason';

      bulkRevokeBtn.click();

      const confirmBtn = container.querySelector('#confirm-revoke-btn') as HTMLButtonElement;
      confirmBtn.click();

      await new Promise(resolve => setTimeout(resolve, 0));

      expect(mockService.bulkRevokeLicenses).toHaveBeenCalledWith({
        licenseIds: ['lic_123'],
        reason: 'Test reason'
      });
    });
  });

  describe('Error Handling', () => {
    beforeEach(() => {
      component.render(container);
    });

    test('should show error message when search fails', async () => {
      mockService.searchLicenses.mockRejectedValue(new Error('Search failed'));

      const searchBtn = container.querySelector('#search-btn') as HTMLButtonElement;
      searchBtn.click();

      await new Promise(resolve => setTimeout(resolve, 0));

      const errorElement = container.querySelector('#error-message') as HTMLElement;
      expect(errorElement.style.display).toBe('block');
      expect(errorElement.textContent).toContain('Search failed');
    });

    test('should show error message when revocation fails', async () => {
      mockService.revokeLicense.mockRejectedValue(new Error('Revocation failed'));

      // Wait for initial load
      await new Promise(resolve => setTimeout(resolve, 0));

      const revokeBtn = container.querySelector('.revoke-single-btn:not(:disabled)') as HTMLButtonElement;
      revokeBtn.click();

      const confirmBtn = container.querySelector('#confirm-revoke-btn') as HTMLButtonElement;
      confirmBtn.click();

      await new Promise(resolve => setTimeout(resolve, 0));

      const errorElement = container.querySelector('#error-message') as HTMLElement;
      expect(errorElement.style.display).toBe('block');
      expect(errorElement.textContent).toContain('Revocation failed');
    });
  });

  describe('Pagination', () => {
    beforeEach(async () => {
      const mockPaginatedResult = {
        data: mockLicenses,
        pagination: {
          page: 1,
          limit: 10,
          total: 25,
          totalPages: 3
        }
      };
      mockService.searchLicenses.mockResolvedValue(mockPaginatedResult);

      component.render(container);
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    test('should render pagination controls', () => {
      const pagination = container.querySelector('#pagination');
      const paginationButtons = pagination?.querySelectorAll('.pagination-btn');

      expect(paginationButtons?.length).toBeGreaterThan(0);
    });

    test('should handle page navigation', async () => {
      const nextPageBtn = container.querySelector('[data-page="2"]') as HTMLButtonElement;
      
      nextPageBtn.click();

      await new Promise(resolve => setTimeout(resolve, 0));

      expect(mockService.searchLicenses).toHaveBeenCalledWith({}, 2, 10);
    });
  });

  describe('Utility Functions', () => {
    test('should format dates correctly', async () => {
      component.render(container);
      
      // Wait for async operations
      await new Promise(resolve => setTimeout(resolve, 0));
      
      // Check if dates are formatted in the table (Vietnamese format with time)
      // The format should be DD/MM/YYYY, HH:MM
      expect(container.textContent).toMatch(/\d{2}\/\d{2}\/\d{4}/);
    });

    test('should truncate long text', () => {
      component.render(container);
      
      // License IDs should be truncated in the table
      const licenseIdCells = container.querySelectorAll('.license-id');
      licenseIdCells.forEach(cell => {
        expect(cell.textContent!.length).toBeLessThanOrEqual(15); // 12 chars + "..."
      });
    });

    test('should show correct status text', () => {
      component.render(container);
      
      expect(container.textContent).toContain('Đang hoạt động');
      expect(container.textContent).toContain('Đã thu hồi');
    });
  });

  describe('Modal Functionality', () => {
    beforeEach(async () => {
      component.render(container);
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    test('should close modal when clicking close button', () => {
      const revokeBtn = container.querySelector('.revoke-single-btn:not(:disabled)') as HTMLButtonElement;
      const modal = container.querySelector('#confirmation-modal') as HTMLElement;
      const closeBtn = container.querySelector('#modal-close') as HTMLButtonElement;

      revokeBtn.click();
      expect(modal.style.display).toBe('flex');

      closeBtn.click();
      expect(modal.style.display).toBe('none');
    });

    test('should close modal when clicking cancel button', () => {
      const revokeBtn = container.querySelector('.revoke-single-btn:not(:disabled)') as HTMLButtonElement;
      const modal = container.querySelector('#confirmation-modal') as HTMLElement;
      const cancelBtn = container.querySelector('#cancel-revoke-btn') as HTMLButtonElement;

      revokeBtn.click();
      expect(modal.style.display).toBe('flex');

      cancelBtn.click();
      expect(modal.style.display).toBe('none');
    });

    test('should close modal when clicking outside', () => {
      const revokeBtn = container.querySelector('.revoke-single-btn:not(:disabled)') as HTMLButtonElement;
      const modal = container.querySelector('#confirmation-modal') as HTMLElement;

      revokeBtn.click();
      expect(modal.style.display).toBe('flex');

      // Simulate clicking on modal backdrop
      modal.click();
      expect(modal.style.display).toBe('none');
    });
  });

  describe('Component Cleanup', () => {
    test('should clean up when destroyed', () => {
      component.render(container);
      
      expect(container.innerHTML).not.toBe('');
      
      component.destroy();
      
      expect(container.innerHTML).toBe('');
    });
  });
});
import { ActivationCodeList, ActivationCodeListConfig } from '../activation-code-list';
import { ActivationCode } from '../../../../../shared/src/types/activation-code';

// Mock fetch globally
global.fetch = jest.fn();

describe('ActivationCodeList', () => {
  let container: HTMLElement;
  let config: ActivationCodeListConfig;
  let activationCodeList: ActivationCodeList;

  const mockActivationCodes: ActivationCode[] = [
    {
      id: 'ac_1',
      code: 'ABCD-EFGH-IJKL-MNOP',
      customerId: 'cust_1',
      productId: 'prod_1',
      status: 'active',
      createdAt: new Date('2024-01-01T10:00:00Z'),
      usedAt: undefined,
      expiresAt: new Date('2024-12-31T23:59:59Z')
    },
    {
      id: 'ac_2',
      code: 'QRST-UVWX-YZAB-CDEF',
      customerId: 'cust_2',
      productId: 'prod_1',
      status: 'used',
      createdAt: new Date('2024-01-02T10:00:00Z'),
      usedAt: new Date('2024-01-15T14:30:00Z'),
      expiresAt: undefined
    },
    {
      id: 'ac_3',
      code: 'GHIJ-KLMN-OPQR-STUV',
      customerId: 'cust_3',
      productId: 'prod_2',
      status: 'revoked',
      createdAt: new Date('2024-01-03T10:00:00Z'),
      usedAt: undefined,
      expiresAt: new Date('2024-06-30T23:59:59Z')
    }
  ];

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);

    config = {
      apiBaseUrl: 'http://localhost:3000',
      onEdit: jest.fn(),
      onDelete: jest.fn(),
      onBulkAction: jest.fn()
    };

    activationCodeList = new ActivationCodeList(config);

    // Reset fetch mock
    (fetch as jest.Mock).mockClear();
  });

  afterEach(() => {
    document.body.removeChild(container);
    jest.clearAllMocks();
  });

  describe('render', () => {
    it('should render the activation code management interface', async () => {
      // Mock successful API response
      (fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: mockActivationCodes.map(code => ({
            ...code,
            createdAt: code.createdAt.toISOString(),
            usedAt: code.usedAt?.toISOString(),
            expiresAt: code.expiresAt?.toISOString()
          })),
          pagination: {
            page: 1,
            limit: 20,
            total: 3,
            totalPages: 1
          }
        })
      });

      await activationCodeList.render(container);

      // Check if main elements are rendered
      expect(container.querySelector('.activation-code-management')).toBeTruthy();
      expect(container.querySelector('.management-header h2')).toHaveTextContent('Quản lý Mã kích hoạt');
      expect(container.querySelector('#create-code-btn')).toBeTruthy();
      expect(container.querySelector('.filters-section')).toBeTruthy();
      expect(container.querySelector('.activation-codes-table')).toBeTruthy();
    });

    it('should load and display activation codes', async () => {
      (fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: mockActivationCodes.map(code => ({
            ...code,
            createdAt: code.createdAt.toISOString(),
            usedAt: code.usedAt?.toISOString(),
            expiresAt: code.expiresAt?.toISOString()
          })),
          pagination: {
            page: 1,
            limit: 20,
            total: 3,
            totalPages: 1
          }
        })
      });

      await activationCodeList.render(container);

      // Check if codes are displayed in table
      const tableRows = container.querySelectorAll('.activation-codes-table tbody tr');
      expect(tableRows).toHaveLength(3);

      // Check first row content
      const firstRow = tableRows[0];
      expect(firstRow.querySelector('.code-display')).toHaveTextContent('ABCD-EFGH-IJKL-MNOP');
      expect(firstRow.querySelector('.status-badge')).toHaveTextContent('Hoạt động');
    });

    it('should show empty state when no codes exist', async () => {
      (fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: [],
          pagination: {
            page: 1,
            limit: 20,
            total: 0,
            totalPages: 0
          }
        })
      });

      await activationCodeList.render(container);

      expect(container.querySelector('#empty-state')).toBeVisible();
      expect(container.querySelector('.activation-codes-table')).not.toBeVisible();
    });

    it('should handle API errors gracefully', async () => {
      (fetch as jest.Mock).mockRejectedValueOnce(new Error('Network error'));

      await activationCodeList.render(container);

      // Should show error notification
      expect(document.querySelector('.error-notification')).toBeTruthy();
    });
  });

  describe('filtering', () => {
    beforeEach(async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          data: mockActivationCodes.map(code => ({
            ...code,
            createdAt: code.createdAt.toISOString(),
            usedAt: code.usedAt?.toISOString(),
            expiresAt: code.expiresAt?.toISOString()
          })),
          pagination: {
            page: 1,
            limit: 20,
            total: 3,
            totalPages: 1
          }
        })
      });

      await activationCodeList.render(container);
    });

    it('should apply search filter', async () => {
      const searchInput = container.querySelector('#search-input') as HTMLInputElement;
      const applyBtn = container.querySelector('#apply-filters-btn') as HTMLButtonElement;

      searchInput.value = 'ABCD';
      applyBtn.click();

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('search=ABCD'),
        undefined
      );
    });

    it('should apply status filter', async () => {
      const statusFilter = container.querySelector('#status-filter') as HTMLSelectElement;
      const applyBtn = container.querySelector('#apply-filters-btn') as HTMLButtonElement;

      statusFilter.value = 'active';
      applyBtn.click();

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('status=active'),
        undefined
      );
    });

    it('should clear all filters', async () => {
      const searchInput = container.querySelector('#search-input') as HTMLInputElement;
      const statusFilter = container.querySelector('#status-filter') as HTMLSelectElement;
      const clearBtn = container.querySelector('#clear-filters-btn') as HTMLButtonElement;

      // Set some filter values
      searchInput.value = 'test';
      statusFilter.value = 'active';

      clearBtn.click();

      expect(searchInput.value).toBe('');
      expect(statusFilter.value).toBe('');
    });
  });

  describe('bulk operations', () => {
    beforeEach(async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          data: mockActivationCodes.map(code => ({
            ...code,
            createdAt: code.createdAt.toISOString(),
            usedAt: code.usedAt?.toISOString(),
            expiresAt: code.expiresAt?.toISOString()
          })),
          pagination: {
            page: 1,
            limit: 20,
            total: 3,
            totalPages: 1
          }
        })
      });

      await activationCodeList.render(container);
    });

    it('should show bulk actions when codes are selected', () => {
      const checkbox = container.querySelector('.code-checkbox') as HTMLInputElement;
      const bulkActions = container.querySelector('#bulk-actions') as HTMLElement;

      expect(bulkActions).not.toBeVisible();

      // Select a code
      checkbox.checked = true;
      checkbox.dispatchEvent(new Event('change'));

      expect(bulkActions).toBeVisible();
    });

    it('should select all codes when select-all is checked', () => {
      const selectAllCheckbox = container.querySelector('#select-all-checkbox') as HTMLInputElement;
      const codeCheckboxes = container.querySelectorAll('.code-checkbox') as NodeListOf<HTMLInputElement>;

      selectAllCheckbox.checked = true;
      selectAllCheckbox.dispatchEvent(new Event('change'));

      codeCheckboxes.forEach(checkbox => {
        expect(checkbox.checked).toBe(true);
      });
    });

    it('should call onBulkAction when bulk revoke is clicked', () => {
      const checkbox = container.querySelector('.code-checkbox') as HTMLInputElement;
      const bulkRevokeBtn = container.querySelector('#bulk-revoke-btn') as HTMLButtonElement;

      // Select a code
      checkbox.checked = true;
      checkbox.dispatchEvent(new Event('change'));

      bulkRevokeBtn.click();

      expect(config.onBulkAction).toHaveBeenCalledWith('revoke', expect.any(Array));
    });
  });

  describe('pagination', () => {
    it('should update pagination controls based on data', async () => {
      (fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: mockActivationCodes.map(code => ({
            ...code,
            createdAt: code.createdAt.toISOString(),
            usedAt: code.usedAt?.toISOString(),
            expiresAt: code.expiresAt?.toISOString()
          })),
          pagination: {
            page: 2,
            limit: 20,
            total: 50,
            totalPages: 3
          }
        })
      });

      await activationCodeList.render(container);

      const showingFrom = container.querySelector('#showing-from');
      const showingTo = container.querySelector('#showing-to');
      const totalItems = container.querySelector('#total-items');

      expect(showingFrom).toHaveTextContent('21');
      expect(showingTo).toHaveTextContent('40');
      expect(totalItems).toHaveTextContent('50');
    });

    it('should navigate to different pages', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          data: [],
          pagination: {
            page: 1,
            limit: 20,
            total: 50,
            totalPages: 3
          }
        })
      });

      await activationCodeList.render(container);

      // Navigate to page 2
      activationCodeList.goToPage(2);

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('page=2'),
        undefined
      );
    });
  });

  describe('actions', () => {
    beforeEach(async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          data: mockActivationCodes.map(code => ({
            ...code,
            createdAt: code.createdAt.toISOString(),
            usedAt: code.usedAt?.toISOString(),
            expiresAt: code.expiresAt?.toISOString()
          })),
          pagination: {
            page: 1,
            limit: 20,
            total: 3,
            totalPages: 1
          }
        })
      });

      await activationCodeList.render(container);
    });

    it('should call onEdit when edit button is clicked', () => {
      activationCodeList.editCode('ac_1');
      expect(config.onEdit).toHaveBeenCalledWith(mockActivationCodes[0]);
    });

    it('should call onDelete when delete button is clicked', () => {
      activationCodeList.deleteCode('ac_1');
      expect(config.onDelete).toHaveBeenCalledWith(mockActivationCodes[0]);
    });
  });

  describe('utility methods', () => {
    beforeEach(async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          data: mockActivationCodes.map(code => ({
            ...code,
            createdAt: code.createdAt.toISOString(),
            usedAt: code.usedAt?.toISOString(),
            expiresAt: code.expiresAt?.toISOString()
          })),
          pagination: {
            page: 1,
            limit: 20,
            total: 3,
            totalPages: 1
          }
        })
      });

      await activationCodeList.render(container);
    });

    it('should refresh the list', () => {
      const fetchCallCount = (fetch as jest.Mock).mock.calls.length;
      activationCodeList.refresh();
      expect(fetch).toHaveBeenCalledTimes(fetchCallCount + 1);
    });

    it('should get selected codes', () => {
      const checkbox = container.querySelector('.code-checkbox') as HTMLInputElement;
      checkbox.checked = true;
      checkbox.dispatchEvent(new Event('change'));

      const selectedCodes = activationCodeList.getSelectedCodes();
      expect(selectedCodes).toHaveLength(1);
      expect(selectedCodes[0].id).toBe('ac_1');
    });

    it('should clear selection', () => {
      const checkbox = container.querySelector('.code-checkbox') as HTMLInputElement;
      checkbox.checked = true;
      checkbox.dispatchEvent(new Event('change'));

      activationCodeList.clearSelection();

      const selectedCodes = activationCodeList.getSelectedCodes();
      expect(selectedCodes).toHaveLength(0);
      expect(checkbox.checked).toBe(false);
    });
  });
});
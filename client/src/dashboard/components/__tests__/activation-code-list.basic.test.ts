import { ActivationCodeList, ActivationCodeListConfig } from '../activation-code-list';
import { ActivationCode } from '../../../../../shared/src/types/activation-code';

// Mock fetch globally
global.fetch = jest.fn();

describe('ActivationCodeList - Basic Tests', () => {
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

  describe('constructor', () => {
    it('should create ActivationCodeList with config', () => {
      expect(activationCodeList).toBeInstanceOf(ActivationCodeList);
    });
  });

  describe('render', () => {
    it('should render without throwing errors', async () => {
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
            total: 2,
            totalPages: 1
          }
        })
      });

      await expect(activationCodeList.render(container)).resolves.not.toThrow();
    });

    it('should call API with correct URL', async () => {
      (fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: [],
          pagination: { page: 1, limit: 20, total: 0, totalPages: 0 }
        })
      });

      await activationCodeList.render(container);

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('http://localhost:3000/api/activation-codes'),
        undefined
      );
    });

    it('should handle API errors gracefully', async () => {
      (fetch as jest.Mock).mockRejectedValueOnce(new Error('Network error'));

      await expect(activationCodeList.render(container)).resolves.not.toThrow();
    });
  });

  describe('public methods', () => {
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
            total: 2,
            totalPages: 1
          }
        })
      });

      await activationCodeList.render(container);
    });

    it('should have goToPage method', () => {
      expect(typeof activationCodeList.goToPage).toBe('function');
    });

    it('should have editCode method', () => {
      expect(typeof activationCodeList.editCode).toBe('function');
    });

    it('should have deleteCode method', () => {
      expect(typeof activationCodeList.deleteCode).toBe('function');
    });

    it('should have refresh method', () => {
      expect(typeof activationCodeList.refresh).toBe('function');
    });

    it('should have getSelectedCodes method', () => {
      expect(typeof activationCodeList.getSelectedCodes).toBe('function');
    });

    it('should have clearSelection method', () => {
      expect(typeof activationCodeList.clearSelection).toBe('function');
    });

    it('should call onEdit callback when editCode is called', () => {
      activationCodeList.editCode('ac_1');
      expect(config.onEdit).toHaveBeenCalledWith(mockActivationCodes[0]);
    });

    it('should call onDelete callback when deleteCode is called', () => {
      activationCodeList.deleteCode('ac_1');
      expect(config.onDelete).toHaveBeenCalledWith(mockActivationCodes[0]);
    });

    it('should refresh data when refresh is called', () => {
      const fetchCallCount = (fetch as jest.Mock).mock.calls.length;
      activationCodeList.refresh();
      expect(fetch).toHaveBeenCalledTimes(fetchCallCount + 1);
    });

    it('should return empty array initially for getSelectedCodes', () => {
      const selectedCodes = activationCodeList.getSelectedCodes();
      expect(selectedCodes).toEqual([]);
    });
  });

  describe('pagination', () => {
    it('should call API with correct page parameter', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          data: [],
          pagination: { page: 2, limit: 20, total: 50, totalPages: 3 }
        })
      });

      await activationCodeList.render(container);
      activationCodeList.goToPage(2);

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('page=2'),
        undefined
      );
    });

    it('should not navigate to invalid pages', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          data: [],
          pagination: { page: 1, limit: 20, total: 20, totalPages: 1 }
        })
      });

      await activationCodeList.render(container);
      const fetchCallCount = (fetch as jest.Mock).mock.calls.length;

      // Try to go to page 0 (invalid)
      activationCodeList.goToPage(0);
      expect(fetch).toHaveBeenCalledTimes(fetchCallCount);

      // Try to go to page beyond total pages
      activationCodeList.goToPage(5);
      expect(fetch).toHaveBeenCalledTimes(fetchCallCount);
    });
  });
});
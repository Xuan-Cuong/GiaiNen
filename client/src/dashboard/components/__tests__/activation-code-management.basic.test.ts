import { ActivationCodeManagement, ActivationCodeManagementConfig } from '../activation-code-management';
import { ActivationCode } from '../../../../../shared/src/types/activation-code';

// Mock the child components
jest.mock('../activation-code-list', () => ({
  ActivationCodeList: jest.fn().mockImplementation(() => ({
    render: jest.fn(),
    refresh: jest.fn(),
    clearSelection: jest.fn(),
    showCreateCodeDialog: jest.fn()
  }))
}));

jest.mock('../activation-code-form', () => ({
  ActivationCodeForm: jest.fn().mockImplementation(() => ({
    render: jest.fn(),
    destroy: jest.fn()
  }))
}));

// Mock fetch globally
global.fetch = jest.fn();

describe('ActivationCodeManagement - Basic Tests', () => {
  let container: HTMLElement;
  let config: ActivationCodeManagementConfig;
  let activationCodeManagement: ActivationCodeManagement;

  const mockActivationCode: ActivationCode = {
    id: 'ac_1',
    code: 'ABCD-EFGH-IJKL-MNOP',
    customerId: 'cust_1',
    productId: 'prod_1',
    status: 'active',
    createdAt: new Date('2024-01-01T10:00:00Z'),
    usedAt: undefined,
    expiresAt: new Date('2024-12-31T23:59:59Z')
  };

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);

    config = {
      apiBaseUrl: 'http://localhost:3000'
    };

    activationCodeManagement = new ActivationCodeManagement(config);

    // Reset fetch mock
    (fetch as jest.Mock).mockClear();
  });

  afterEach(() => {
    document.body.removeChild(container);
    jest.clearAllMocks();
  });

  describe('constructor', () => {
    it('should create ActivationCodeManagement with config', () => {
      expect(activationCodeManagement).toBeInstanceOf(ActivationCodeManagement);
    });
  });

  describe('render', () => {
    it('should render without throwing errors', async () => {
      await expect(activationCodeManagement.render(container)).resolves.not.toThrow();
    });

    it('should create and render ActivationCodeList', async () => {
      const { ActivationCodeList } = require('../activation-code-list');
      
      await activationCodeManagement.render(container);

      expect(ActivationCodeList).toHaveBeenCalledWith(
        expect.objectContaining({
          apiBaseUrl: 'http://localhost:3000',
          onEdit: expect.any(Function),
          onDelete: expect.any(Function),
          onBulkAction: expect.any(Function)
        })
      );

      const mockList = ActivationCodeList.mock.instances[0];
      expect(mockList.render).toHaveBeenCalledWith(container);
    });
  });

  describe('code editing', () => {
    it('should show form when edit is triggered', async () => {
      const { ActivationCodeList } = require('../activation-code-list');
      const { ActivationCodeForm } = require('../activation-code-form');
      
      await activationCodeManagement.render(container);

      // Get the onEdit callback from the list config
      const listConfig = (ActivationCodeList as jest.Mock).mock.calls[0][0];
      const onEdit = listConfig.onEdit;

      // Trigger edit
      onEdit(mockActivationCode);

      expect(ActivationCodeForm).toHaveBeenCalledWith(
        expect.objectContaining({
          apiBaseUrl: 'http://localhost:3000',
          onSuccess: expect.any(Function),
          onCancel: expect.any(Function)
        })
      );
    });
  });

  describe('code deletion', () => {
    beforeEach(async () => {
      await activationCodeManagement.render(container);
    });

    it('should call delete API when confirmed', async () => {
      const { ActivationCodeList } = require('../activation-code-list');
      
      // Mock successful delete response
      (fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true })
      });

      // Get the onDelete callback from the list config
      const listConfig = (ActivationCodeList as jest.Mock).mock.calls[0][0];
      const onDelete = listConfig.onDelete;

      // Mock confirm dialog to return true
      const originalConfirm = window.confirm;
      window.confirm = jest.fn().mockReturnValue(true);

      // Trigger delete
      await onDelete(mockActivationCode);

      // Restore original confirm
      window.confirm = originalConfirm;

      expect(fetch).toHaveBeenCalledWith(
        `http://localhost:3000/api/activation-codes/${mockActivationCode.id}`,
        expect.objectContaining({
          method: 'DELETE'
        })
      );
    });

    it('should not delete if user cancels confirmation', async () => {
      const { ActivationCodeList } = require('../activation-code-list');
      
      // Get the onDelete callback from the list config
      const listConfig = (ActivationCodeList as jest.Mock).mock.calls[0][0];
      const onDelete = listConfig.onDelete;

      // Mock confirm dialog to return false
      const originalConfirm = window.confirm;
      window.confirm = jest.fn().mockReturnValue(false);

      // Trigger delete
      await onDelete(mockActivationCode);

      // Restore original confirm
      window.confirm = originalConfirm;

      expect(fetch).not.toHaveBeenCalled();
    });

    it('should handle delete API errors', async () => {
      const { ActivationCodeList } = require('../activation-code-list');
      
      // Mock failed delete response
      (fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: async () => ({ message: 'Not found' })
      });

      // Get the onDelete callback from the list config
      const listConfig = (ActivationCodeList as jest.Mock).mock.calls[0][0];
      const onDelete = listConfig.onDelete;

      // Mock confirm dialog to return true
      const originalConfirm = window.confirm;
      window.confirm = jest.fn().mockReturnValue(true);

      // Trigger delete
      await onDelete(mockActivationCode);

      // Restore original confirm
      window.confirm = originalConfirm;

      // Should show error notification
      expect(document.querySelector('.notification-error')).toBeTruthy();
    });
  });

  describe('bulk operations', () => {
    beforeEach(async () => {
      await activationCodeManagement.render(container);
    });

    it('should handle bulk revoke operation', async () => {
      const { ActivationCodeList } = require('../activation-code-list');
      
      // Mock successful revoke responses
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({ success: true })
      });

      // Get the onBulkAction callback from the list config
      const listConfig = (ActivationCodeList as jest.Mock).mock.calls[0][0];
      const onBulkAction = listConfig.onBulkAction;

      // Mock confirm dialog to return true
      const originalConfirm = window.confirm;
      window.confirm = jest.fn().mockReturnValue(true);

      // Trigger bulk revoke
      await onBulkAction('revoke', [mockActivationCode]);

      // Restore original confirm
      window.confirm = originalConfirm;

      expect(fetch).toHaveBeenCalledWith(
        `http://localhost:3000/api/activation-codes/${mockActivationCode.id}/revoke`,
        expect.objectContaining({
          method: 'PATCH'
        })
      );
    });

    it('should handle bulk delete operation', async () => {
      const { ActivationCodeList } = require('../activation-code-list');
      
      // Mock successful delete responses
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({ success: true })
      });

      // Get the onBulkAction callback from the list config
      const listConfig = (ActivationCodeList as jest.Mock).mock.calls[0][0];
      const onBulkAction = listConfig.onBulkAction;

      // Mock confirm dialog to return true
      const originalConfirm = window.confirm;
      window.confirm = jest.fn().mockReturnValue(true);

      // Trigger bulk delete
      await onBulkAction('delete', [mockActivationCode]);

      // Restore original confirm
      window.confirm = originalConfirm;

      expect(fetch).toHaveBeenCalledWith(
        `http://localhost:3000/api/activation-codes/${mockActivationCode.id}`,
        expect.objectContaining({
          method: 'DELETE'
        })
      );
    });

    it('should not perform bulk action if user cancels', async () => {
      const { ActivationCodeList } = require('../activation-code-list');
      
      // Get the onBulkAction callback from the list config
      const listConfig = (ActivationCodeList as jest.Mock).mock.calls[0][0];
      const onBulkAction = listConfig.onBulkAction;

      // Mock confirm dialog to return false
      const originalConfirm = window.confirm;
      window.confirm = jest.fn().mockReturnValue(false);

      // Trigger bulk revoke
      await onBulkAction('revoke', [mockActivationCode]);

      // Restore original confirm
      window.confirm = originalConfirm;

      expect(fetch).not.toHaveBeenCalled();
    });

    it('should refresh list and clear selection after successful bulk operation', async () => {
      const { ActivationCodeList } = require('../activation-code-list');
      const mockList = ActivationCodeList.mock.instances[0];
      
      // Mock successful responses
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({ success: true })
      });

      // Get the onBulkAction callback from the list config
      const listConfig = (ActivationCodeList as jest.Mock).mock.calls[0][0];
      const onBulkAction = listConfig.onBulkAction;

      // Mock confirm dialog to return true
      const originalConfirm = window.confirm;
      window.confirm = jest.fn().mockReturnValue(true);

      // Trigger bulk revoke
      await onBulkAction('revoke', [mockActivationCode]);

      // Restore original confirm
      window.confirm = originalConfirm;

      expect(mockList.refresh).toHaveBeenCalled();
      expect(mockList.clearSelection).toHaveBeenCalled();
    });

    it('should handle bulk operation errors', async () => {
      const { ActivationCodeList } = require('../activation-code-list');
      
      // Mock failed responses
      (fetch as jest.Mock).mockRejectedValue(new Error('Network error'));

      // Get the onBulkAction callback from the list config
      const listConfig = (ActivationCodeList as jest.Mock).mock.calls[0][0];
      const onBulkAction = listConfig.onBulkAction;

      // Mock confirm dialog to return true
      const originalConfirm = window.confirm;
      window.confirm = jest.fn().mockReturnValue(true);

      // Trigger bulk revoke
      await onBulkAction('revoke', [mockActivationCode]);

      // Restore original confirm
      window.confirm = originalConfirm;

      // Should show error notification
      expect(document.querySelector('.notification-error')).toBeTruthy();
    });
  });

  describe('destroy', () => {
    it('should clean up components', async () => {
      const { ActivationCodeForm } = require('../activation-code-form');
      
      await activationCodeManagement.render(container);

      // Create a form to test cleanup
      const mockForm = new ActivationCodeForm();
      (activationCodeManagement as any).currentForm = mockForm;

      activationCodeManagement.destroy();

      expect(mockForm.destroy).toHaveBeenCalled();
    });

    it('should clean up global references', async () => {
      await activationCodeManagement.render(container);

      // Set up global reference
      (window as any).activationCodeList = {};

      activationCodeManagement.destroy();

      expect((window as any).activationCodeList).toBeUndefined();
    });
  });
});
import { ActivationCodeForm, ActivationCodeFormConfig } from '../activation-code-form';
import { ActivationCode } from '../../../../../shared/src/types/activation-code';

// Mock fetch globally
global.fetch = jest.fn();

describe('ActivationCodeForm - Basic Tests', () => {
  let container: HTMLElement;
  let config: ActivationCodeFormConfig;
  let activationCodeForm: ActivationCodeForm;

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
      apiBaseUrl: 'http://localhost:3000',
      onSuccess: jest.fn(),
      onCancel: jest.fn()
    };

    activationCodeForm = new ActivationCodeForm(config);

    // Reset fetch mock
    (fetch as jest.Mock).mockClear();
  });

  afterEach(() => {
    document.body.removeChild(container);
    jest.clearAllMocks();
  });

  describe('constructor', () => {
    it('should create ActivationCodeForm with config', () => {
      expect(activationCodeForm).toBeInstanceOf(ActivationCodeForm);
    });
  });

  describe('render', () => {
    it('should render create form without throwing errors', () => {
      expect(() => activationCodeForm.render(container)).not.toThrow();
    });

    it('should render edit form without throwing errors', () => {
      expect(() => activationCodeForm.render(container, mockActivationCode)).not.toThrow();
    });

    it('should create form elements', () => {
      activationCodeForm.render(container);
      
      expect(container.querySelector('.activation-code-form-modal')).toBeTruthy();
      expect(container.querySelector('#activation-code-form')).toBeTruthy();
      expect(container.querySelector('#customer-id')).toBeTruthy();
      expect(container.querySelector('#product-id')).toBeTruthy();
      expect(container.querySelector('#expires-at')).toBeTruthy();
    });

    it('should show create form title when no editing code', () => {
      activationCodeForm.render(container);
      
      const title = container.querySelector('.form-header h3');
      expect(title?.textContent).toBe('Tạo Mã kích hoạt mới');
    });

    it('should show edit form title when editing code provided', () => {
      activationCodeForm.render(container, mockActivationCode);
      
      const title = container.querySelector('.form-header h3');
      expect(title?.textContent).toBe('Chỉnh sửa Mã kích hoạt');
    });

    it('should populate form fields when editing', () => {
      activationCodeForm.render(container, mockActivationCode);

      const customerIdInput = container.querySelector('#customer-id') as HTMLInputElement;
      const productIdInput = container.querySelector('#product-id') as HTMLInputElement;

      expect(customerIdInput?.value).toBe('cust_1');
      expect(productIdInput?.value).toBe('prod_1');
    });

    it('should make fields readonly when editing', () => {
      activationCodeForm.render(container, mockActivationCode);

      const customerIdInput = container.querySelector('#customer-id') as HTMLInputElement;
      const productIdInput = container.querySelector('#product-id') as HTMLInputElement;

      expect(customerIdInput?.readOnly).toBe(true);
      expect(productIdInput?.readOnly).toBe(true);
    });

    it('should show editing info section when editing', () => {
      activationCodeForm.render(container, mockActivationCode);

      const editingInfo = container.querySelector('.editing-info');
      expect(editingInfo).toBeTruthy();
    });
  });

  describe('form submission', () => {
    it('should call API when form is submitted with valid data', async () => {
      const mockResponse = {
        success: true,
        data: {
          id: 'ac_new',
          code: 'NEW1-NEW2-NEW3-NEW4',
          customerId: 'cust_1',
          productId: 'prod_1',
          status: 'active',
          createdAt: '2024-01-01T10:00:00Z'
        }
      };

      (fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse
      });

      activationCodeForm.render(container);

      // Fill form
      const customerIdInput = container.querySelector('#customer-id') as HTMLInputElement;
      const productIdInput = container.querySelector('#product-id') as HTMLInputElement;
      
      customerIdInput.value = 'cust_1';
      productIdInput.value = 'prod_1';

      // Submit form
      const form = container.querySelector('#activation-code-form') as HTMLFormElement;
      const submitEvent = new Event('submit');
      form.dispatchEvent(submitEvent);

      // Wait for async operations
      await new Promise(resolve => setTimeout(resolve, 100));

      expect(fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/activation-codes',
        expect.objectContaining({
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          }
        })
      );
    });

    it('should handle API errors', async () => {
      (fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({
          success: false,
          message: 'Invalid customer ID'
        })
      });

      activationCodeForm.render(container);

      // Fill form
      const customerIdInput = container.querySelector('#customer-id') as HTMLInputElement;
      const productIdInput = container.querySelector('#product-id') as HTMLInputElement;
      
      customerIdInput.value = 'invalid';
      productIdInput.value = 'prod_1';

      // Submit form
      const form = container.querySelector('#activation-code-form') as HTMLFormElement;
      const submitEvent = new Event('submit');
      form.dispatchEvent(submitEvent);

      // Wait for async operations
      await new Promise(resolve => setTimeout(resolve, 100));

      const errorDiv = container.querySelector('#form-error') as HTMLElement;
      expect(errorDiv?.style.display).toBe('block');
    });

    it('should include expiration date in request when provided', async () => {
      (fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: { id: 'test', code: 'TEST', customerId: 'cust_1', productId: 'prod_1' }
        })
      });

      activationCodeForm.render(container);

      // Fill form with expiration date
      const customerIdInput = container.querySelector('#customer-id') as HTMLInputElement;
      const productIdInput = container.querySelector('#product-id') as HTMLInputElement;
      const expiresAtInput = container.querySelector('#expires-at') as HTMLInputElement;
      
      customerIdInput.value = 'cust_1';
      productIdInput.value = 'prod_1';
      expiresAtInput.value = '2024-12-31T23:59';

      // Submit form
      const form = container.querySelector('#activation-code-form') as HTMLFormElement;
      const submitEvent = new Event('submit');
      form.dispatchEvent(submitEvent);

      await new Promise(resolve => setTimeout(resolve, 100));

      const requestBody = JSON.parse((fetch as jest.Mock).mock.calls[0][1].body);
      expect(requestBody).toHaveProperty('expiresAt');
    });
  });

  describe('form interactions', () => {
    it('should call onCancel when close button is clicked', () => {
      activationCodeForm.render(container);
      
      const closeBtn = container.querySelector('#close-form-btn') as HTMLButtonElement;
      closeBtn.click();

      expect(config.onCancel).toHaveBeenCalled();
    });

    it('should call onCancel when cancel button is clicked', () => {
      activationCodeForm.render(container);
      
      const cancelBtn = container.querySelector('#cancel-btn') as HTMLButtonElement;
      cancelBtn.click();

      expect(config.onCancel).toHaveBeenCalled();
    });
  });

  describe('editing mode', () => {
    it('should simulate update operation', async () => {
      activationCodeForm.render(container, mockActivationCode);

      // Fill form with new expiration date
      const expiresAtInput = container.querySelector('#expires-at') as HTMLInputElement;
      expiresAtInput.value = '2025-12-31T23:59';

      // Submit form
      const form = container.querySelector('#activation-code-form') as HTMLFormElement;
      const submitEvent = new Event('submit');
      form.dispatchEvent(submitEvent);

      // Wait for async operations
      await new Promise(resolve => setTimeout(resolve, 100));

      const successDiv = container.querySelector('#form-success') as HTMLElement;
      expect(successDiv?.style.display).toBe('block');
    });

    it('should call onSuccess with updated code after delay', async () => {
      activationCodeForm.render(container, mockActivationCode);

      // Fill form with new expiration date
      const expiresAtInput = container.querySelector('#expires-at') as HTMLInputElement;
      expiresAtInput.value = '2025-12-31T23:59';

      // Submit form
      const form = container.querySelector('#activation-code-form') as HTMLFormElement;
      const submitEvent = new Event('submit');
      form.dispatchEvent(submitEvent);

      // Wait for success callback (1600ms delay in implementation)
      await new Promise(resolve => setTimeout(resolve, 1700));

      expect(config.onSuccess).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'ac_1',
          code: 'ABCD-EFGH-IJKL-MNOP'
        })
      );
    });
  });

  describe('destroy', () => {
    it('should call onCancel when destroyed', () => {
      activationCodeForm.render(container);
      
      activationCodeForm.destroy();

      expect(config.onCancel).toHaveBeenCalled();
    });
  });
});
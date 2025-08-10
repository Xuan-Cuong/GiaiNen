import { ActivationCodeForm, ActivationCodeFormConfig } from '../activation-code-form';
import { ActivationCode } from '../../../../../shared/src/types/activation-code';

// Mock fetch globally
global.fetch = jest.fn();

describe('ActivationCodeForm', () => {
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

  describe('render', () => {
    it('should render create form when no editing code is provided', () => {
      activationCodeForm.render(container);

      expect(container.querySelector('.activation-code-form-modal')).toBeTruthy();
      expect(container.querySelector('.form-header h3')).toHaveTextContent('Tạo Mã kích hoạt mới');
      expect(container.querySelector('#submit-btn .btn-text')).toHaveTextContent('Tạo mã');
    });

    it('should render edit form when editing code is provided', () => {
      activationCodeForm.render(container, mockActivationCode);

      expect(container.querySelector('.form-header h3')).toHaveTextContent('Chỉnh sửa Mã kích hoạt');
      expect(container.querySelector('#submit-btn .btn-text')).toHaveTextContent('Cập nhật');
      expect(container.querySelector('.editing-info')).toBeTruthy();
    });

    it('should populate form fields when editing', () => {
      activationCodeForm.render(container, mockActivationCode);

      const customerIdInput = container.querySelector('#customer-id') as HTMLInputElement;
      const productIdInput = container.querySelector('#product-id') as HTMLInputElement;

      expect(customerIdInput.value).toBe('cust_1');
      expect(productIdInput.value).toBe('prod_1');
      expect(customerIdInput.readOnly).toBe(true);
      expect(productIdInput.readOnly).toBe(true);
    });

    it('should show editing info section when editing', () => {
      activationCodeForm.render(container, mockActivationCode);

      const editingInfo = container.querySelector('.editing-info');
      expect(editingInfo).toBeTruthy();
      expect(editingInfo?.querySelector('.info-value')).toHaveTextContent('ABCD-EFGH-IJKL-MNOP');
    });
  });

  describe('form validation', () => {
    beforeEach(() => {
      activationCodeForm.render(container);
    });

    it('should validate required fields', async () => {
      const form = container.querySelector('#activation-code-form') as HTMLFormElement;
      const submitEvent = new Event('submit');
      
      form.dispatchEvent(submitEvent);

      // Should show error for missing required fields
      expect(container.querySelector('#form-error')).toBeVisible();
    });

    it('should validate customer ID field', () => {
      const customerIdInput = container.querySelector('#customer-id') as HTMLInputElement;
      
      customerIdInput.value = '';
      customerIdInput.dispatchEvent(new Event('blur'));
      
      expect(customerIdInput.classList.contains('error')).toBe(true);
    });

    it('should validate product ID field', () => {
      const productIdInput = container.querySelector('#product-id') as HTMLInputElement;
      
      productIdInput.value = '';
      productIdInput.dispatchEvent(new Event('blur'));
      
      expect(productIdInput.classList.contains('error')).toBe(true);
    });

    it('should validate expiration date is in the future', () => {
      const expiresAtInput = container.querySelector('#expires-at') as HTMLInputElement;
      
      // Set date in the past
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 1);
      expiresAtInput.value = pastDate.toISOString().slice(0, 16);
      expiresAtInput.dispatchEvent(new Event('blur'));
      
      expect(expiresAtInput.classList.contains('error')).toBe(true);
    });

    it('should clear error state on input', () => {
      const customerIdInput = container.querySelector('#customer-id') as HTMLInputElement;
      
      customerIdInput.classList.add('error');
      customerIdInput.value = 'cust_1';
      customerIdInput.dispatchEvent(new Event('input'));
      
      expect(customerIdInput.classList.contains('error')).toBe(false);
    });
  });

  describe('form submission', () => {
    beforeEach(() => {
      activationCodeForm.render(container);
    });

    it('should create activation code successfully', async () => {
      const mockResponse = {
        success: true,
        data: {
          id: 'ac_new',
          code: 'NEW1-NEW2-NEW3-NEW4',
          customerId: 'cust_1',
          productId: 'prod_1',
          status: 'active',
          createdAt: '2024-01-01T10:00:00Z',
          expiresAt: '2024-12-31T23:59:59Z'
        }
      };

      (fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse
      });

      // Fill form
      const customerIdInput = container.querySelector('#customer-id') as HTMLInputElement;
      const productIdInput = container.querySelector('#product-id') as HTMLInputElement;
      
      customerIdInput.value = 'cust_1';
      productIdInput.value = 'prod_1';

      // Submit form
      const form = container.querySelector('#activation-code-form') as HTMLFormElement;
      form.dispatchEvent(new Event('submit'));

      // Wait for async operations
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/activation-codes',
        expect.objectContaining({
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: expect.stringContaining('"customerId":"cust_1"')
        })
      );

      expect(container.querySelector('#form-success')).toBeVisible();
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

      // Fill form
      const customerIdInput = container.querySelector('#customer-id') as HTMLInputElement;
      const productIdInput = container.querySelector('#product-id') as HTMLInputElement;
      
      customerIdInput.value = 'invalid';
      productIdInput.value = 'prod_1';

      // Submit form
      const form = container.querySelector('#activation-code-form') as HTMLFormElement;
      form.dispatchEvent(new Event('submit'));

      // Wait for async operations
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(container.querySelector('#form-error')).toBeVisible();
      expect(container.querySelector('#error-message')).toHaveTextContent('Invalid customer ID');
    });

    it('should show loading state during submission', async () => {
      let resolvePromise: (value: any) => void;
      const promise = new Promise(resolve => {
        resolvePromise = resolve;
      });

      (fetch as jest.Mock).mockReturnValueOnce(promise);

      // Fill form
      const customerIdInput = container.querySelector('#customer-id') as HTMLInputElement;
      const productIdInput = container.querySelector('#product-id') as HTMLInputElement;
      
      customerIdInput.value = 'cust_1';
      productIdInput.value = 'prod_1';

      // Submit form
      const form = container.querySelector('#activation-code-form') as HTMLFormElement;
      form.dispatchEvent(new Event('submit'));

      // Check loading state
      const submitBtn = container.querySelector('#submit-btn') as HTMLButtonElement;
      const btnSpinner = container.querySelector('.btn-spinner') as HTMLElement;
      
      expect(submitBtn.disabled).toBe(true);
      expect(btnSpinner.style.display).toBe('block');

      // Resolve promise
      resolvePromise!({
        ok: true,
        json: async () => ({
          success: true,
          data: { id: 'test', code: 'TEST', customerId: 'cust_1', productId: 'prod_1' }
        })
      });

      await promise;
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(submitBtn.disabled).toBe(false);
      expect(btnSpinner.style.display).toBe('none');
    });

    it('should include expiration date in request when provided', async () => {
      (fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: { id: 'test', code: 'TEST', customerId: 'cust_1', productId: 'prod_1' }
        })
      });

      // Fill form with expiration date
      const customerIdInput = container.querySelector('#customer-id') as HTMLInputElement;
      const productIdInput = container.querySelector('#product-id') as HTMLInputElement;
      const expiresAtInput = container.querySelector('#expires-at') as HTMLInputElement;
      
      customerIdInput.value = 'cust_1';
      productIdInput.value = 'prod_1';
      expiresAtInput.value = '2024-12-31T23:59';

      // Submit form
      const form = container.querySelector('#activation-code-form') as HTMLFormElement;
      form.dispatchEvent(new Event('submit'));

      await new Promise(resolve => setTimeout(resolve, 0));

      expect(fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/activation-codes',
        expect.objectContaining({
          body: expect.stringContaining('"expiresAt"')
        })
      );
    });
  });

  describe('form interactions', () => {
    beforeEach(() => {
      activationCodeForm.render(container);
    });

    it('should close form when close button is clicked', () => {
      const closeBtn = container.querySelector('#close-form-btn') as HTMLButtonElement;
      closeBtn.click();

      expect(config.onCancel).toHaveBeenCalled();
    });

    it('should close form when cancel button is clicked', () => {
      const cancelBtn = container.querySelector('#cancel-btn') as HTMLButtonElement;
      cancelBtn.click();

      expect(config.onCancel).toHaveBeenCalled();
    });

    it('should close form when overlay is clicked', () => {
      const overlay = container.querySelector('.activation-code-form-overlay') as HTMLElement;
      overlay.click();

      expect(config.onCancel).toHaveBeenCalled();
    });

    it('should close form on Escape key', () => {
      const escapeEvent = new KeyboardEvent('keydown', { key: 'Escape' });
      document.dispatchEvent(escapeEvent);

      expect(config.onCancel).toHaveBeenCalled();
    });

    it('should not close form when modal content is clicked', () => {
      const modal = container.querySelector('.activation-code-form-modal') as HTMLElement;
      modal.click();

      expect(config.onCancel).not.toHaveBeenCalled();
    });
  });

  describe('editing mode', () => {
    beforeEach(() => {
      activationCodeForm.render(container, mockActivationCode);
    });

    it('should simulate update operation', async () => {
      // Fill form with new expiration date
      const expiresAtInput = container.querySelector('#expires-at') as HTMLInputElement;
      expiresAtInput.value = '2025-12-31T23:59';

      // Submit form
      const form = container.querySelector('#activation-code-form') as HTMLFormElement;
      form.dispatchEvent(new Event('submit'));

      // Wait for async operations
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(container.querySelector('#form-success')).toBeVisible();
      expect(container.querySelector('#success-message')).toHaveTextContent('Cập nhật mã kích hoạt thành công!');
    });

    it('should call onSuccess with updated code', async () => {
      // Fill form with new expiration date
      const expiresAtInput = container.querySelector('#expires-at') as HTMLInputElement;
      expiresAtInput.value = '2025-12-31T23:59';

      // Submit form
      const form = container.querySelector('#activation-code-form') as HTMLFormElement;
      form.dispatchEvent(new Event('submit'));

      // Wait for success callback
      await new Promise(resolve => setTimeout(resolve, 1600));

      expect(config.onSuccess).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'ac_1',
          code: 'ABCD-EFGH-IJKL-MNOP',
          expiresAt: expect.any(Date)
        })
      );
    });
  });

  describe('destroy', () => {
    it('should clean up the form', () => {
      activationCodeForm.render(container);
      
      const modal = container.querySelector('.activation-code-form-modal');
      expect(modal).toBeTruthy();

      activationCodeForm.destroy();

      expect(config.onCancel).toHaveBeenCalled();
    });
  });
});
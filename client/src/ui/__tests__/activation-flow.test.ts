import { ActivationFlow } from '../activation-flow';
import { LicenseClient } from '../../lib/license-client';
import { ActivationDialog } from '../activation-dialog';
import { ProgressIndicator } from '../progress-indicator';
import { ErrorMessage } from '../error-message';

// Mock the dependencies
jest.mock('../../lib/license-client');
jest.mock('../activation-dialog');
jest.mock('../progress-indicator');
jest.mock('../error-message');

const MockedLicenseClient = LicenseClient as jest.MockedClass<typeof LicenseClient>;
const MockedActivationDialog = ActivationDialog as jest.MockedClass<typeof ActivationDialog>;
const MockedProgressIndicator = ProgressIndicator as jest.MockedClass<typeof ProgressIndicator>;
const MockedErrorMessage = ErrorMessage as jest.MockedClass<typeof ErrorMessage>;

describe('ActivationFlow', () => {
  let activationFlow: ActivationFlow;
  let mockLicenseClient: jest.Mocked<LicenseClient>;
  let mockActivationDialog: jest.Mocked<ActivationDialog>;
  let mockProgressIndicator: jest.Mocked<ProgressIndicator>;
  let mockErrorMessage: jest.Mocked<ErrorMessage>;

  const mockOptions = {
    onSuccess: jest.fn(),
    onFailure: jest.fn(),
    onCancel: jest.fn()
  };

  beforeEach(() => {
    jest.clearAllMocks();

    // Setup mocks
    mockLicenseClient = {
      validateLicense: jest.fn()
    } as any;

    mockActivationDialog = {
      show: jest.fn(),
      hide: jest.fn(),
      onSubmitHandler: jest.fn(),
      onCancelHandler: jest.fn()
    } as any;

    mockProgressIndicator = {
      show: jest.fn(),
      hide: jest.fn(),
      onCancelHandler: jest.fn()
    } as any;

    mockErrorMessage = {
      show: jest.fn(),
      hide: jest.fn()
    } as any;

    MockedLicenseClient.mockImplementation(() => mockLicenseClient);
    MockedActivationDialog.mockImplementation(() => mockActivationDialog);
    MockedProgressIndicator.mockImplementation(() => mockProgressIndicator);
    MockedErrorMessage.mockImplementation(() => mockErrorMessage);

    activationFlow = new ActivationFlow({
      licenseClient: mockLicenseClient,
      ...mockOptions
    });
  });

  describe('start', () => {
    it('should show activation dialog and return success on valid code', async () => {
      const activationCode = 'valid-code-123';
      
      mockActivationDialog.show.mockResolvedValue({
        success: true,
        activationCode
      });

      const result = await activationFlow.start();

      expect(result).toEqual({
        success: true,
        activationCode
      });
      expect(mockOptions.onSuccess).toHaveBeenCalledWith(activationCode);
      expect(MockedActivationDialog).toHaveBeenCalledWith({
        title: 'License Activation Required',
        message: 'Please enter your activation code to access this content:'
      });
    });

    it('should return cancelled when user cancels dialog', async () => {
      mockActivationDialog.show.mockResolvedValue({
        success: false,
        cancelled: true
      });

      const result = await activationFlow.start();

      expect(result).toEqual({
        success: false,
        cancelled: true
      });
      expect(mockOptions.onCancel).toHaveBeenCalled();
    });

    it('should return error when activation fails', async () => {
      const errorMessage = 'Activation failed';
      
      mockActivationDialog.show.mockResolvedValue({
        success: false,
        error: errorMessage
      });

      const result = await activationFlow.start();

      expect(result).toEqual({
        success: false,
        error: errorMessage
      });
    });

    it('should handle exceptions and call onFailure', async () => {
      const error = new Error('Network error');
      mockActivationDialog.show.mockRejectedValue(error);

      const result = await activationFlow.start();

      expect(result).toEqual({
        success: false,
        error: 'Network error'
      });
      expect(mockOptions.onFailure).toHaveBeenCalledWith('Network error');
    });
  });

  describe('cancel', () => {
    it('should call onCancel callback', () => {
      activationFlow.cancel();

      expect(mockOptions.onCancel).toHaveBeenCalled();
    });
  });

  describe('validation flow', () => {
    let submitHandler: (code: string) => Promise<boolean>;

    beforeEach(() => {
      mockActivationDialog.onSubmitHandler.mockImplementation((handler) => {
        submitHandler = handler;
      });
    });

    it('should validate activation code successfully', async () => {
      mockLicenseClient.validateLicense.mockResolvedValue(true);

      const result = await submitHandler('valid-code');

      expect(result).toBe(true);
      expect(mockLicenseClient.validateLicense).toHaveBeenCalledWith('valid-code');
      expect(MockedProgressIndicator).toHaveBeenCalledWith({
        message: 'Validating activation code...',
        type: 'spinner',
        allowCancel: true
      });
    });

    it('should handle invalid activation code', async () => {
      mockLicenseClient.validateLicense.mockResolvedValue(false);
      mockErrorMessage.show.mockResolvedValue({ action: 'close' });

      const result = await submitHandler('invalid-code');

      expect(result).toBe(false);
      expect(MockedErrorMessage).toHaveBeenCalledWith({
        title: 'Activation Failed',
        message: 'Invalid activation code',
        type: 'error',
        showRetry: true,
        showClose: true
      });
    });

    it('should handle validation errors', async () => {
      const error = new Error('Network error');
      mockLicenseClient.validateLicense.mockRejectedValue(error);
      mockErrorMessage.show.mockResolvedValue({ action: 'close' });

      const result = await submitHandler('test-code');

      expect(result).toBe(false);
      expect(MockedErrorMessage).toHaveBeenCalledWith({
        title: 'Activation Failed',
        message: 'Network error',
        type: 'error',
        showRetry: true,
        showClose: true
      });
    });

    it('should retry on user request', async () => {
      mockLicenseClient.validateLicense
        .mockResolvedValueOnce(false)
        .mockResolvedValueOnce(true);
      
      mockErrorMessage.show.mockResolvedValue({ action: 'retry' });

      // First attempt should fail and show error
      let result = await submitHandler('test-code');
      expect(result).toBe(false);

      // Second attempt should succeed
      result = await submitHandler('test-code');
      expect(result).toBe(true);

      expect(mockLicenseClient.validateLicense).toHaveBeenCalledTimes(2);
    });
  });

  describe('retry logic', () => {
    it('should track retry count', () => {
      expect(activationFlow.getRetryCount()).toBe(0);
      
      activationFlow.resetRetryCount();
      expect(activationFlow.getRetryCount()).toBe(0);
    });

    it('should update options', () => {
      const newOptions = {
        maxRetries: 5,
        autoRetry: true
      };

      activationFlow.updateOptions(newOptions);

      // Options should be updated (we can't directly test this, but the method should not throw)
      expect(() => activationFlow.updateOptions(newOptions)).not.toThrow();
    });
  });

  describe('auto retry', () => {
    beforeEach(() => {
      activationFlow = new ActivationFlow({
        licenseClient: mockLicenseClient,
        autoRetry: true,
        maxRetries: 2,
        ...mockOptions
      });
    });

    it('should auto retry on failure when enabled', async () => {
      let submitHandler: (code: string) => Promise<boolean>;
      
      mockActivationDialog.onSubmitHandler.mockImplementation((handler) => {
        submitHandler = handler;
      });

      mockLicenseClient.validateLicense
        .mockResolvedValueOnce(false)
        .mockResolvedValueOnce(true);

      // First call should trigger auto retry
      const result = await submitHandler!('test-code');

      expect(result).toBe(true);
      expect(mockLicenseClient.validateLicense).toHaveBeenCalledTimes(2);
      expect(MockedProgressIndicator).toHaveBeenCalledWith({
        message: 'Retrying... (1/2)',
        type: 'dots',
        allowCancel: true
      });
    });
  });
});
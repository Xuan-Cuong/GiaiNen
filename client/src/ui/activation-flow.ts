import { ActivationDialog, ActivationDialogOptions } from './activation-dialog';
import { ProgressIndicator, ProgressIndicatorOptions } from './progress-indicator';
import { ErrorMessage, ErrorMessageOptions } from './error-message';
import { LicenseClient } from '../lib/license-client';

export interface ActivationFlowOptions {
  licenseClient: LicenseClient;
  dialogOptions?: Partial<ActivationDialogOptions>;
  progressOptions?: Partial<ProgressIndicatorOptions>;
  errorOptions?: Partial<ErrorMessageOptions>;
  maxRetries?: number;
  autoRetry?: boolean;
  onSuccess?: (activationCode: string) => void;
  onFailure?: (error: string) => void;
  onCancel?: () => void;
}

export interface ActivationFlowResult {
  success: boolean;
  activationCode?: string;
  error?: string;
  cancelled?: boolean;
}

export class ActivationFlow {
  private options: ActivationFlowOptions;
  private currentDialog: ActivationDialog | null = null;
  private currentProgress: ProgressIndicator | null = null;
  private currentError: ErrorMessage | null = null;
  private retryCount: number = 0;

  constructor(options: ActivationFlowOptions) {
    this.options = {
      maxRetries: 3,
      autoRetry: false,
      ...options
    };
  }

  /**
   * Starts the activation flow
   * Requirements: 2.1, 2.2, 2.3
   */
  async start(): Promise<ActivationFlowResult> {
    try {
      this.retryCount = 0;
      return await this.showActivationDialog();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      
      if (this.options.onFailure) {
        this.options.onFailure(errorMessage);
      }
      
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Cancels the current activation flow
   */
  cancel(): void {
    this.cleanup();
    
    if (this.options.onCancel) {
      this.options.onCancel();
    }
  }

  private async showActivationDialog(): Promise<ActivationFlowResult> {
    this.currentDialog = new ActivationDialog({
      title: 'License Activation Required',
      message: 'Please enter your activation code to access this content:',
      ...this.options.dialogOptions
    });

    // Set up the submit handler
    this.currentDialog.onSubmitHandler(async (code: string) => {
      return await this.validateActivationCode(code);
    });

    // Set up the cancel handler
    this.currentDialog.onCancelHandler(() => {
      if (this.options.onCancel) {
        this.options.onCancel();
      }
    });

    const result = await this.currentDialog.show();
    this.currentDialog = null;

    if (result.success && result.activationCode) {
      if (this.options.onSuccess) {
        this.options.onSuccess(result.activationCode);
      }
      
      return {
        success: true,
        activationCode: result.activationCode
      };
    } else if (result.cancelled) {
      if (this.options.onCancel) {
        this.options.onCancel();
      }
      
      return {
        success: false,
        cancelled: true
      };
    } else {
      return {
        success: false,
        error: result.error || 'Activation failed'
      };
    }
  }

  private async validateActivationCode(code: string): Promise<boolean> {
    try {
      // Show progress indicator
      this.showProgress('Validating activation code...');

      // Validate with license client
      const isValid = await this.options.licenseClient.validateLicense(code);

      this.hideProgress();

      if (isValid) {
        return true;
      } else {
        // Show error and potentially retry
        await this.handleValidationError('Invalid activation code');
        return false;
      }
    } catch (error) {
      this.hideProgress();
      
      const errorMessage = error instanceof Error ? error.message : 'Validation failed';
      await this.handleValidationError(errorMessage);
      return false;
    }
  }

  private async handleValidationError(errorMessage: string): Promise<void> {
    this.retryCount++;

    const canRetry = this.retryCount < (this.options.maxRetries || 3);
    const shouldAutoRetry = this.options.autoRetry && canRetry;

    if (shouldAutoRetry) {
      // Auto retry after a short delay
      await this.showRetryProgress();
      return;
    }

    // Show error message with retry option
    const errorResult = await this.showError(errorMessage, canRetry);

    if (errorResult.action === 'retry' && canRetry) {
      // User chose to retry
      return;
    } else {
      // User chose to close or max retries reached
      throw new Error(errorMessage);
    }
  }

  private showProgress(message: string): void {
    this.currentProgress = new ProgressIndicator({
      message,
      type: 'spinner',
      allowCancel: true,
      ...this.options.progressOptions
    });

    this.currentProgress.onCancelHandler(() => {
      this.cancel();
    });

    this.currentProgress.show();
  }

  private hideProgress(): void {
    if (this.currentProgress) {
      this.currentProgress.hide();
      this.currentProgress = null;
    }
  }

  private async showRetryProgress(): Promise<void> {
    this.currentProgress = new ProgressIndicator({
      message: `Retrying... (${this.retryCount}/${this.options.maxRetries})`,
      type: 'dots',
      allowCancel: true,
      ...this.options.progressOptions
    });

    this.currentProgress.show();

    // Wait for a short delay before retrying
    await new Promise(resolve => setTimeout(resolve, 2000));

    this.hideProgress();
  }

  private async showError(message: string, canRetry: boolean): Promise<{ action: string }> {
    this.currentError = new ErrorMessage({
      title: 'Activation Failed',
      message,
      type: 'error',
      showRetry: canRetry,
      showClose: true,
      ...this.options.errorOptions
    });

    const result = await this.currentError.show();
    this.currentError = null;

    return result;
  }

  private cleanup(): void {
    if (this.currentDialog) {
      this.currentDialog.hide();
      this.currentDialog = null;
    }

    if (this.currentProgress) {
      this.currentProgress.hide();
      this.currentProgress = null;
    }

    if (this.currentError) {
      this.currentError.hide();
      this.currentError = null;
    }
  }

  /**
   * Updates the flow options
   */
  updateOptions(options: Partial<ActivationFlowOptions>): void {
    this.options = { ...this.options, ...options };
  }

  /**
   * Gets the current retry count
   */
  getRetryCount(): number {
    return this.retryCount;
  }

  /**
   * Resets the retry count
   */
  resetRetryCount(): void {
    this.retryCount = 0;
  }
}
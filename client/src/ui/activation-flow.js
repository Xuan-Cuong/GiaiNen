"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ActivationFlow = void 0;
const activation_dialog_1 = require("./activation-dialog");
const progress_indicator_1 = require("./progress-indicator");
const error_message_1 = require("./error-message");
class ActivationFlow {
    constructor(options) {
        this.currentDialog = null;
        this.currentProgress = null;
        this.currentError = null;
        this.retryCount = 0;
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
    async start() {
        try {
            this.retryCount = 0;
            return await this.showActivationDialog();
        }
        catch (error) {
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
    cancel() {
        this.cleanup();
        if (this.options.onCancel) {
            this.options.onCancel();
        }
    }
    async showActivationDialog() {
        this.currentDialog = new activation_dialog_1.ActivationDialog({
            title: 'License Activation Required',
            message: 'Please enter your activation code to access this content:',
            ...this.options.dialogOptions
        });
        // Set up the submit handler
        this.currentDialog.onSubmitHandler(async (code) => {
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
        }
        else if (result.cancelled) {
            if (this.options.onCancel) {
                this.options.onCancel();
            }
            return {
                success: false,
                cancelled: true
            };
        }
        else {
            return {
                success: false,
                error: result.error || 'Activation failed'
            };
        }
    }
    async validateActivationCode(code) {
        try {
            // Show progress indicator
            this.showProgress('Validating activation code...');
            // Validate with license client
            const isValid = await this.options.licenseClient.validateLicense(code);
            this.hideProgress();
            if (isValid) {
                return true;
            }
            else {
                // Show error and potentially retry
                await this.handleValidationError('Invalid activation code');
                return false;
            }
        }
        catch (error) {
            this.hideProgress();
            const errorMessage = error instanceof Error ? error.message : 'Validation failed';
            await this.handleValidationError(errorMessage);
            return false;
        }
    }
    async handleValidationError(errorMessage) {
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
        }
        else {
            // User chose to close or max retries reached
            throw new Error(errorMessage);
        }
    }
    showProgress(message) {
        this.currentProgress = new progress_indicator_1.ProgressIndicator({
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
    hideProgress() {
        if (this.currentProgress) {
            this.currentProgress.hide();
            this.currentProgress = null;
        }
    }
    async showRetryProgress() {
        this.currentProgress = new progress_indicator_1.ProgressIndicator({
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
    async showError(message, canRetry) {
        this.currentError = new error_message_1.ErrorMessage({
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
    cleanup() {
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
    updateOptions(options) {
        this.options = { ...this.options, ...options };
    }
    /**
     * Gets the current retry count
     */
    getRetryCount() {
        return this.retryCount;
    }
    /**
     * Resets the retry count
     */
    resetRetryCount() {
        this.retryCount = 0;
    }
}
exports.ActivationFlow = ActivationFlow;
//# sourceMappingURL=activation-flow.js.map
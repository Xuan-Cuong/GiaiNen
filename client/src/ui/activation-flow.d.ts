import { ActivationDialogOptions } from './activation-dialog';
import { ProgressIndicatorOptions } from './progress-indicator';
import { ErrorMessageOptions } from './error-message';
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
export declare class ActivationFlow {
    private options;
    private currentDialog;
    private currentProgress;
    private currentError;
    private retryCount;
    constructor(options: ActivationFlowOptions);
    /**
     * Starts the activation flow
     * Requirements: 2.1, 2.2, 2.3
     */
    start(): Promise<ActivationFlowResult>;
    /**
     * Cancels the current activation flow
     */
    cancel(): void;
    private showActivationDialog;
    private validateActivationCode;
    private handleValidationError;
    private showProgress;
    private hideProgress;
    private showRetryProgress;
    private showError;
    private cleanup;
    /**
     * Updates the flow options
     */
    updateOptions(options: Partial<ActivationFlowOptions>): void;
    /**
     * Gets the current retry count
     */
    getRetryCount(): number;
    /**
     * Resets the retry count
     */
    resetRetryCount(): void;
}
//# sourceMappingURL=activation-flow.d.ts.map
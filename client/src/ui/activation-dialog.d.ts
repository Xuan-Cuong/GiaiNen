export interface ActivationDialogOptions {
    title?: string;
    message?: string;
    placeholder?: string;
    submitText?: string;
    cancelText?: string;
    theme?: 'light' | 'dark';
    position?: 'center' | 'top' | 'bottom';
    showProgress?: boolean;
    allowClose?: boolean;
}
export interface ActivationDialogResult {
    success: boolean;
    activationCode?: string;
    cancelled?: boolean;
    error?: string;
}
export declare class ActivationDialog {
    private options;
    private dialogElement;
    private overlayElement;
    private onSubmit?;
    private onCancel?;
    constructor(options?: ActivationDialogOptions);
    /**
     * Shows the activation dialog
     * Requirements: 2.1, 2.2, 2.3
     */
    show(): Promise<ActivationDialogResult>;
    /**
     * Hides the activation dialog
     */
    hide(): void;
    /**
     * Sets the submit handler
     */
    onSubmitHandler(handler: (code: string) => Promise<boolean>): void;
    /**
     * Sets the cancel handler
     */
    onCancelHandler(handler: () => void): void;
    /**
     * Shows progress indicator
     */
    showProgress(message?: string): void;
    /**
     * Hides progress indicator
     */
    hideProgress(): void;
    /**
     * Shows error message
     */
    showError(message: string): void;
    /**
     * Hides error message
     */
    hideError(): void;
    private createDialog;
    private setupEventHandlers;
    private showDialog;
    private hideDialog;
    private removeDialog;
    private setFormEnabled;
    private applyStyles;
    private getStyles;
}
//# sourceMappingURL=activation-dialog.d.ts.map
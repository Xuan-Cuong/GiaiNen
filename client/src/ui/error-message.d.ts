export interface ErrorMessageOptions {
    title?: string;
    message: string;
    type?: 'error' | 'warning' | 'info';
    theme?: 'light' | 'dark';
    position?: 'center' | 'top' | 'bottom';
    autoHide?: boolean;
    autoHideDelay?: number;
    showRetry?: boolean;
    showClose?: boolean;
}
export interface ErrorMessageResult {
    action: 'retry' | 'close' | 'timeout';
}
export declare class ErrorMessage {
    private options;
    private element;
    private overlayElement;
    private autoHideTimer?;
    private onRetry?;
    private onClose?;
    constructor(options: ErrorMessageOptions);
    /**
     * Shows the error message
     * Requirements: 2.1, 2.2, 2.3
     */
    show(): Promise<ErrorMessageResult>;
    /**
     * Hides the error message
     */
    hide(): void;
    /**
     * Updates the error message
     */
    updateMessage(message: string, title?: string): void;
    /**
     * Sets the retry handler
     */
    onRetryHandler(handler: () => void): void;
    /**
     * Sets the close handler
     */
    onCloseHandler(handler: () => void): void;
    private getDefaultTitle;
    private createElement;
    private getIconHtml;
    private setupEventHandlers;
    private showElement;
    private hideElement;
    private removeElement;
    private applyStyles;
    private getStyles;
}
//# sourceMappingURL=error-message.d.ts.map
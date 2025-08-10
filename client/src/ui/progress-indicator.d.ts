export interface ProgressIndicatorOptions {
    message?: string;
    type?: 'spinner' | 'bar' | 'dots';
    theme?: 'light' | 'dark';
    position?: 'center' | 'top' | 'bottom';
    showPercentage?: boolean;
    allowCancel?: boolean;
}
export declare class ProgressIndicator {
    private options;
    private element;
    private overlayElement;
    private progress;
    private onCancel?;
    constructor(options?: ProgressIndicatorOptions);
    /**
     * Shows the progress indicator
     * Requirements: 2.1, 2.2, 2.3
     */
    show(): void;
    /**
     * Hides the progress indicator
     */
    hide(): void;
    /**
     * Updates the progress message
     */
    updateMessage(message: string): void;
    /**
     * Updates the progress percentage (for bar type)
     */
    updateProgress(percentage: number): void;
    /**
     * Sets the cancel handler
     */
    onCancelHandler(handler: () => void): void;
    private createElement;
    private setupEventHandlers;
    private showElement;
    private hideElement;
    private removeElement;
    private applyStyles;
    private getStyles;
}
//# sourceMappingURL=progress-indicator.d.ts.map
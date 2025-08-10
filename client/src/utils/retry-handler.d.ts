export interface RetryOptions {
    maxRetries: number;
    baseDelay: number;
    maxDelay: number;
    backoffMultiplier?: number;
    retryCondition?: (error: any) => boolean;
}
export declare class RetryHandler {
    private maxRetries;
    private baseDelay;
    private maxDelay;
    private backoffMultiplier;
    private retryCondition;
    constructor(options: RetryOptions);
    execute<T>(operation: () => Promise<T>): Promise<T>;
    private defaultRetryCondition;
    private sleep;
}
//# sourceMappingURL=retry-handler.d.ts.map
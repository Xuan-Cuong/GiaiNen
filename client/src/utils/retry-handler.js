"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RetryHandler = void 0;
class RetryHandler {
    constructor(options) {
        this.maxRetries = options.maxRetries;
        this.baseDelay = options.baseDelay;
        this.maxDelay = options.maxDelay;
        this.backoffMultiplier = options.backoffMultiplier || 2;
        this.retryCondition = options.retryCondition || this.defaultRetryCondition;
    }
    async execute(operation) {
        let lastError;
        for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
            try {
                return await operation();
            }
            catch (error) {
                lastError = error;
                // Don't retry on the last attempt
                if (attempt === this.maxRetries) {
                    break;
                }
                // Check if we should retry this error
                if (!this.retryCondition(error)) {
                    break;
                }
                // Calculate delay with exponential backoff
                const delay = Math.min(this.baseDelay * Math.pow(this.backoffMultiplier, attempt), this.maxDelay);
                console.warn(`Operation failed (attempt ${attempt + 1}/${this.maxRetries + 1}), retrying in ${delay}ms:`, error);
                await this.sleep(delay);
            }
        }
        throw lastError;
    }
    defaultRetryCondition(error) {
        // Retry on network errors, timeouts, and 5xx server errors
        if (error instanceof Error) {
            // Network errors
            if (error.name === 'TypeError' && error.message.includes('fetch')) {
                return true;
            }
            // Timeout errors
            if (error.name === 'AbortError') {
                return true;
            }
        }
        // HTTP response errors
        if (error && typeof error === 'object' && 'status' in error) {
            const status = error.status;
            // Retry on 5xx server errors and some 4xx errors
            if (status >= 500 || status === 408 || status === 429) {
                return true;
            }
        }
        return false;
    }
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}
exports.RetryHandler = RetryHandler;
//# sourceMappingURL=retry-handler.js.map
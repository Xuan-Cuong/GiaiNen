"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HttpClient = void 0;
class HttpClient {
    constructor(options) {
        this.baseUrl = options.baseUrl.replace(/\/$/, ''); // Remove trailing slash
        this.timeout = options.timeout;
        this.defaultHeaders = {
            'Content-Type': 'application/json',
            ...options.headers
        };
    }
    async get(path, headers) {
        return this.request('GET', path, undefined, headers);
    }
    async post(path, data, headers) {
        return this.request('POST', path, data, headers);
    }
    async put(path, data, headers) {
        return this.request('PUT', path, data, headers);
    }
    async delete(path, headers) {
        return this.request('DELETE', path, undefined, headers);
    }
    async request(method, path, data, headers) {
        const url = `${this.baseUrl}${path}`;
        const requestHeaders = { ...this.defaultHeaders, ...headers };
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeout);
        try {
            const requestOptions = {
                method,
                headers: requestHeaders,
                signal: controller.signal
            };
            if (data && (method === 'POST' || method === 'PUT')) {
                requestOptions.body = JSON.stringify(data);
            }
            const response = await fetch(url, requestOptions);
            clearTimeout(timeoutId);
            let responseData;
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                try {
                    responseData = await response.json();
                }
                catch (parseError) {
                    console.warn('Failed to parse JSON response:', parseError);
                }
            }
            if (response.ok) {
                return {
                    success: true,
                    data: responseData,
                    status: response.status
                };
            }
            else {
                return {
                    success: false,
                    error: `HTTP ${response.status}: ${response.statusText}`,
                    status: response.status,
                    data: responseData
                };
            }
        }
        catch (error) {
            clearTimeout(timeoutId);
            if (error instanceof Error) {
                if (error.name === 'AbortError') {
                    return {
                        success: false,
                        error: 'Request timeout',
                        status: 408
                    };
                }
                return {
                    success: false,
                    error: error.message,
                    status: 0
                };
            }
            return {
                success: false,
                error: 'Unknown error occurred',
                status: 0
            };
        }
    }
}
exports.HttpClient = HttpClient;
//# sourceMappingURL=http-client.js.map
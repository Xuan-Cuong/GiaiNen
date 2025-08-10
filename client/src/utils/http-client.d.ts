export interface HttpClientOptions {
    baseUrl: string;
    timeout: number;
    headers?: Record<string, string>;
}
export interface HttpResponse<T = any> {
    success: boolean;
    data?: T;
    error?: string;
    status: number;
}
export declare class HttpClient {
    private baseUrl;
    private timeout;
    private defaultHeaders;
    constructor(options: HttpClientOptions);
    get<T>(path: string, headers?: Record<string, string>): Promise<HttpResponse<T>>;
    post<T>(path: string, data?: any, headers?: Record<string, string>): Promise<HttpResponse<T>>;
    put<T>(path: string, data?: any, headers?: Record<string, string>): Promise<HttpResponse<T>>;
    delete<T>(path: string, headers?: Record<string, string>): Promise<HttpResponse<T>>;
    private request;
}
//# sourceMappingURL=http-client.d.ts.map
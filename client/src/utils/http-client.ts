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

export class HttpClient {
  private baseUrl: string;
  private timeout: number;
  private defaultHeaders: Record<string, string>;

  constructor(options: HttpClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, ''); // Remove trailing slash
    this.timeout = options.timeout;
    this.defaultHeaders = {
      'Content-Type': 'application/json',
      ...options.headers
    };
  }

  async get<T>(path: string, headers?: Record<string, string>): Promise<HttpResponse<T>> {
    return this.request<T>('GET', path, undefined, headers);
  }

  async post<T>(path: string, data?: any, headers?: Record<string, string>): Promise<HttpResponse<T>> {
    return this.request<T>('POST', path, data, headers);
  }

  async put<T>(path: string, data?: any, headers?: Record<string, string>): Promise<HttpResponse<T>> {
    return this.request<T>('PUT', path, data, headers);
  }

  async delete<T>(path: string, headers?: Record<string, string>): Promise<HttpResponse<T>> {
    return this.request<T>('DELETE', path, undefined, headers);
  }

  private async request<T>(
    method: string,
    path: string,
    data?: any,
    headers?: Record<string, string>
  ): Promise<HttpResponse<T>> {
    const url = `${this.baseUrl}${path}`;
    const requestHeaders = { ...this.defaultHeaders, ...headers };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const requestOptions: RequestInit = {
        method,
        headers: requestHeaders,
        signal: controller.signal
      };

      if (data && (method === 'POST' || method === 'PUT')) {
        requestOptions.body = JSON.stringify(data);
      }

      const response = await fetch(url, requestOptions);
      clearTimeout(timeoutId);

      let responseData: T | undefined;
      const contentType = response.headers.get('content-type');
      
      if (contentType && contentType.includes('application/json')) {
        try {
          responseData = await response.json();
        } catch (parseError) {
          console.warn('Failed to parse JSON response:', parseError);
        }
      }

      if (response.ok) {
        return {
          success: true,
          data: responseData,
          status: response.status
        };
      } else {
        return {
          success: false,
          error: `HTTP ${response.status}: ${response.statusText}`,
          status: response.status,
          data: responseData
        };
      }
    } catch (error) {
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
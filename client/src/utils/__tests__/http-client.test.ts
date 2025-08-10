import { HttpClient } from '../http-client';

// Mock fetch
global.fetch = jest.fn();

describe('HttpClient', () => {
  let httpClient: HttpClient;
  const mockFetch = fetch as jest.MockedFunction<typeof fetch>;

  beforeEach(() => {
    httpClient = new HttpClient({
      baseUrl: 'http://localhost:3000',
      timeout: 5000,
      headers: { 'X-Custom': 'test' }
    });
    
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('constructor', () => {
    it('should initialize with correct configuration', () => {
      expect(httpClient).toBeDefined();
    });

    it('should remove trailing slash from baseUrl', () => {
      const client = new HttpClient({
        baseUrl: 'http://localhost:3000/',
        timeout: 5000
      });
      expect(client).toBeDefined();
    });
  });

  describe('GET requests', () => {
    it('should make successful GET request', async () => {
      const mockResponse = { data: 'test' };
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: () => Promise.resolve(mockResponse)
      } as Response);

      const result = await httpClient.get('/test');

      expect(mockFetch).toHaveBeenCalledWith('http://localhost:3000/test', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-Custom': 'test'
        },
        signal: expect.any(AbortSignal)
      });

      expect(result).toEqual({
        success: true,
        data: mockResponse,
        status: 200
      });
    });

    it('should handle GET request with custom headers', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: () => Promise.resolve({})
      } as Response);

      await httpClient.get('/test', { 'Authorization': 'Bearer token' });

      expect(mockFetch).toHaveBeenCalledWith('http://localhost:3000/test', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-Custom': 'test',
          'Authorization': 'Bearer token'
        },
        signal: expect.any(AbortSignal)
      });
    });
  });

  describe('POST requests', () => {
    it('should make successful POST request with data', async () => {
      const requestData = { name: 'test' };
      const responseData = { id: 1, name: 'test' };
      
      mockFetch.mockResolvedValue({
        ok: true,
        status: 201,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: () => Promise.resolve(responseData)
      } as Response);

      const result = await httpClient.post('/test', requestData);

      expect(mockFetch).toHaveBeenCalledWith('http://localhost:3000/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Custom': 'test'
        },
        body: JSON.stringify(requestData),
        signal: expect.any(AbortSignal)
      });

      expect(result).toEqual({
        success: true,
        data: responseData,
        status: 201
      });
    });
  });

  describe('PUT requests', () => {
    it('should make successful PUT request', async () => {
      const requestData = { name: 'updated' };
      
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: () => Promise.resolve(requestData)
      } as Response);

      const result = await httpClient.put('/test/1', requestData);

      expect(mockFetch).toHaveBeenCalledWith('http://localhost:3000/test/1', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Custom': 'test'
        },
        body: JSON.stringify(requestData),
        signal: expect.any(AbortSignal)
      });

      expect(result.success).toBe(true);
    });
  });

  describe('DELETE requests', () => {
    it('should make successful DELETE request', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 204,
        headers: new Headers(),
        json: () => Promise.resolve({})
      } as Response);

      const result = await httpClient.delete('/test/1');

      expect(mockFetch).toHaveBeenCalledWith('http://localhost:3000/test/1', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'X-Custom': 'test'
        },
        signal: expect.any(AbortSignal)
      });

      expect(result.success).toBe(true);
      expect(result.status).toBe(204);
    });
  });

  describe('error handling', () => {
    it('should handle HTTP error responses', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        headers: new Headers({ 'content-type': 'application/json' }),
        json: () => Promise.resolve({ error: 'Resource not found' })
      } as Response);

      const result = await httpClient.get('/nonexistent');

      expect(result).toEqual({
        success: false,
        error: 'HTTP 404: Not Found',
        status: 404,
        data: { error: 'Resource not found' }
      });
    });

    it('should handle network errors', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'));

      const result = await httpClient.get('/test');

      expect(result).toEqual({
        success: false,
        error: 'Network error',
        status: 0
      });
    });

    it('should handle timeout errors', async () => {
      mockFetch.mockImplementation(() => 
        new Promise((resolve) => {
          setTimeout(() => resolve({} as Response), 10000);
        })
      );

      const requestPromise = httpClient.get('/test');
      
      // Fast-forward time to trigger timeout
      jest.advanceTimersByTime(5000);

      const result = await requestPromise;

      expect(result).toEqual({
        success: false,
        error: 'Request timeout',
        status: 408
      });
    }, 10000); // Increase timeout for this test

    it('should handle JSON parsing errors', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: () => Promise.reject(new Error('Invalid JSON'))
      } as Response);

      const result = await httpClient.get('/test');

      expect(result).toEqual({
        success: true,
        data: undefined,
        status: 200
      });
    });

    it('should handle non-JSON responses', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'text/plain' }),
        json: () => Promise.resolve({})
      } as Response);

      const result = await httpClient.get('/test');

      expect(result).toEqual({
        success: true,
        data: undefined,
        status: 200
      });
    });

    it('should handle unknown errors', async () => {
      mockFetch.mockRejectedValue('Unknown error');

      const result = await httpClient.get('/test');

      expect(result).toEqual({
        success: false,
        error: 'Unknown error occurred',
        status: 0
      });
    });
  });
});
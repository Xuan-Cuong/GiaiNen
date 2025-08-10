import { RetryHandler } from '../retry-handler';

describe('RetryHandler', () => {
  let retryHandler: RetryHandler;

  beforeEach(() => {
    retryHandler = new RetryHandler({
      maxRetries: 3,
      baseDelay: 100,
      maxDelay: 1000,
      backoffMultiplier: 2
    });

    jest.useFakeTimers();
    jest.spyOn(global, 'setTimeout');
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('successful operations', () => {
    it('should return result on first attempt', async () => {
      const operation = jest.fn().mockResolvedValue('success');

      const result = await retryHandler.execute(operation);

      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(1);
    });
  });

  describe('retry logic', () => {
    it('should retry on retryable errors', async () => {
      const operation = jest.fn()
        .mockRejectedValueOnce(new Error('Network error'))
        .mockRejectedValueOnce(new Error('Timeout'))
        .mockResolvedValue('success');

      const executePromise = retryHandler.execute(operation);

      // Fast-forward through delays
      jest.advanceTimersByTime(100); // First retry delay
      await Promise.resolve(); // Let the promise resolve
      jest.advanceTimersByTime(200); // Second retry delay
      await Promise.resolve(); // Let the promise resolve

      const result = await executePromise;

      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(3);
    });

    it('should use exponential backoff', async () => {
      const operation = jest.fn()
        .mockRejectedValueOnce(new Error('Network error'))
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValue('success');

      const executePromise = retryHandler.execute(operation);

      // Check first delay (100ms)
      expect(setTimeout).toHaveBeenLastCalledWith(expect.any(Function), 100);
      jest.advanceTimersByTime(100);
      await Promise.resolve();

      // Check second delay (200ms)
      expect(setTimeout).toHaveBeenLastCalledWith(expect.any(Function), 200);
      jest.advanceTimersByTime(200);
      await Promise.resolve();

      const result = await executePromise;
      expect(result).toBe('success');
    });

    it('should respect max delay', async () => {
      const shortMaxDelayHandler = new RetryHandler({
        maxRetries: 5,
        baseDelay: 100,
        maxDelay: 150,
        backoffMultiplier: 2
      });

      const operation = jest.fn()
        .mockRejectedValueOnce(new Error('Network error'))
        .mockRejectedValueOnce(new Error('Network error'))
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValue('success');

      const executePromise = shortMaxDelayHandler.execute(operation);

      // First delay: 100ms
      jest.advanceTimersByTime(100);
      await Promise.resolve();

      // Second delay: should be capped at 150ms instead of 200ms
      expect(setTimeout).toHaveBeenLastCalledWith(expect.any(Function), 150);
      jest.advanceTimersByTime(150);
      await Promise.resolve();

      // Third delay: should still be capped at 150ms
      expect(setTimeout).toHaveBeenLastCalledWith(expect.any(Function), 150);
      jest.advanceTimersByTime(150);
      await Promise.resolve();

      const result = await executePromise;
      expect(result).toBe('success');
    });

    it('should throw error after max retries', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Persistent error'));

      const executePromise = retryHandler.execute(operation);

      // Fast-forward through all retry delays
      for (let i = 0; i < 3; i++) {
        jest.advanceTimersByTime(1000);
        await Promise.resolve();
      }

      await expect(executePromise).rejects.toThrow('Persistent error');
      expect(operation).toHaveBeenCalledTimes(4); // Initial + 3 retries
    });
  });

  describe('retry conditions', () => {
    it('should not retry on non-retryable errors', async () => {
      const operation = jest.fn().mockRejectedValue({ status: 400, message: 'Bad Request' });

      await expect(retryHandler.execute(operation)).rejects.toEqual({
        status: 400,
        message: 'Bad Request'
      });

      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('should retry on 5xx server errors', async () => {
      const operation = jest.fn()
        .mockRejectedValueOnce({ status: 500, message: 'Internal Server Error' })
        .mockResolvedValue('success');

      const executePromise = retryHandler.execute(operation);

      jest.advanceTimersByTime(100);
      await Promise.resolve();

      const result = await executePromise;
      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(2);
    }, 10000);

    it('should retry on timeout errors (408)', async () => {
      const operation = jest.fn()
        .mockRejectedValueOnce({ status: 408, message: 'Request Timeout' })
        .mockResolvedValue('success');

      const executePromise = retryHandler.execute(operation);

      jest.advanceTimersByTime(100);
      await Promise.resolve();

      const result = await executePromise;
      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(2);
    }, 10000);

    it('should retry on rate limit errors (429)', async () => {
      const operation = jest.fn()
        .mockRejectedValueOnce({ status: 429, message: 'Too Many Requests' })
        .mockResolvedValue('success');

      const executePromise = retryHandler.execute(operation);

      jest.advanceTimersByTime(100);
      await Promise.resolve();

      const result = await executePromise;
      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(2);
    }, 10000);

    it('should retry on AbortError', async () => {
      const abortError = new Error('Request aborted');
      abortError.name = 'AbortError';

      const operation = jest.fn()
        .mockRejectedValueOnce(abortError)
        .mockResolvedValue('success');

      const executePromise = retryHandler.execute(operation);

      jest.advanceTimersByTime(100);
      await Promise.resolve();

      const result = await executePromise;
      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(2);
    }, 10000);

    it('should retry on fetch TypeError', async () => {
      const fetchError = new TypeError('Failed to fetch');

      const operation = jest.fn()
        .mockRejectedValueOnce(fetchError)
        .mockResolvedValue('success');

      const executePromise = retryHandler.execute(operation);

      jest.advanceTimersByTime(100);
      await Promise.resolve();

      const result = await executePromise;
      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(2);
    }, 10000);
  });

  describe('custom retry condition', () => {
    it('should use custom retry condition', async () => {
      const customRetryHandler = new RetryHandler({
        maxRetries: 2,
        baseDelay: 100,
        maxDelay: 1000,
        retryCondition: (error) => error.message === 'custom-retryable'
      });

      const operation = jest.fn()
        .mockRejectedValueOnce(new Error('custom-retryable'))
        .mockResolvedValue('success');

      const executePromise = customRetryHandler.execute(operation);

      jest.advanceTimersByTime(100);
      await Promise.resolve();

      const result = await executePromise;
      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(2);
    }, 10000);

    it('should not retry when custom condition returns false', async () => {
      const customRetryHandler = new RetryHandler({
        maxRetries: 2,
        baseDelay: 100,
        maxDelay: 1000,
        retryCondition: (error) => error.message === 'custom-retryable'
      });

      const operation = jest.fn().mockRejectedValue(new Error('not-retryable'));

      await expect(customRetryHandler.execute(operation)).rejects.toThrow('not-retryable');
      expect(operation).toHaveBeenCalledTimes(1);
    });
  });
});
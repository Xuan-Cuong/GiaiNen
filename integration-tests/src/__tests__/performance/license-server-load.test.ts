import { PerformanceTestRunner } from '../../performance/performance-test-runner';
import { LoadTestRunner } from '../../performance/load-test-runner';
import * as config from '../../performance/performance-config.json';

describe('License Server Load Tests', () => {
  let performanceRunner: PerformanceTestRunner;
  let loadTestRunner: LoadTestRunner;

  beforeAll(() => {
    performanceRunner = new PerformanceTestRunner();
    loadTestRunner = new LoadTestRunner();
  });

  describe('API Endpoint Load Testing', () => {
    test('should handle license validation under load', async () => {
      const testOptions = {
        url: `${config.loadTest.baseUrl}/api/licenses/validate`,
        method: 'POST' as const,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token'
        },
        body: JSON.stringify({
          licenseKey: 'test-license-key-' + Date.now(),
          productId: 'test-product'
        }),
        concurrency: config.loadTest.concurrency.medium,
        duration: config.loadTest.duration.short
      };

      const result = await loadTestRunner.runLoadTest(testOptions);

      expect(result.totalRequests).toBeGreaterThan(0);
      expect(result.errorRate).toBeLessThanOrEqual(config.loadTest.thresholds.errorRate);
      expect(result.p95ResponseTime).toBeLessThanOrEqual(config.loadTest.thresholds.responseTime.p95);
      expect(result.throughput).toBeGreaterThanOrEqual(config.loadTest.thresholds.throughput.min);
    }, 60000);

    test('should handle activation code generation under load', async () => {
      const testOptions = {
        url: `${config.loadTest.baseUrl}/api/activation-codes`,
        method: 'POST' as const,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token'
        },
        body: JSON.stringify({
          productId: 'test-product',
          customerId: 'test-customer-' + Date.now(),
          expiresAt: new Date(Date.now() + 86400000).toISOString()
        }),
        concurrency: config.loadTest.concurrency.low,
        duration: config.loadTest.duration.short
      };

      const result = await loadTestRunner.runLoadTest(testOptions);

      expect(result.totalRequests).toBeGreaterThan(0);
      expect(result.errorRate).toBeLessThanOrEqual(config.loadTest.thresholds.errorRate);
      expect(result.p95ResponseTime).toBeLessThanOrEqual(config.loadTest.thresholds.responseTime.p95);
    }, 60000);

    test('should handle license listing under high concurrency', async () => {
      const testOptions = {
        url: `${config.loadTest.baseUrl}/api/licenses?page=1&limit=10`,
        method: 'GET' as const,
        headers: {
          'Authorization': 'Bearer test-token'
        },
        concurrency: config.loadTest.concurrency.high,
        duration: config.loadTest.duration.medium
      };

      const result = await loadTestRunner.runLoadTest(testOptions);

      expect(result.totalRequests).toBeGreaterThan(0);
      expect(result.errorRate).toBeLessThanOrEqual(config.loadTest.thresholds.errorRate);
      expect(result.p99ResponseTime).toBeLessThanOrEqual(config.loadTest.thresholds.responseTime.p99);
    }, 90000);

    test('should handle analytics queries under load', async () => {
      const testOptions = {
        url: `${config.loadTest.baseUrl}/api/analytics/usage?startDate=2024-01-01&endDate=2024-12-31`,
        method: 'GET' as const,
        headers: {
          'Authorization': 'Bearer test-token'
        },
        concurrency: config.loadTest.concurrency.medium,
        duration: config.loadTest.duration.short
      };

      const result = await loadTestRunner.runLoadTest(testOptions);

      expect(result.totalRequests).toBeGreaterThan(0);
      expect(result.errorRate).toBeLessThanOrEqual(config.loadTest.thresholds.errorRate);
      expect(result.averageResponseTime).toBeLessThan(1000); // Analytics should respond within 1s
    }, 60000);
  });

  describe('Stress Testing', () => {
    test('should maintain performance under extreme load', async () => {
      const testOptions = {
        url: `${config.loadTest.baseUrl}/api/licenses/validate`,
        method: 'POST' as const,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token'
        },
        body: JSON.stringify({
          licenseKey: 'stress-test-key',
          productId: 'test-product'
        }),
        concurrency: config.loadTest.concurrency.high * 2, // Double the normal high concurrency
        duration: config.loadTest.duration.long,
        warmupTime: 10000
      };

      const result = await loadTestRunner.runLoadTest(testOptions);

      // Under stress, we allow higher error rates but still expect basic functionality
      expect(result.errorRate).toBeLessThanOrEqual(0.05); // 5% error rate acceptable under stress
      expect(result.successfulRequests).toBeGreaterThan(0);
      expect(result.throughput).toBeGreaterThan(0);
    }, 180000);
  });

  describe('Performance Regression Testing', () => {
    test('should not regress from baseline performance', async () => {
      // This test would compare against stored baseline metrics
      const baselineMetrics = {
        averageResponseTime: 100, // ms
        p95ResponseTime: 200,
        throughput: 150 // requests/second
      };

      const testOptions = {
        url: `${config.loadTest.baseUrl}/api/licenses/validate`,
        method: 'POST' as const,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token'
        },
        body: JSON.stringify({
          licenseKey: 'regression-test-key',
          productId: 'test-product'
        }),
        concurrency: config.loadTest.concurrency.medium,
        duration: config.loadTest.duration.medium
      };

      const result = await loadTestRunner.runLoadTest(testOptions);

      // Allow 20% degradation from baseline
      expect(result.averageResponseTime).toBeLessThanOrEqual(baselineMetrics.averageResponseTime * 1.2);
      expect(result.p95ResponseTime).toBeLessThanOrEqual(baselineMetrics.p95ResponseTime * 1.2);
      expect(result.throughput).toBeGreaterThanOrEqual(baselineMetrics.throughput * 0.8);
    }, 90000);
  });
});
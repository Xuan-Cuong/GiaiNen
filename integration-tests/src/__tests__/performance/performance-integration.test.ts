import { PerformanceTestRunner } from '../../performance/performance-test-runner';

describe('Performance Integration Tests', () => {
  let performanceRunner: PerformanceTestRunner;

  beforeAll(() => {
    performanceRunner = new PerformanceTestRunner();
  });

  describe('Full Performance Test Suite', () => {
    test('should run complete performance test suite successfully', async () => {
      const results = await performanceRunner.runFullPerformanceTestSuite();

      // Verify all test categories were executed
      expect(results.loadTests.length).toBeGreaterThan(0);
      expect(results.contentProtectionTests.length).toBeGreaterThan(0);
      expect(results.cachingOptimizationTests.length).toBeGreaterThan(0);

      // Verify summary is generated
      expect(results.summary.totalTests).toBeGreaterThan(0);
      expect(results.summary.passedTests).toBeGreaterThanOrEqual(0);
      expect(results.summary.failedTests).toBeGreaterThanOrEqual(0);
      expect(results.summary.totalTests).toBe(
        results.summary.passedTests + results.summary.failedTests
      );
    }, 300000); // 5 minutes timeout for full suite

    test('should provide comprehensive performance recommendations', async () => {
      const results = await performanceRunner.runFullPerformanceTestSuite();

      // Should have recommendations if there are any issues
      if (results.summary.failedTests > 0) {
        expect(results.summary.recommendations.length).toBeGreaterThan(0);
      }

      // Recommendations should be actionable
      results.summary.recommendations.forEach(recommendation => {
        expect(recommendation.length).toBeGreaterThan(10);
        expect(typeof recommendation).toBe('string');
      });
    }, 300000);

    test('should maintain acceptable overall performance standards', async () => {
      const results = await performanceRunner.runFullPerformanceTestSuite();

      // At least 70% of tests should pass for acceptable performance
      const successRate = results.summary.passedTests / results.summary.totalTests;
      expect(successRate).toBeGreaterThanOrEqual(0.7);

      // Critical load tests should pass
      const criticalLoadTests = results.loadTests.filter(test => 
        test.endpoint.includes('/api/licenses/validate') ||
        test.endpoint.includes('/api/activation-codes')
      );
      
      const passedCriticalTests = criticalLoadTests.filter(test => test.passed);
      expect(passedCriticalTests.length).toBeGreaterThan(0);
    }, 300000);
  });

  describe('Performance Regression Detection', () => {
    test('should detect performance regressions in API endpoints', async () => {
      const results = await performanceRunner.runFullPerformanceTestSuite();

      // Check for performance regressions in load tests
      results.loadTests.forEach(test => {
        if (!test.passed) {
          // Log regression details for analysis
          console.log(`Performance regression detected in ${test.endpoint}:`);
          console.log(`- Response time P95: ${test.p95ResponseTime}ms`);
          console.log(`- Error rate: ${(test.errorRate * 100).toFixed(2)}%`);
          console.log(`- Throughput: ${test.throughput.toFixed(2)} req/s`);
        }
      });

      // At least core endpoints should meet performance standards
      const coreEndpoints = results.loadTests.filter(test => 
        test.endpoint.includes('/api/licenses/validate')
      );
      expect(coreEndpoints.some(test => test.passed)).toBe(true);
    }, 300000);

    test('should detect content protection performance issues', async () => {
      const results = await performanceRunner.runFullPerformanceTestSuite();

      // Check for content protection performance issues
      const failedProtectionTests = results.contentProtectionTests.filter(test => !test.passed);
      
      if (failedProtectionTests.length > 0) {
        failedProtectionTests.forEach(test => {
          console.log(`Content protection performance issue in ${test.testName}:`);
          test.issues.forEach(issue => console.log(`- ${issue}`));
        });
      }

      // At least small file encryption should pass
      const smallFileTest = results.contentProtectionTests.find(test => test.testName === 'small');
      expect(smallFileTest?.passed).toBe(true);
    }, 300000);

    test('should detect caching performance degradation', async () => {
      const results = await performanceRunner.runFullPerformanceTestSuite();

      // Check for caching performance issues
      const poorCachingResults = results.cachingOptimizationTests.filter(test => 
        test.improvement < 0 // Performance degraded
      );

      if (poorCachingResults.length > 0) {
        poorCachingResults.forEach(result => {
          console.log(`Caching performance degradation in ${result.cacheType} - ${result.scenario}:`);
          console.log(`- Improvement: ${result.improvement.toFixed(2)}%`);
          result.recommendations.forEach(rec => console.log(`- ${rec}`));
        });
      }

      // License validation caching should show improvement
      const licenseValidationResults = results.cachingOptimizationTests.filter(test => 
        test.cacheType === 'license_validation'
      );
      expect(licenseValidationResults.some(test => test.improvement >= 0)).toBe(true);
    }, 300000);
  });

  describe('Performance Monitoring Integration', () => {
    test('should generate performance metrics for monitoring', async () => {
      const results = await performanceRunner.runFullPerformanceTestSuite();

      // Verify metrics are available for monitoring systems
      expect(results.summary).toHaveProperty('totalTests');
      expect(results.summary).toHaveProperty('passedTests');
      expect(results.summary).toHaveProperty('failedTests');
      expect(results.summary).toHaveProperty('recommendations');

      // Load test metrics should be detailed
      results.loadTests.forEach(test => {
        expect(test).toHaveProperty('endpoint');
        expect(test).toHaveProperty('totalRequests');
        expect(test).toHaveProperty('averageResponseTime');
        expect(test).toHaveProperty('p95ResponseTime');
        expect(test).toHaveProperty('p99ResponseTime');
        expect(test).toHaveProperty('throughput');
        expect(test).toHaveProperty('errorRate');
      });
    }, 300000);

    test('should provide performance trend data', async () => {
      // Run performance tests multiple times to establish trend
      const runs = 2;
      const trendData = [];

      for (let i = 0; i < runs; i++) {
        const results = await performanceRunner.runFullPerformanceTestSuite();
        trendData.push({
          timestamp: new Date().toISOString(),
          successRate: results.summary.passedTests / results.summary.totalTests,
          totalTests: results.summary.totalTests,
          recommendations: results.summary.recommendations.length
        });
      }

      expect(trendData.length).toBe(runs);
      
      // Verify trend data structure
      trendData.forEach(data => {
        expect(data).toHaveProperty('timestamp');
        expect(data).toHaveProperty('successRate');
        expect(data).toHaveProperty('totalTests');
        expect(data).toHaveProperty('recommendations');
        expect(data.successRate).toBeGreaterThanOrEqual(0);
        expect(data.successRate).toBeLessThanOrEqual(1);
      });
    }, 600000); // 10 minutes for trend analysis
  });
});
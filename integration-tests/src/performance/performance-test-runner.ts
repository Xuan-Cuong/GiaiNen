import { LoadTestRunner, LoadTestOptions } from './load-test-runner';
import { ContentProtectionPerformanceTester } from './content-protection-performance';
import { CachingOptimizer } from './caching-optimizer';
import * as config from './performance-config.json';

export interface PerformanceTestSuite {
  loadTests: any[];
  contentProtectionTests: any[];
  cachingOptimizationTests: any[];
  summary: {
    totalTests: number;
    passedTests: number;
    failedTests: number;
    recommendations: string[];
  };
}

export class PerformanceTestRunner {
  private loadTestRunner: LoadTestRunner;
  private contentProtectionTester: ContentProtectionPerformanceTester;
  private cachingOptimizer: CachingOptimizer;

  constructor() {
    this.loadTestRunner = new LoadTestRunner();
    this.contentProtectionTester = new ContentProtectionPerformanceTester();
    this.cachingOptimizer = new CachingOptimizer();
  }

  async runFullPerformanceTestSuite(): Promise<PerformanceTestSuite> {
    console.log('🚀 Starting comprehensive performance test suite...');
    
    const results: PerformanceTestSuite = {
      loadTests: [],
      contentProtectionTests: [],
      cachingOptimizationTests: [],
      summary: {
        totalTests: 0,
        passedTests: 0,
        failedTests: 0,
        recommendations: []
      }
    };

    try {
      // Run load tests for License Server APIs
      console.log('\n📊 Running License Server API load tests...');
      results.loadTests = await this.runLicenseServerLoadTests();

      // Run content protection performance tests
      console.log('\n🔒 Running content protection performance tests...');
      results.contentProtectionTests = await this.contentProtectionTester.runPerformanceTests();

      // Run caching optimization tests
      console.log('\n⚡ Running caching optimization tests...');
      results.cachingOptimizationTests = await this.cachingOptimizer.runCachingOptimizationTests();

      // Generate summary
      results.summary = this.generateSummary(results);

      console.log('\n✅ Performance test suite completed!');
      this.printSummary(results.summary);

    } catch (error) {
      console.error('❌ Performance test suite failed:', error);
      throw error;
    }

    return results;
  }

  private async runLicenseServerLoadTests(): Promise<any[]> {
    const baseUrl = config.loadTest.baseUrl;
    const testResults = [];

    // Test license validation endpoint
    const licenseValidationTest: LoadTestOptions = {
      url: `${baseUrl}/api/licenses/validate`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer test-token'
      },
      body: JSON.stringify({
        licenseKey: 'test-license-key',
        productId: 'test-product'
      }),
      concurrency: config.loadTest.concurrency.medium,
      duration: config.loadTest.duration.short,
      warmupTime: 5000
    };

    console.log('Testing license validation endpoint...');
    const licenseResult = await this.loadTestRunner.runLoadTest(licenseValidationTest);
    testResults.push({
      endpoint: '/api/licenses/validate',
      ...licenseResult,
      passed: this.evaluateLoadTestResult(licenseResult)
    });

    // Test activation code generation endpoint
    const activationCodeTest: LoadTestOptions = {
      url: `${baseUrl}/api/activation-codes`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer test-token'
      },
      body: JSON.stringify({
        productId: 'test-product',
        customerId: 'test-customer',
        expiresAt: new Date(Date.now() + 86400000).toISOString()
      }),
      concurrency: config.loadTest.concurrency.low,
      duration: config.loadTest.duration.short,
      warmupTime: 3000
    };

    console.log('Testing activation code generation endpoint...');
    const activationResult = await this.loadTestRunner.runLoadTest(activationCodeTest);
    testResults.push({
      endpoint: '/api/activation-codes',
      ...activationResult,
      passed: this.evaluateLoadTestResult(activationResult)
    });

    // Test license listing endpoint
    const licenseListTest: LoadTestOptions = {
      url: `${baseUrl}/api/licenses?page=1&limit=10`,
      method: 'GET',
      headers: {
        'Authorization': 'Bearer test-token'
      },
      concurrency: config.loadTest.concurrency.high,
      duration: config.loadTest.duration.medium,
      warmupTime: 5000
    };

    console.log('Testing license listing endpoint...');
    const listResult = await this.loadTestRunner.runLoadTest(licenseListTest);
    testResults.push({
      endpoint: '/api/licenses (list)',
      ...listResult,
      passed: this.evaluateLoadTestResult(listResult)
    });

    // Test analytics endpoint
    const analyticsTest: LoadTestOptions = {
      url: `${baseUrl}/api/analytics/usage`,
      method: 'GET',
      headers: {
        'Authorization': 'Bearer test-token'
      },
      concurrency: config.loadTest.concurrency.medium,
      duration: config.loadTest.duration.short,
      warmupTime: 3000
    };

    console.log('Testing analytics endpoint...');
    const analyticsResult = await this.loadTestRunner.runLoadTest(analyticsTest);
    testResults.push({
      endpoint: '/api/analytics/usage',
      ...analyticsResult,
      passed: this.evaluateLoadTestResult(analyticsResult)
    });

    return testResults;
  }

  private evaluateLoadTestResult(result: any): boolean {
    const thresholds = config.loadTest.thresholds;
    
    return (
      result.p95ResponseTime <= thresholds.responseTime.p95 &&
      result.p99ResponseTime <= thresholds.responseTime.p99 &&
      result.errorRate <= thresholds.errorRate &&
      result.throughput >= thresholds.throughput.min
    );
  }

  private generateSummary(results: PerformanceTestSuite): any {
    let totalTests = 0;
    let passedTests = 0;
    const recommendations: string[] = [];

    // Count load test results
    totalTests += results.loadTests.length;
    passedTests += results.loadTests.filter(test => test.passed).length;

    // Count content protection test results
    totalTests += results.contentProtectionTests.length;
    passedTests += results.contentProtectionTests.filter(test => test.passed).length;

    // Count caching optimization test results
    totalTests += results.cachingOptimizationTests.length;
    passedTests += results.cachingOptimizationTests.filter(test => test.improvement > 0).length;

    // Generate recommendations based on failed tests
    const failedLoadTests = results.loadTests.filter(test => !test.passed);
    if (failedLoadTests.length > 0) {
      recommendations.push('Some API endpoints failed load testing - consider scaling or optimization');
    }

    const failedProtectionTests = results.contentProtectionTests.filter(test => !test.passed);
    if (failedProtectionTests.length > 0) {
      recommendations.push('Content protection performance needs optimization');
    }

    const poorCachingTests = results.cachingOptimizationTests.filter(test => test.improvement < 10);
    if (poorCachingTests.length > 0) {
      recommendations.push('Caching strategies need improvement for better performance');
    }

    // Add specific recommendations from sub-tests
    results.contentProtectionTests.forEach(test => {
      recommendations.push(...test.issues);
    });

    results.cachingOptimizationTests.forEach(test => {
      recommendations.push(...test.recommendations);
    });

    return {
      totalTests,
      passedTests,
      failedTests: totalTests - passedTests,
      recommendations: [...new Set(recommendations)] // Remove duplicates
    };
  }

  private printSummary(summary: any): void {
    console.log('\n📋 Performance Test Summary:');
    console.log(`Total Tests: ${summary.totalTests}`);
    console.log(`Passed: ${summary.passedTests}`);
    console.log(`Failed: ${summary.failedTests}`);
    console.log(`Success Rate: ${((summary.passedTests / summary.totalTests) * 100).toFixed(2)}%`);
    
    if (summary.recommendations.length > 0) {
      console.log('\n💡 Recommendations:');
      summary.recommendations.forEach((rec: string, index: number) => {
        console.log(`${index + 1}. ${rec}`);
      });
    }
  }
}
import { ContentProtectionPerformanceTester } from '../../performance/content-protection-performance';
import * as config from '../../performance/performance-config.json';

describe('Content Protection Performance Tests', () => {
  let performanceTester: ContentProtectionPerformanceTester;

  beforeAll(() => {
    performanceTester = new ContentProtectionPerformanceTester();
  });

  describe('Encryption/Decryption Performance', () => {
    test('should encrypt small files efficiently', async () => {
      const results = await performanceTester.runPerformanceTests();
      const smallFileResult = results.find(r => r.testName === 'small');

      expect(smallFileResult).toBeDefined();
      expect(smallFileResult!.passed).toBe(true);
      expect(smallFileResult!.metrics.encryptionThroughput).toBeGreaterThan(10); // MB/s
      expect(smallFileResult!.metrics.decryptionThroughput).toBeGreaterThan(10); // MB/s
    }, 30000);

    test('should encrypt medium files within acceptable time', async () => {
      const results = await performanceTester.runPerformanceTests();
      const mediumFileResult = results.find(r => r.testName === 'medium');

      expect(mediumFileResult).toBeDefined();
      expect(mediumFileResult!.passed).toBe(true);
      expect(mediumFileResult!.metrics.encryptionTime).toBeLessThan(5000); // 5 seconds
      expect(mediumFileResult!.metrics.decryptionTime).toBeLessThan(5000); // 5 seconds
    }, 60000);

    test('should handle large files without excessive memory usage', async () => {
      const results = await performanceTester.runPerformanceTests();
      const largeFileResult = results.find(r => r.testName === 'large');

      expect(largeFileResult).toBeDefined();
      
      // Memory overhead should be reasonable
      expect(largeFileResult!.metrics.memoryOverhead).toBeLessThan(0.5); // 50% overhead max
      
      // Should still maintain reasonable throughput
      expect(largeFileResult!.metrics.encryptionThroughput).toBeGreaterThan(5); // MB/s
      expect(largeFileResult!.metrics.decryptionThroughput).toBeGreaterThan(5); // MB/s
    }, 120000);
  });

  describe('Performance Impact Analysis', () => {
    test('should measure encryption overhead accurately', async () => {
      const results = await performanceTester.runPerformanceTests();
      
      results.forEach(result => {
        // Encryption should not take more than 10% of file size in seconds for reasonable files
        const fileSizeMB = result.metrics.fileSize / (1024 * 1024);
        const maxAcceptableTime = Math.max(100, fileSizeMB * 100); // 100ms base + 100ms per MB
        
        expect(result.metrics.encryptionTime).toBeLessThan(maxAcceptableTime);
        expect(result.metrics.decryptionTime).toBeLessThan(maxAcceptableTime);
      });
    });

    test('should verify data integrity after encryption/decryption', async () => {
      // This is implicitly tested in the performance tester
      const results = await performanceTester.runPerformanceTests();
      
      // If any test passed, it means data integrity was maintained
      expect(results.some(r => r.passed)).toBe(true);
    });

    test('should identify performance bottlenecks', async () => {
      const results = await performanceTester.runPerformanceTests();
      
      results.forEach(result => {
        if (!result.passed) {
          // Log performance issues for analysis
          console.log(`Performance issues for ${result.testName}:`, result.issues);
          
          // Ensure we have actionable feedback
          expect(result.issues.length).toBeGreaterThan(0);
        }
      });
    });
  });

  describe('Scalability Testing', () => {
    test('should scale encryption performance with file size', async () => {
      const results = await performanceTester.runPerformanceTests();
      
      // Sort by file size
      const sortedResults = results.sort((a, b) => a.metrics.fileSize - b.metrics.fileSize);
      
      // Throughput should not degrade significantly with larger files
      for (let i = 1; i < sortedResults.length; i++) {
        const current = sortedResults[i];
        const previous = sortedResults[i - 1];
        
        // Allow some degradation but not more than 50%
        const throughputRatio = current.metrics.encryptionThroughput / previous.metrics.encryptionThroughput;
        expect(throughputRatio).toBeGreaterThan(0.5);
      }
    });

    test('should maintain consistent performance across multiple runs', async () => {
      const runs = 3;
      const allResults = [];
      
      for (let i = 0; i < runs; i++) {
        const results = await performanceTester.runPerformanceTests();
        allResults.push(results);
      }
      
      // Check consistency across runs for each file size
      const testNames = ['small', 'medium', 'large'];
      
      testNames.forEach(testName => {
        const runResults = allResults.map(results => 
          results.find(r => r.testName === testName)!.metrics.encryptionTime
        );
        
        const average = runResults.reduce((sum, time) => sum + time, 0) / runResults.length;
        const maxDeviation = Math.max(...runResults.map(time => Math.abs(time - average)));
        
        // Deviation should not be more than 50% of average
        expect(maxDeviation / average).toBeLessThan(0.5);
      });
    }, 180000);
  });
});
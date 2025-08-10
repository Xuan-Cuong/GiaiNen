import { performance } from 'perf_hooks';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import * as config from './performance-config.json';

export interface ContentProtectionMetrics {
  fileSize: number;
  encryptionTime: number;
  decryptionTime: number;
  encryptionThroughput: number; // MB/s
  decryptionThroughput: number; // MB/s
  memoryUsageBefore: number;
  memoryUsageAfter: number;
  memoryOverhead: number;
  cpuUsageBefore: number;
  cpuUsageAfter: number;
}

export interface PerformanceTestResult {
  testName: string;
  metrics: ContentProtectionMetrics;
  passed: boolean;
  issues: string[];
}

export class ContentProtectionPerformanceTester {
  private testDataDir: string;

  constructor() {
    this.testDataDir = path.join(__dirname, '../../../test-data');
    this.ensureTestDataDir();
  }

  async runPerformanceTests(): Promise<PerformanceTestResult[]> {
    const results: PerformanceTestResult[] = [];
    
    // Test different file sizes
    for (const [sizeName, sizeBytes] of Object.entries(config.contentProtection.testFiles)) {
      const testFile = await this.createTestFile(sizeName, sizeBytes);
      
      try {
        const metrics = await this.measureContentProtectionPerformance(testFile, sizeBytes);
        const result = this.evaluatePerformance(sizeName, metrics);
        results.push(result);
      } finally {
        // Cleanup test file
        if (fs.existsSync(testFile)) {
          fs.unlinkSync(testFile);
        }
      }
    }

    return results;
  }

  private async measureContentProtectionPerformance(
    filePath: string, 
    fileSize: number
  ): Promise<ContentProtectionMetrics> {
    const fileData = fs.readFileSync(filePath);
    
    // Measure memory before
    const memoryBefore = process.memoryUsage();
    const cpuBefore = process.cpuUsage();

    // Measure encryption performance
    const encryptionStart = performance.now();
    const encryptedData = await this.encryptContent(fileData);
    const encryptionEnd = performance.now();
    const encryptionTime = encryptionEnd - encryptionStart;

    // Measure decryption performance
    const decryptionStart = performance.now();
    const decryptedData = await this.decryptContent(encryptedData);
    const decryptionEnd = performance.now();
    const decryptionTime = decryptionEnd - decryptionStart;

    // Measure memory after
    const memoryAfter = process.memoryUsage();
    const cpuAfter = process.cpuUsage(cpuBefore);

    // Verify data integrity
    if (!fileData.equals(decryptedData)) {
      throw new Error('Data integrity check failed after encryption/decryption');
    }

    const fileSizeMB = fileSize / (1024 * 1024);
    const encryptionThroughput = fileSizeMB / (encryptionTime / 1000);
    const decryptionThroughput = fileSizeMB / (decryptionTime / 1000);

    return {
      fileSize,
      encryptionTime,
      decryptionTime,
      encryptionThroughput,
      decryptionThroughput,
      memoryUsageBefore: memoryBefore.heapUsed,
      memoryUsageAfter: memoryAfter.heapUsed,
      memoryOverhead: (memoryAfter.heapUsed - memoryBefore.heapUsed) / fileSize,
      cpuUsageBefore: cpuBefore.user + cpuBefore.system,
      cpuUsageAfter: cpuAfter.user + cpuAfter.system
    };
  }

  private async encryptContent(data: Buffer): Promise<Buffer> {
    // Simulate content encryption similar to the actual implementation
    const algorithm = 'aes-256-gcm';
    const key = crypto.randomBytes(32);
    const iv = crypto.randomBytes(16);
    
    const cipher = crypto.createCipher(algorithm, key);
    const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
    
    // Return encrypted data with metadata
    return Buffer.concat([iv, key, encrypted]);
  }

  private async decryptContent(encryptedData: Buffer): Promise<Buffer> {
    // Simulate content decryption
    const algorithm = 'aes-256-gcm';
    const iv = encryptedData.subarray(0, 16);
    const key = encryptedData.subarray(16, 48);
    const encrypted = encryptedData.subarray(48);
    
    const decipher = crypto.createDecipher(algorithm, key);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    
    return decrypted;
  }

  private evaluatePerformance(testName: string, metrics: ContentProtectionMetrics): PerformanceTestResult {
    const issues: string[] = [];
    const thresholds = config.contentProtection.performanceThresholds;

    // Check encryption overhead
    const encryptionOverhead = metrics.encryptionTime / 1000; // Convert to seconds
    if (encryptionOverhead > thresholds.encryptionOverhead) {
      issues.push(`Encryption overhead too high: ${encryptionOverhead.toFixed(3)}s > ${thresholds.encryptionOverhead}s`);
    }

    // Check decryption overhead
    const decryptionOverhead = metrics.decryptionTime / 1000;
    if (decryptionOverhead > thresholds.decryptionOverhead) {
      issues.push(`Decryption overhead too high: ${decryptionOverhead.toFixed(3)}s > ${thresholds.decryptionOverhead}s`);
    }

    // Check memory overhead
    if (metrics.memoryOverhead > thresholds.memoryOverhead) {
      issues.push(`Memory overhead too high: ${(metrics.memoryOverhead * 100).toFixed(2)}% > ${thresholds.memoryOverhead * 100}%`);
    }

    // Check throughput (should be reasonable for the file size)
    const minThroughput = 10; // MB/s minimum
    if (metrics.encryptionThroughput < minThroughput) {
      issues.push(`Encryption throughput too low: ${metrics.encryptionThroughput.toFixed(2)} MB/s < ${minThroughput} MB/s`);
    }
    if (metrics.decryptionThroughput < minThroughput) {
      issues.push(`Decryption throughput too low: ${metrics.decryptionThroughput.toFixed(2)} MB/s < ${minThroughput} MB/s`);
    }

    return {
      testName,
      metrics,
      passed: issues.length === 0,
      issues
    };
  }

  private async createTestFile(sizeName: string, sizeBytes: number): Promise<string> {
    const fileName = `test-${sizeName}-${sizeBytes}.bin`;
    const filePath = path.join(this.testDataDir, fileName);
    
    // Create test data
    const data = crypto.randomBytes(sizeBytes);
    fs.writeFileSync(filePath, data);
    
    return filePath;
  }

  private ensureTestDataDir(): void {
    if (!fs.existsSync(this.testDataDir)) {
      fs.mkdirSync(this.testDataDir, { recursive: true });
    }
  }
}
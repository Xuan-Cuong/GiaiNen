import { performance } from 'perf_hooks';
import * as http from 'http';
import * as https from 'https';
import * as config from './performance-config.json';

export interface LoadTestOptions {
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  headers?: Record<string, string>;
  body?: string;
  concurrency: number;
  duration: number;
  warmupTime?: number;
}

export interface LoadTestResult {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  averageResponseTime: number;
  p95ResponseTime: number;
  p99ResponseTime: number;
  throughput: number;
  errorRate: number;
  errors: Array<{ message: string; count: number }>;
}

export class LoadTestRunner {
  private results: number[] = [];
  private errors: Map<string, number> = new Map();
  private activeRequests = 0;
  private totalRequests = 0;
  private successfulRequests = 0;

  async runLoadTest(options: LoadTestOptions): Promise<LoadTestResult> {
    console.log(`Starting load test: ${options.method} ${options.url}`);
    console.log(`Concurrency: ${options.concurrency}, Duration: ${options.duration}ms`);

    this.resetCounters();
    
    // Warmup phase
    if (options.warmupTime) {
      console.log(`Warmup phase: ${options.warmupTime}ms`);
      await this.runPhase(options, options.warmupTime, Math.min(5, options.concurrency));
      this.resetCounters();
    }

    // Main test phase
    const startTime = performance.now();
    await this.runPhase(options, options.duration, options.concurrency);
    const endTime = performance.now();

    const actualDuration = (endTime - startTime) / 1000; // Convert to seconds
    
    return this.calculateResults(actualDuration);
  }

  private async runPhase(options: LoadTestOptions, duration: number, concurrency: number): Promise<void> {
    const endTime = Date.now() + duration;
    const workers: Promise<void>[] = [];

    for (let i = 0; i < concurrency; i++) {
      workers.push(this.worker(options, endTime));
    }

    await Promise.all(workers);
    
    // Wait for all active requests to complete
    while (this.activeRequests > 0) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }
  }

  private async worker(options: LoadTestOptions, endTime: number): Promise<void> {
    while (Date.now() < endTime) {
      try {
        this.activeRequests++;
        this.totalRequests++;
        
        const startTime = performance.now();
        await this.makeRequest(options);
        const responseTime = performance.now() - startTime;
        
        this.results.push(responseTime);
        this.successfulRequests++;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        this.errors.set(errorMessage, (this.errors.get(errorMessage) || 0) + 1);
      } finally {
        this.activeRequests--;
      }
      
      // Small delay to prevent overwhelming the system
      await new Promise(resolve => setTimeout(resolve, 1));
    }
  }

  private makeRequest(options: LoadTestOptions): Promise<void> {
    return new Promise((resolve, reject) => {
      const url = new URL(options.url);
      const isHttps = url.protocol === 'https:';
      const httpModule = isHttps ? https : http;

      const requestOptions = {
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: url.pathname + url.search,
        method: options.method,
        headers: {
          'Content-Type': 'application/json',
          ...options.headers
        }
      };

      const req = httpModule.request(requestOptions, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
            resolve();
          } else {
            reject(new Error(`HTTP ${res.statusCode}: ${res.statusMessage}`));
          }
        });
      });

      req.on('error', reject);
      req.on('timeout', () => reject(new Error('Request timeout')));
      
      req.setTimeout(5000); // 5 second timeout

      if (options.body) {
        req.write(options.body);
      }
      
      req.end();
    });
  }

  private resetCounters(): void {
    this.results = [];
    this.errors.clear();
    this.activeRequests = 0;
    this.totalRequests = 0;
    this.successfulRequests = 0;
  }

  private calculateResults(duration: number): LoadTestResult {
    const sortedResults = this.results.sort((a, b) => a - b);
    const p95Index = Math.floor(sortedResults.length * 0.95);
    const p99Index = Math.floor(sortedResults.length * 0.99);

    const averageResponseTime = sortedResults.length > 0 
      ? sortedResults.reduce((sum, time) => sum + time, 0) / sortedResults.length 
      : 0;

    const throughput = this.totalRequests / duration;
    const errorRate = (this.totalRequests - this.successfulRequests) / this.totalRequests;

    return {
      totalRequests: this.totalRequests,
      successfulRequests: this.successfulRequests,
      failedRequests: this.totalRequests - this.successfulRequests,
      averageResponseTime,
      p95ResponseTime: sortedResults[p95Index] || 0,
      p99ResponseTime: sortedResults[p99Index] || 0,
      throughput,
      errorRate,
      errors: Array.from(this.errors.entries()).map(([message, count]) => ({ message, count }))
    };
  }
}
# Performance Testing Documentation

## Overview

This document describes the performance testing framework for the Content Licensing System. The performance tests are designed to validate system performance under various load conditions, measure content protection overhead, and optimize caching strategies.

## Test Categories

### 1. Load Testing (License Server APIs)

Tests the performance of License Server APIs under various load conditions.

**Test Coverage:**
- License validation endpoint (`/api/licenses/validate`)
- Activation code generation (`/api/activation-codes`)
- License listing (`/api/licenses`)
- Analytics queries (`/api/analytics/usage`)

**Performance Thresholds:**
- P95 Response Time: ≤ 500ms
- P99 Response Time: ≤ 1000ms
- Error Rate: ≤ 1%
- Minimum Throughput: ≥ 100 req/s

**Load Levels:**
- Low: 10 concurrent users
- Medium: 50 concurrent users
- High: 100 concurrent users

### 2. Content Protection Performance

Measures the performance impact of content encryption and decryption operations.

**Test Coverage:**
- Small files (1KB)
- Medium files (1MB)
- Large files (10MB)

**Performance Metrics:**
- Encryption/Decryption time
- Throughput (MB/s)
- Memory overhead
- CPU usage

**Thresholds:**
- Encryption overhead: ≤ 10% of processing time
- Decryption overhead: ≤ 10% of processing time
- Memory overhead: ≤ 20% of file size

### 3. Caching Optimization

Tests and optimizes caching strategies for different system components.

**Cache Types:**
- License validation cache
- Activation codes cache
- User sessions cache

**Test Scenarios:**
- Cold cache (empty cache)
- Warm cache (pre-populated)
- Cache miss handling
- Cache invalidation

**Optimization Goals:**
- Improve hit rates
- Reduce cache miss penalties
- Optimize memory usage
- Implement effective eviction policies

## Running Performance Tests

### Prerequisites

1. Ensure the License Server is running on `http://localhost:3000`
2. Install dependencies: `npm install`
3. Ensure sufficient system resources for load testing

### Running Individual Test Suites

```bash
# Run all performance tests
npm run test:performance

# Run load tests only
npm run test:performance:load

# Run content protection tests only
npm run test:performance:protection

# Run caching optimization tests only
npm run test:performance:caching

# Run full performance suite with detailed output
npm run performance:full

# Generate performance report
npm run performance:report
```

### Test Configuration

Performance test configuration is managed in `src/performance/performance-config.json`:

```json
{
  "loadTest": {
    "baseUrl": "http://localhost:3000",
    "concurrency": {
      "low": 10,
      "medium": 50,
      "high": 100
    },
    "duration": {
      "short": 30000,
      "medium": 60000,
      "long": 120000
    },
    "thresholds": {
      "responseTime": {
        "p95": 500,
        "p99": 1000
      },
      "errorRate": 0.01,
      "throughput": {
        "min": 100
      }
    }
  }
}
```

## Performance Test Results

### Interpreting Results

**Load Test Results:**
- `totalRequests`: Total number of requests sent
- `successfulRequests`: Number of successful responses
- `averageResponseTime`: Mean response time in milliseconds
- `p95ResponseTime`: 95th percentile response time
- `p99ResponseTime`: 99th percentile response time
- `throughput`: Requests per second
- `errorRate`: Percentage of failed requests

**Content Protection Results:**
- `encryptionTime`: Time taken to encrypt content (ms)
- `decryptionTime`: Time taken to decrypt content (ms)
- `encryptionThroughput`: Encryption speed (MB/s)
- `decryptionThroughput`: Decryption speed (MB/s)
- `memoryOverhead`: Additional memory used during operation

**Caching Results:**
- `hitRate`: Percentage of cache hits
- `averageHitTime`: Average time for cache hits (ms)
- `averageMissTime`: Average time for cache misses (ms)
- `improvement`: Performance improvement percentage after optimization

### Performance Benchmarks

**Acceptable Performance Levels:**

| Metric | Target | Acceptable | Poor |
|--------|--------|------------|------|
| API Response Time (P95) | < 200ms | < 500ms | > 500ms |
| API Response Time (P99) | < 500ms | < 1000ms | > 1000ms |
| API Error Rate | < 0.1% | < 1% | > 1% |
| API Throughput | > 200 req/s | > 100 req/s | < 100 req/s |
| Encryption Throughput | > 50 MB/s | > 10 MB/s | < 10 MB/s |
| Cache Hit Rate | > 90% | > 70% | < 70% |
| Cache Hit Time | < 5ms | < 10ms | > 10ms |

## Optimization Recommendations

### Based on Test Results

The performance testing framework automatically generates optimization recommendations based on test results:

**Load Testing Recommendations:**
- Scale server resources if throughput is below threshold
- Optimize database queries if response times are high
- Implement rate limiting if error rates are high
- Add load balancing for high concurrency scenarios

**Content Protection Recommendations:**
- Use hardware acceleration for encryption if available
- Implement streaming encryption for large files
- Optimize memory usage with buffer management
- Consider async encryption for better throughput

**Caching Recommendations:**
- Increase cache size if hit rates are low
- Implement cache warming strategies
- Optimize eviction policies (LRU, LFU)
- Use distributed caching for scalability

### Performance Monitoring Integration

Performance test results can be integrated with monitoring systems:

```bash
# Generate JSON report for monitoring
npm run performance:report

# Results are saved to performance-test-results.json
```

The JSON report includes:
- Test execution timestamps
- Performance metrics
- Pass/fail status
- Optimization recommendations
- Trend data for regression detection

## Continuous Performance Testing

### CI/CD Integration

Add performance tests to your CI/CD pipeline:

```yaml
# Example GitHub Actions workflow
- name: Run Performance Tests
  run: |
    npm run performance:full
    npm run performance:report
  timeout-minutes: 10

- name: Upload Performance Results
  uses: actions/upload-artifact@v2
  with:
    name: performance-results
    path: performance-test-results.json
```

### Performance Regression Detection

The framework includes regression detection:
- Compares current results with baseline metrics
- Alerts on performance degradation > 20%
- Tracks performance trends over time
- Provides actionable recommendations

## Troubleshooting

### Common Issues

**High Response Times:**
- Check server resource utilization
- Review database query performance
- Verify network connectivity
- Check for memory leaks

**Low Throughput:**
- Increase server capacity
- Optimize application code
- Review database connection pooling
- Check for bottlenecks in dependencies

**Cache Performance Issues:**
- Review cache configuration
- Check cache size limits
- Verify eviction policies
- Monitor cache memory usage

**Content Protection Overhead:**
- Use appropriate encryption algorithms
- Implement hardware acceleration
- Optimize buffer sizes
- Consider async processing

### Debug Mode

Enable debug logging for detailed performance analysis:

```bash
DEBUG=performance npm run performance:full
```

This provides detailed timing information and resource usage metrics for troubleshooting performance issues.
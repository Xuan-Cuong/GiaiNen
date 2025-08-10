#!/usr/bin/env node

/**
 * Performance Test Runner Script
 * Runs comprehensive performance tests and generates reports
 */

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const COLORS = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${COLORS[color]}${message}${COLORS.reset}`);
}

function runCommand(command, args = [], options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: 'inherit',
      shell: true,
      ...options
    });

    child.on('close', (code) => {
      if (code === 0) {
        resolve(code);
      } else {
        reject(new Error(`Command failed with exit code ${code}`));
      }
    });

    child.on('error', reject);
  });
}

async function checkPrerequisites() {
  log('🔍 Checking prerequisites...', 'blue');
  
  // Check if server is running
  try {
    const http = require('http');
    await new Promise((resolve, reject) => {
      const req = http.get('http://localhost:3000/health', (res) => {
        if (res.statusCode === 200) {
          resolve();
        } else {
          reject(new Error(`Server returned status ${res.statusCode}`));
        }
      });
      req.on('error', reject);
      req.setTimeout(5000, () => reject(new Error('Server health check timeout')));
    });
    log('✅ License Server is running', 'green');
  } catch (error) {
    log('❌ License Server is not running or not healthy', 'red');
    log('   Please start the server with: npm start', 'yellow');
    process.exit(1);
  }

  // Check Node.js version
  const nodeVersion = process.version;
  const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0]);
  if (majorVersion < 14) {
    log(`❌ Node.js version ${nodeVersion} is not supported. Please use Node.js 14 or higher.`, 'red');
    process.exit(1);
  }
  log(`✅ Node.js version ${nodeVersion} is supported`, 'green');

  // Check available memory
  const totalMemory = require('os').totalmem();
  const freeMemory = require('os').freemem();
  const memoryGB = totalMemory / (1024 * 1024 * 1024);
  
  if (memoryGB < 2) {
    log('⚠️  Warning: Less than 2GB total memory available. Performance tests may be affected.', 'yellow');
  } else {
    log(`✅ System memory: ${memoryGB.toFixed(1)}GB total, ${(freeMemory / (1024 * 1024 * 1024)).toFixed(1)}GB free`, 'green');
  }
}

async function runPerformanceTests() {
  log('\n🚀 Starting Performance Test Suite...', 'bright');
  
  const testSuites = [
    {
      name: 'Load Testing',
      command: 'npm',
      args: ['run', 'test:performance:load'],
      description: 'Testing License Server API performance under load'
    },
    {
      name: 'Content Protection Performance',
      command: 'npm',
      args: ['run', 'test:performance:protection'],
      description: 'Testing content encryption/decryption performance'
    },
    {
      name: 'Caching Optimization',
      command: 'npm',
      args: ['run', 'test:performance:caching'],
      description: 'Testing and optimizing cache performance'
    },
    {
      name: 'Integration Tests',
      command: 'npm',
      args: ['run', 'test:performance'],
      description: 'Running comprehensive performance integration tests'
    }
  ];

  const results = [];

  for (const suite of testSuites) {
    log(`\n📊 Running ${suite.name}...`, 'cyan');
    log(`   ${suite.description}`, 'blue');
    
    const startTime = Date.now();
    
    try {
      await runCommand(suite.command, suite.args);
      const duration = Date.now() - startTime;
      log(`✅ ${suite.name} completed in ${(duration / 1000).toFixed(2)}s`, 'green');
      results.push({ name: suite.name, status: 'passed', duration });
    } catch (error) {
      const duration = Date.now() - startTime;
      log(`❌ ${suite.name} failed after ${(duration / 1000).toFixed(2)}s`, 'red');
      log(`   Error: ${error.message}`, 'red');
      results.push({ name: suite.name, status: 'failed', duration, error: error.message });
    }
  }

  return results;
}

async function generateReport(results) {
  log('\n📋 Generating Performance Test Report...', 'blue');
  
  const report = {
    timestamp: new Date().toISOString(),
    environment: {
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
      totalMemory: require('os').totalmem(),
      freeMemory: require('os').freemem()
    },
    results,
    summary: {
      totalSuites: results.length,
      passedSuites: results.filter(r => r.status === 'passed').length,
      failedSuites: results.filter(r => r.status === 'failed').length,
      totalDuration: results.reduce((sum, r) => sum + r.duration, 0)
    }
  };

  // Write detailed report
  const reportPath = path.join(__dirname, 'performance-test-report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  log(`📄 Detailed report saved to: ${reportPath}`, 'green');

  // Print summary
  log('\n📊 Performance Test Summary:', 'bright');
  log(`   Total Test Suites: ${report.summary.totalSuites}`, 'blue');
  log(`   Passed: ${report.summary.passedSuites}`, 'green');
  log(`   Failed: ${report.summary.failedSuites}`, report.summary.failedSuites > 0 ? 'red' : 'green');
  log(`   Total Duration: ${(report.summary.totalDuration / 1000).toFixed(2)}s`, 'blue');

  if (report.summary.failedSuites > 0) {
    log('\n❌ Failed Test Suites:', 'red');
    results.filter(r => r.status === 'failed').forEach(result => {
      log(`   - ${result.name}: ${result.error}`, 'red');
    });
  }

  // Generate recommendations
  const recommendations = generateRecommendations(results);
  if (recommendations.length > 0) {
    log('\n💡 Recommendations:', 'yellow');
    recommendations.forEach((rec, index) => {
      log(`   ${index + 1}. ${rec}`, 'yellow');
    });
  }

  return report;
}

function generateRecommendations(results) {
  const recommendations = [];
  
  const failedTests = results.filter(r => r.status === 'failed');
  
  if (failedTests.some(t => t.name.includes('Load Testing'))) {
    recommendations.push('Consider scaling server resources or optimizing API endpoints');
  }
  
  if (failedTests.some(t => t.name.includes('Content Protection'))) {
    recommendations.push('Review content encryption algorithms and consider hardware acceleration');
  }
  
  if (failedTests.some(t => t.name.includes('Caching'))) {
    recommendations.push('Optimize caching strategies and consider distributed caching solutions');
  }
  
  const longRunningTests = results.filter(r => r.duration > 120000); // 2 minutes
  if (longRunningTests.length > 0) {
    recommendations.push('Some tests are taking longer than expected - review test configuration and system resources');
  }
  
  if (results.every(r => r.status === 'passed')) {
    recommendations.push('All performance tests passed! Consider running stress tests with higher loads');
  }
  
  return recommendations;
}

async function main() {
  try {
    log('🎯 Content Licensing System - Performance Test Suite', 'bright');
    log('=' .repeat(60), 'blue');
    
    await checkPrerequisites();
    const results = await runPerformanceTests();
    const report = await generateReport(results);
    
    log('\n🎉 Performance testing completed!', 'bright');
    
    // Exit with appropriate code
    const hasFailures = results.some(r => r.status === 'failed');
    process.exit(hasFailures ? 1 : 0);
    
  } catch (error) {
    log(`\n💥 Performance testing failed: ${error.message}`, 'red');
    process.exit(1);
  }
}

// Handle process signals
process.on('SIGINT', () => {
  log('\n🛑 Performance testing interrupted by user', 'yellow');
  process.exit(130);
});

process.on('SIGTERM', () => {
  log('\n🛑 Performance testing terminated', 'yellow');
  process.exit(143);
});

// Run the main function
if (require.main === module) {
  main();
}
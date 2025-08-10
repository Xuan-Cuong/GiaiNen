import { execSync } from 'child_process';
import * as path from 'path';
import * as fs from 'fs/promises';

/**
 * Security Test Runner
 * Orchestrates various security tests and generates comprehensive reports
 */

export interface SecurityTestResult {
  testSuite: string;
  passed: boolean;
  details: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  recommendations?: string[];
}

export interface SecurityReport {
  timestamp: Date;
  overallStatus: 'pass' | 'fail' | 'warning';
  results: SecurityTestResult[];
  summary: {
    totalTests: number;
    passed: number;
    failed: number;
    warnings: number;
  };
}

export class SecurityTestRunner {
  private results: SecurityTestResult[] = [];

  async runAllSecurityTests(): Promise<SecurityReport> {
    console.log('🔒 Starting comprehensive security test suite...\n');

    // Run encryption strength tests
    await this.runEncryptionTests();

    // Run attack vector resistance tests
    await this.runAttackVectorTests();

    // Run automated security scanning
    await this.runAutomatedScanning();

    // Run additional security checks
    await this.runAdditionalSecurityChecks();

    return this.generateReport();
  }

  private async runEncryptionTests(): Promise<void> {
    console.log('🔐 Running encryption strength tests...');
    
    try {
      execSync('npm test -- --testPathPattern=encryption-strength.test.ts --verbose', {
        cwd: path.join(__dirname, '../../'),
        stdio: 'pipe'
      });
      
      this.results.push({
        testSuite: 'Encryption Strength',
        passed: true,
        details: 'All encryption strength tests passed',
        severity: 'high'
      });
    } catch (error) {
      this.results.push({
        testSuite: 'Encryption Strength',
        passed: false,
        details: `Encryption tests failed: ${error}`,
        severity: 'critical',
        recommendations: [
          'Review encryption implementation',
          'Ensure proper key derivation',
          'Verify AES-256-GCM usage'
        ]
      });
    }
  }

  private async runAttackVectorTests(): Promise<void> {
    console.log('🛡️ Running attack vector resistance tests...');
    
    try {
      execSync('npm test -- --testPathPattern=attack-vector-resistance.test.ts --verbose', {
        cwd: path.join(__dirname, '../../'),
        stdio: 'pipe'
      });
      
      this.results.push({
        testSuite: 'Attack Vector Resistance',
        passed: true,
        details: 'All attack vector resistance tests passed',
        severity: 'high'
      });
    } catch (error) {
      this.results.push({
        testSuite: 'Attack Vector Resistance',
        passed: false,
        details: `Attack vector tests failed: ${error}`,
        severity: 'critical',
        recommendations: [
          'Implement input validation',
          'Add rate limiting',
          'Review authentication mechanisms',
          'Implement proper error handling'
        ]
      });
    }
  }

  private async runAutomatedScanning(): Promise<void> {
    console.log('🔍 Running automated security scanning...');
    
    try {
      execSync('npm test -- --testPathPattern=automated-security-scan.test.ts --verbose', {
        cwd: path.join(__dirname, '../../'),
        stdio: 'pipe'
      });
      
      this.results.push({
        testSuite: 'Automated Security Scanning',
        passed: true,
        details: 'All automated security scans passed',
        severity: 'medium'
      });
    } catch (error) {
      this.results.push({
        testSuite: 'Automated Security Scanning',
        passed: false,
        details: `Automated scanning failed: ${error}`,
        severity: 'high',
        recommendations: [
          'Update vulnerable dependencies',
          'Remove hardcoded secrets',
          'Implement secure coding practices',
          'Review file permissions'
        ]
      });
    }
  }

  private async runAdditionalSecurityChecks(): Promise<void> {
    console.log('🔧 Running additional security checks...');

    // Check for security configuration
    await this.checkSecurityConfiguration();
    
    // Check for secure headers
    await this.checkSecurityHeaders();
    
    // Check for dependency vulnerabilities
    await this.checkDependencyVulnerabilities();
  }

  private async checkSecurityConfiguration(): Promise<void> {
    try {
      const configPaths = [
        'server/src/config',
        'client/src/config',
        '.env.example'
      ];

      let hasSecureConfig = true;
      const issues: string[] = [];

      for (const configPath of configPaths) {
        try {
          const fullPath = path.join(__dirname, '../../../', configPath);
          const stats = await fs.stat(fullPath);
          
          if (stats.isFile()) {
            const content = await fs.readFile(fullPath, 'utf8');
            
            // Check for insecure configurations
            if (content.includes('ssl: false') || content.includes('secure: false')) {
              hasSecureConfig = false;
              issues.push(`Insecure SSL configuration in ${configPath}`);
            }
          }
        } catch (error) {
          // File doesn't exist, which is fine
        }
      }

      this.results.push({
        testSuite: 'Security Configuration',
        passed: hasSecureConfig,
        details: hasSecureConfig ? 'Security configuration is proper' : `Issues found: ${issues.join(', ')}`,
        severity: 'medium',
        recommendations: hasSecureConfig ? undefined : [
          'Enable SSL/TLS in production',
          'Use secure cookie settings',
          'Configure proper CORS policies'
        ]
      });
    } catch (error) {
      this.results.push({
        testSuite: 'Security Configuration',
        passed: false,
        details: `Configuration check failed: ${error}`,
        severity: 'medium'
      });
    }
  }

  private async checkSecurityHeaders(): Promise<void> {
    // This would typically test against a running server
    // For now, we'll check if security middleware is configured
    try {
      const serverFiles = await this.findFiles('server/src', ['.ts']);
      let hasSecurityHeaders = false;

      for (const file of serverFiles) {
        const content = await fs.readFile(file, 'utf8');
        if (content.includes('helmet') || 
            content.includes('x-frame-options') || 
            content.includes('x-content-type-options')) {
          hasSecurityHeaders = true;
          break;
        }
      }

      this.results.push({
        testSuite: 'Security Headers',
        passed: hasSecurityHeaders,
        details: hasSecurityHeaders ? 'Security headers are configured' : 'No security headers found',
        severity: 'medium',
        recommendations: hasSecurityHeaders ? undefined : [
          'Install and configure helmet.js',
          'Add X-Frame-Options header',
          'Add X-Content-Type-Options header',
          'Add X-XSS-Protection header'
        ]
      });
    } catch (error) {
      this.results.push({
        testSuite: 'Security Headers',
        passed: false,
        details: `Security headers check failed: ${error}`,
        severity: 'medium'
      });
    }
  }

  private async checkDependencyVulnerabilities(): Promise<void> {
    try {
      const auditOutput = execSync('npm audit --json', {
        cwd: path.join(__dirname, '../../../'),
        encoding: 'utf8'
      });

      const audit = JSON.parse(auditOutput);
      const highVulns = audit.metadata?.vulnerabilities?.high || 0;
      const criticalVulns = audit.metadata?.vulnerabilities?.critical || 0;
      
      const hasCriticalVulns = highVulns > 0 || criticalVulns > 0;

      this.results.push({
        testSuite: 'Dependency Vulnerabilities',
        passed: !hasCriticalVulns,
        details: hasCriticalVulns 
          ? `Found ${criticalVulns} critical and ${highVulns} high severity vulnerabilities`
          : 'No critical or high severity vulnerabilities found',
        severity: hasCriticalVulns ? 'critical' : 'low',
        recommendations: hasCriticalVulns ? [
          'Run npm audit fix to resolve vulnerabilities',
          'Update vulnerable packages manually if needed',
          'Consider alternative packages for unfixable vulnerabilities'
        ] : undefined
      });
    } catch (error) {
      // npm audit returns non-zero exit code when vulnerabilities are found
      const errorOutput = (error as any).stdout || '';
      
      if (errorOutput.includes('vulnerabilities')) {
        try {
          const audit = JSON.parse(errorOutput);
          const highVulns = audit.metadata?.vulnerabilities?.high || 0;
          const criticalVulns = audit.metadata?.vulnerabilities?.critical || 0;
          
          this.results.push({
            testSuite: 'Dependency Vulnerabilities',
            passed: false,
            details: `Found ${criticalVulns} critical and ${highVulns} high severity vulnerabilities`,
            severity: 'critical',
            recommendations: [
              'Run npm audit fix to resolve vulnerabilities',
              'Update vulnerable packages manually if needed'
            ]
          });
        } catch (parseError) {
          this.results.push({
            testSuite: 'Dependency Vulnerabilities',
            passed: false,
            details: `Dependency check failed: ${error}`,
            severity: 'medium'
          });
        }
      }
    }
  }

  private async findFiles(dir: string, extensions: string[]): Promise<string[]> {
    const files: string[] = [];
    
    try {
      const fullPath = path.join(__dirname, '../../../', dir);
      const entries = await fs.readdir(fullPath, { withFileTypes: true });
      
      for (const entry of entries) {
        const entryPath = path.join(fullPath, entry.name);
        
        if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules') {
          const subFiles = await this.findFiles(path.join(dir, entry.name), extensions);
          files.push(...subFiles);
        } else if (entry.isFile() && extensions.some(ext => entry.name.endsWith(ext))) {
          files.push(entryPath);
        }
      }
    } catch (error) {
      // Directory doesn't exist or permission error
    }
    
    return files;
  }

  private generateReport(): SecurityReport {
    const passed = this.results.filter(r => r.passed).length;
    const failed = this.results.filter(r => !r.passed).length;
    const criticalFailures = this.results.filter(r => !r.passed && r.severity === 'critical').length;
    
    const overallStatus = criticalFailures > 0 ? 'fail' : failed > 0 ? 'warning' : 'pass';

    const report: SecurityReport = {
      timestamp: new Date(),
      overallStatus,
      results: this.results,
      summary: {
        totalTests: this.results.length,
        passed,
        failed,
        warnings: failed - criticalFailures
      }
    };

    this.printReport(report);
    return report;
  }

  private printReport(report: SecurityReport): void {
    console.log('\n' + '='.repeat(60));
    console.log('🔒 SECURITY TEST REPORT');
    console.log('='.repeat(60));
    console.log(`Timestamp: ${report.timestamp.toISOString()}`);
    console.log(`Overall Status: ${this.getStatusEmoji(report.overallStatus)} ${report.overallStatus.toUpperCase()}`);
    console.log(`Total Tests: ${report.summary.totalTests}`);
    console.log(`Passed: ✅ ${report.summary.passed}`);
    console.log(`Failed: ❌ ${report.summary.failed}`);
    console.log(`Warnings: ⚠️ ${report.summary.warnings}`);
    console.log('\n' + '-'.repeat(60));
    console.log('DETAILED RESULTS:');
    console.log('-'.repeat(60));

    for (const result of report.results) {
      const statusIcon = result.passed ? '✅' : '❌';
      const severityIcon = this.getSeverityEmoji(result.severity);
      
      console.log(`\n${statusIcon} ${result.testSuite} ${severityIcon}`);
      console.log(`   Details: ${result.details}`);
      
      if (result.recommendations && result.recommendations.length > 0) {
        console.log('   Recommendations:');
        result.recommendations.forEach(rec => console.log(`   • ${rec}`));
      }
    }

    console.log('\n' + '='.repeat(60));
    
    if (report.overallStatus === 'fail') {
      console.log('❌ SECURITY TESTS FAILED - CRITICAL ISSUES FOUND');
      console.log('Please address critical security issues before deployment.');
    } else if (report.overallStatus === 'warning') {
      console.log('⚠️ SECURITY TESTS PASSED WITH WARNINGS');
      console.log('Consider addressing the warnings for improved security.');
    } else {
      console.log('✅ ALL SECURITY TESTS PASSED');
      console.log('System meets security requirements.');
    }
    
    console.log('='.repeat(60) + '\n');
  }

  private getStatusEmoji(status: string): string {
    switch (status) {
      case 'pass': return '✅';
      case 'warning': return '⚠️';
      case 'fail': return '❌';
      default: return '❓';
    }
  }

  private getSeverityEmoji(severity: string): string {
    switch (severity) {
      case 'low': return '🟢';
      case 'medium': return '🟡';
      case 'high': return '🟠';
      case 'critical': return '🔴';
      default: return '⚪';
    }
  }
}

// CLI runner
if (require.main === module) {
  const runner = new SecurityTestRunner();
  runner.runAllSecurityTests()
    .then(report => {
      process.exit(report.overallStatus === 'fail' ? 1 : 0);
    })
    .catch(error => {
      console.error('Security test runner failed:', error);
      process.exit(1);
    });
}
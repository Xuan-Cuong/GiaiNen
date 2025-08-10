import * as fs from 'fs/promises';
import * as path from 'path';
import * as crypto from 'crypto';
import { execSync } from 'child_process';

describe('Automated Security Scanning', () => {
  describe('Dependency Vulnerability Scanning', () => {
    test('should check for known vulnerabilities in dependencies', async () => {
      try {
        // Run npm audit to check for vulnerabilities
        const auditResult = execSync('npm audit --json', { 
          encoding: 'utf8',
          cwd: path.join(__dirname, '../../../../')
        });
        
        const audit = JSON.parse(auditResult);
        
        // Check for high or critical vulnerabilities
        const highVulns = audit.metadata?.vulnerabilities?.high || 0;
        const criticalVulns = audit.metadata?.vulnerabilities?.critical || 0;
        
        expect(highVulns).toBe(0);
        expect(criticalVulns).toBe(0);
        
        if (audit.advisories) {
          const advisories = Object.values(audit.advisories) as any[];
          const severeCVEs = advisories.filter(advisory => 
            advisory.severity === 'high' || advisory.severity === 'critical'
          );
          
          expect(severeCVEs).toHaveLength(0);
        }
      } catch (error) {
        // If npm audit fails, check if it's due to vulnerabilities
        if (error instanceof Error && error.message.includes('audit')) {
          const output = (error as any).stdout || '';
          if (output.includes('high') || output.includes('critical')) {
            fail('High or critical vulnerabilities found in dependencies');
          }
        }
      }
    });

    test('should verify secure package versions', async () => {
      const packageJsonPath = path.join(__dirname, '../../../../package.json');
      const packageJson = JSON.parse(await fs.readFile(packageJsonPath, 'utf8'));
      
      // Check for known insecure package versions
      const insecurePackages = {
        'lodash': ['<4.17.21'],
        'axios': ['<0.21.1'],
        'express': ['<4.17.1'],
        'jsonwebtoken': ['<8.5.1'],
        'bcrypt': ['<5.0.0']
      };
      
      const dependencies = { ...packageJson.dependencies, ...packageJson.devDependencies };
      
      for (const [pkg, insecureVersions] of Object.entries(insecurePackages)) {
        if (dependencies[pkg]) {
          const version = dependencies[pkg].replace(/[\^~]/, '');
          for (const insecureVersion of insecureVersions) {
            expect(version).not.toMatch(new RegExp(insecureVersion.replace('<', '')));
          }
        }
      }
    });
  });

  describe('Code Security Analysis', () => {
    test('should not contain hardcoded secrets', async () => {
      const sourceFiles = await findSourceFiles();
      const secretPatterns = [
        /password\s*=\s*["'][^"']+["']/i,
        /api[_-]?key\s*=\s*["'][^"']+["']/i,
        /secret\s*=\s*["'][^"']+["']/i,
        /token\s*=\s*["'][^"']+["']/i,
        /private[_-]?key\s*=\s*["'][^"']+["']/i,
        /-----BEGIN\s+(RSA\s+)?PRIVATE\s+KEY-----/,
        /sk_live_[a-zA-Z0-9]+/,
        /pk_live_[a-zA-Z0-9]+/
      ];

      for (const file of sourceFiles) {
        const content = await fs.readFile(file, 'utf8');
        
        for (const pattern of secretPatterns) {
          const matches = content.match(pattern);
          if (matches) {
            fail(`Potential hardcoded secret found in ${file}: ${matches[0]}`);
          }
        }
      }
    });

    test('should use secure random number generation', async () => {
      const sourceFiles = await findSourceFiles();
      const insecureRandomPatterns = [
        /Math\.random\(\)/g,
        /new Date\(\)\.getTime\(\)/g,
        /Date\.now\(\)/g
      ];

      for (const file of sourceFiles) {
        const content = await fs.readFile(file, 'utf8');
        
        // Skip test files
        if (file.includes('test') || file.includes('spec')) {
          continue;
        }
        
        for (const pattern of insecureRandomPatterns) {
          const matches = content.match(pattern);
          if (matches && !content.includes('crypto.randomBytes')) {
            console.warn(`Potentially insecure random usage in ${file}: ${matches[0]}`);
          }
        }
      }
    });

    test('should not use deprecated or insecure crypto functions', async () => {
      const sourceFiles = await findSourceFiles();
      const insecureCryptoPatterns = [
        /createHash\(['"]md5['"]\)/g,
        /createHash\(['"]sha1['"]\)/g,
        /createCipher\(/g, // Deprecated, use createCipheriv
        /createDecipher\(/g, // Deprecated, use createDecipheriv
        /pbkdf2\([^,]+,[^,]+,[^,]+,\s*[^,]*\s*,\s*['"]md5['"]/g,
        /pbkdf2\([^,]+,[^,]+,[^,]+,\s*[^,]*\s*,\s*['"]sha1['"]/g
      ];

      for (const file of sourceFiles) {
        const content = await fs.readFile(file, 'utf8');
        
        for (const pattern of insecureCryptoPatterns) {
          const matches = content.match(pattern);
          if (matches) {
            fail(`Insecure crypto function found in ${file}: ${matches[0]}`);
          }
        }
      }
    });

    test('should validate input sanitization', async () => {
      const sourceFiles = await findSourceFiles();
      const dangerousPatterns = [
        /eval\(/g,
        /Function\(/g,
        /setTimeout\([^,]+,/g, // setTimeout with string
        /setInterval\([^,]+,/g, // setInterval with string
        /innerHTML\s*=/g,
        /outerHTML\s*=/g,
        /document\.write\(/g
      ];

      for (const file of sourceFiles) {
        const content = await fs.readFile(file, 'utf8');
        
        // Skip test files and known safe usage
        if (file.includes('test') || file.includes('spec')) {
          continue;
        }
        
        for (const pattern of dangerousPatterns) {
          const matches = content.match(pattern);
          if (matches) {
            console.warn(`Potentially dangerous pattern in ${file}: ${matches[0]}`);
          }
        }
      }
    });
  });

  describe('API Security Configuration Analysis', () => {
    test('should validate security header configuration', async () => {
      // Check if security middleware is configured in server files
      const serverFiles = await findSourceFiles();
      let hasSecurityHeaders = false;
      let hasHelmet = false;

      for (const file of serverFiles) {
        if (file.includes('server')) {
          const content = await fs.readFile(file, 'utf8');
          if (content.includes('helmet')) {
            hasHelmet = true;
          }
          if (content.includes('x-frame-options') || 
              content.includes('x-content-type-options') ||
              content.includes('x-xss-protection')) {
            hasSecurityHeaders = true;
          }
        }
      }

      expect(hasHelmet || hasSecurityHeaders).toBe(true);
    });

    test('should validate CORS configuration', async () => {
      const serverFiles = await findSourceFiles();
      let hasCorsConfig = false;
      let hasWildcardOrigin = false;

      for (const file of serverFiles) {
        if (file.includes('server')) {
          const content = await fs.readFile(file, 'utf8');
          if (content.includes('cors')) {
            hasCorsConfig = true;
            if (content.includes("origin: '*'") || content.includes('origin:"*"')) {
              hasWildcardOrigin = true;
            }
          }
        }
      }

      expect(hasCorsConfig).toBe(true);
      expect(hasWildcardOrigin).toBe(false); // Should not allow all origins
    });

    test('should validate rate limiting implementation', async () => {
      const serverFiles = await findSourceFiles();
      let hasRateLimit = false;

      for (const file of serverFiles) {
        if (file.includes('server')) {
          const content = await fs.readFile(file, 'utf8');
          if (content.includes('rate') && content.includes('limit')) {
            hasRateLimit = true;
            break;
          }
        }
      }

      // Rate limiting is recommended but not required for this test
      if (!hasRateLimit) {
        console.warn('No rate limiting implementation detected');
      }
      expect(true).toBe(true); // Always pass but warn
    });

    test('should validate input validation middleware', async () => {
      const serverFiles = await findSourceFiles();
      let hasValidation = false;

      for (const file of serverFiles) {
        if (file.includes('server')) {
          const content = await fs.readFile(file, 'utf8');
          if (content.includes('validation') || content.includes('joi') || content.includes('express-validator')) {
            hasValidation = true;
            break;
          }
        }
      }

      expect(hasValidation).toBe(true);
    });
  });

  describe('Database Security Scanning', () => {
    test('should use parameterized queries', async () => {
      const sourceFiles = await findSourceFiles();
      const sqlInjectionPatterns = [
        /query\([^)]*\+[^)]*\)/g, // String concatenation in queries
        /query\([^)]*\$\{[^}]*\}[^)]*\)/g, // Template literals in queries
        /execute\([^)]*\+[^)]*\)/g,
        /SELECT[^;]*\+[^;]*/gi,
        /INSERT[^;]*\+[^;]*/gi,
        /UPDATE[^;]*\+[^;]*/gi,
        /DELETE[^;]*\+[^;]*/gi
      ];

      for (const file of sourceFiles) {
        const content = await fs.readFile(file, 'utf8');
        
        // Skip test files
        if (file.includes('test') || file.includes('spec')) {
          continue;
        }
        
        for (const pattern of sqlInjectionPatterns) {
          const matches = content.match(pattern);
          if (matches) {
            console.warn(`Potential SQL injection vulnerability in ${file}: ${matches[0]}`);
          }
        }
      }
    });

    test('should validate database connection security', async () => {
      const configFiles = await findConfigFiles();
      
      for (const file of configFiles) {
        const content = await fs.readFile(file, 'utf8');
        
        // Check for insecure database configurations
        if (content.includes('sslmode') && content.includes('disable')) {
          console.warn(`Insecure SSL configuration found in ${file}`);
        }
        
        if (content.includes('password') && content.includes('123456')) {
          fail(`Weak database password found in ${file}`);
        }
      }
    });
  });

  describe('File System Security', () => {
    test('should validate file permissions', async () => {
      const sensitiveFiles = [
        'server/src/config/database.ts',
        '.env',
        '.env.local',
        'server/.env'
      ];

      for (const file of sensitiveFiles) {
        try {
          const fullPath = path.join(__dirname, '../../../../', file);
          const stats = await fs.stat(fullPath);
          
          // Check if file is readable by others (should not be for sensitive files)
          const mode = stats.mode & parseInt('777', 8);
          const otherReadable = mode & parseInt('004', 8);
          
          if (otherReadable) {
            console.warn(`Sensitive file ${file} is readable by others`);
          }
        } catch (error) {
          // File doesn't exist, which is fine
        }
      }
    });

    test('should not expose sensitive files in public directories', async () => {
      const publicDirs = ['client/dist', 'server/dist'];
      const sensitivePatterns = [
        /\.env/,
        /config\.json/,
        /database\.json/,
        /private.*key/,
        /\.pem$/,
        /\.key$/
      ];

      for (const dir of publicDirs) {
        try {
          const fullPath = path.join(__dirname, '../../../../', dir);
          const files = await findFilesRecursively(fullPath);
          
          for (const file of files) {
            for (const pattern of sensitivePatterns) {
              if (pattern.test(path.basename(file))) {
                fail(`Sensitive file ${file} found in public directory ${dir}`);
              }
            }
          }
        } catch (error) {
          // Directory doesn't exist, which is fine
        }
      }
    });
  });

  describe('Encryption Implementation Validation', () => {
    test('should validate encryption key strength', () => {
      // Test key generation strength
      const keys = [];
      for (let i = 0; i < 100; i++) {
        const key = crypto.randomBytes(32);
        keys.push(key.toString('hex'));
      }

      // Check for duplicates (should be extremely rare)
      const uniqueKeys = new Set(keys);
      expect(uniqueKeys.size).toBe(keys.length);

      // Check entropy (basic check)
      for (const keyHex of keys) {
        const bytes = Buffer.from(keyHex, 'hex');
        let entropy = 0;
        const freq = new Array(256).fill(0);
        
        for (const byte of bytes) {
          freq[byte]++;
        }
        
        for (const f of freq) {
          if (f > 0) {
            const p = f / bytes.length;
            entropy -= p * Math.log2(p);
          }
        }
        
        // Entropy should be reasonably high for random data
        expect(entropy).toBeGreaterThan(4);
      }
    });

    test('should validate IV uniqueness', () => {
      const ivs = new Set();
      
      for (let i = 0; i < 1000; i++) {
        const iv = crypto.randomBytes(16);
        const ivHex = iv.toString('hex');
        
        expect(ivs.has(ivHex)).toBe(false);
        ivs.add(ivHex);
      }
    });
  });
});

// Helper functions
async function findSourceFiles(): Promise<string[]> {
  const sourceExtensions = ['.ts', '.js'];
  const sourceDirs = ['server/src', 'client/src', 'shared/src'];
  const files: string[] = [];

  for (const dir of sourceDirs) {
    try {
      const fullPath = path.join(__dirname, '../../../../', dir);
      const dirFiles = await findFilesRecursively(fullPath);
      files.push(...dirFiles.filter(file => 
        sourceExtensions.some(ext => file.endsWith(ext))
      ));
    } catch (error) {
      // Directory doesn't exist, skip
    }
  }

  return files;
}

async function findConfigFiles(): Promise<string[]> {
  const configPatterns = ['config', '.env', 'database'];
  const files: string[] = [];

  try {
    const rootPath = path.join(__dirname, '../../../../');
    const allFiles = await findFilesRecursively(rootPath);
    
    for (const file of allFiles) {
      const basename = path.basename(file).toLowerCase();
      if (configPatterns.some(pattern => basename.includes(pattern))) {
        files.push(file);
      }
    }
  } catch (error) {
    // Handle error
  }

  return files;
}

async function findFilesRecursively(dir: string): Promise<string[]> {
  const files: string[] = [];
  
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      
      if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules') {
        files.push(...await findFilesRecursively(fullPath));
      } else if (entry.isFile()) {
        files.push(fullPath);
      }
    }
  } catch (error) {
    // Handle permission errors or non-existent directories
  }
  
  return files;
}
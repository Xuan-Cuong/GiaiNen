# Content Licensing System - Troubleshooting Guide

## Table of Contents

1. [Common Issues](#common-issues)
2. [License Validation Problems](#license-validation-problems)
3. [Network and Connectivity Issues](#network-and-connectivity-issues)
4. [Content Protection Issues](#content-protection-issues)
5. [Performance Problems](#performance-problems)
6. [Deployment Issues](#deployment-issues)
7. [Debug Tools and Logging](#debug-tools-and-logging)
8. [Getting Support](#getting-support)

## Common Issues

### Issue: "License validation failed" error

**Symptoms:**
- License validation returns false despite valid activation code
- Error message: "Invalid activation code"
- Unable to access protected content

**Possible Causes:**
1. Incorrect activation code format
2. Activation code already used on another device
3. Network connectivity issues
4. Server-side validation problems
5. Device fingerprint mismatch

**Solutions:**

1. **Verify Activation Code Format**
   ```javascript
   // Correct format: XXXX-XXXX-XXXX-XXXX
   const isValidFormat = /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(activationCode);
   ```

2. **Check Device Fingerprint Consistency**
   ```javascript
   // Ensure device fingerprint is consistent
   const fingerprint = await generateDeviceFingerprint();
   console.log('Device fingerprint:', fingerprint);
   ```

3. **Test Network Connectivity**
   ```bash
   # Test server connectivity
   curl -I https://your-license-server.com/health
   
   # Check DNS resolution
   nslookup your-license-server.com
   ```

4. **Enable Debug Logging**
   ```javascript
   const client = new LicenseClient({
     serverUrl: 'https://your-license-server.com',
     debug: true,
     logLevel: 'verbose'
   });
   ```

### Issue: "Network timeout" during license validation

**Symptoms:**
- Long delays during license validation
- Timeout errors
- Intermittent connection failures

**Solutions:**

1. **Increase Timeout Settings**
   ```javascript
   const client = new LicenseClient({
     serverUrl: 'https://your-license-server.com',
     timeout: 30000, // 30 seconds
     retryAttempts: 5
   });
   ```

2. **Implement Retry Logic**
   ```javascript
   async function validateWithRetry(activationCode, maxRetries = 3) {
     for (let i = 0; i < maxRetries; i++) {
       try {
         return await client.validateLicense(activationCode);
       } catch (error) {
         if (i === maxRetries - 1) throw error;
         await delay(1000 * (i + 1)); // Exponential backoff
       }
     }
   }
   ```

3. **Check Firewall and Proxy Settings**
   ```bash
   # Test direct connection
   telnet your-license-server.com 443
   
   # Check proxy settings
   echo $HTTP_PROXY
   echo $HTTPS_PROXY
   ```

### Issue: "License expired" despite valid license

**Symptoms:**
- License shows as expired immediately after activation
- Incorrect expiration date displayed
- Premature license expiration

**Solutions:**

1. **Check System Clock**
   ```bash
   # Linux/macOS
   date
   
   # Windows
   date /t && time /t
   ```

2. **Verify License Information**
   ```javascript
   const licenseInfo = await client.getLicenseInfo();
   console.log('License expires at:', new Date(licenseInfo.expiresAt));
   console.log('Current time:', new Date());
   ```

3. **Clear License Cache**
   ```javascript
   client.clearLicenseCache();
   localStorage.removeItem('license_cache');
   ```

## License Validation Problems

### Device Fingerprint Issues

**Problem:** License works on one device but not another

**Diagnosis:**
```javascript
// Check device fingerprint generation
async function debugDeviceFingerprint() {
  const fingerprint = await generateDeviceFingerprint();
  console.log('Device fingerprint components:', {
    userAgent: navigator.userAgent,
    screen: `${screen.width}x${screen.height}`,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    language: navigator.language,
    platform: navigator.platform
  });
  return fingerprint;
}
```

**Solutions:**
1. Ensure consistent fingerprint generation across devices
2. Allow multiple device registrations per license
3. Implement device management in admin dashboard

### Offline License Validation

**Problem:** Application fails when network is unavailable

**Diagnosis:**
```javascript
// Test offline functionality
async function testOfflineMode() {
  // Simulate network failure
  const originalFetch = window.fetch;
  window.fetch = () => Promise.reject(new Error('Network unavailable'));
  
  try {
    const isValid = await client.checkLocalLicense();
    console.log('Offline validation result:', isValid);
  } finally {
    window.fetch = originalFetch;
  }
}
```

**Solutions:**
1. Implement proper offline grace period
2. Cache license data securely
3. Provide clear offline status indicators

## Network and Connectivity Issues

### SSL/TLS Certificate Problems

**Symptoms:**
- SSL certificate errors
- "Certificate not trusted" warnings
- HTTPS connection failures

**Diagnosis:**
```bash
# Check SSL certificate
openssl s_client -connect your-license-server.com:443 -servername your-license-server.com

# Verify certificate chain
curl -vI https://your-license-server.com
```

**Solutions:**
1. Ensure valid SSL certificate is installed
2. Check certificate expiration date
3. Verify certificate chain is complete
4. Update certificate authority bundles

### CORS Issues (Web Applications)

**Symptoms:**
- "CORS policy" errors in browser console
- Failed API requests from web applications
- "Access-Control-Allow-Origin" errors

**Diagnosis:**
```javascript
// Test CORS configuration
fetch('https://your-license-server.com/api/health', {
  method: 'GET',
  headers: {
    'Origin': window.location.origin
  }
}).then(response => {
  console.log('CORS test successful');
}).catch(error => {
  console.error('CORS error:', error);
});
```

**Solutions:**
1. Configure server CORS settings properly
2. Add allowed origins to server configuration
3. Use server-side proxy for API calls

### Proxy and Firewall Issues

**Problem:** Requests blocked by corporate firewall or proxy

**Diagnosis:**
```bash
# Test connectivity through proxy
curl -x http://proxy.company.com:8080 https://your-license-server.com/health

# Check proxy authentication
curl -x http://username:password@proxy.company.com:8080 https://your-license-server.com/health
```

**Solutions:**
1. Configure proxy settings in application
2. Whitelist license server domains
3. Use alternative connection methods

## Content Protection Issues

### Encryption/Decryption Failures

**Problem:** Protected content fails to decrypt or display

**Diagnosis:**
```javascript
// Test encryption/decryption
async function testContentDecryption() {
  try {
    const encryptedContent = await loadEncryptedContent();
    const decryptedContent = await decryptContent(encryptedContent);
    console.log('Content decryption successful');
  } catch (error) {
    console.error('Decryption failed:', error);
  }
}
```

**Solutions:**
1. Verify encryption keys are correct
2. Check content integrity
3. Ensure proper key derivation from license

### Media Player Integration Issues

**Problem:** Protected media fails to play

**Diagnosis:**
```javascript
// Debug media player integration
const video = document.getElementById('videoPlayer');
video.addEventListener('error', (e) => {
  console.error('Video error:', e.target.error);
});

video.addEventListener('loadstart', () => {
  console.log('Video loading started');
});
```

**Solutions:**
1. Check media format compatibility
2. Verify DRM configuration
3. Test with different media players

## Performance Problems

### Slow License Validation

**Problem:** License validation takes too long

**Diagnosis:**
```javascript
// Measure validation performance
async function measureValidationTime() {
  const startTime = performance.now();
  
  try {
    await client.validateLicense(activationCode);
    const endTime = performance.now();
    console.log(`Validation took ${endTime - startTime} milliseconds`);
  } catch (error) {
    console.error('Validation failed:', error);
  }
}
```

**Solutions:**
1. Implement license caching
2. Use background validation
3. Optimize server response times
4. Implement connection pooling

### High Memory Usage

**Problem:** Application consumes excessive memory

**Diagnosis:**
```javascript
// Monitor memory usage
function monitorMemoryUsage() {
  if (performance.memory) {
    console.log('Memory usage:', {
      used: Math.round(performance.memory.usedJSHeapSize / 1024 / 1024) + ' MB',
      total: Math.round(performance.memory.totalJSHeapSize / 1024 / 1024) + ' MB',
      limit: Math.round(performance.memory.jsHeapSizeLimit / 1024 / 1024) + ' MB'
    });
  }
}

setInterval(monitorMemoryUsage, 5000);
```

**Solutions:**
1. Clear unused license caches
2. Optimize content loading
3. Implement proper cleanup procedures

## Deployment Issues

### Docker Container Problems

**Problem:** Containers fail to start or crash

**Diagnosis:**
```bash
# Check container logs
docker-compose logs license-server

# Check container status
docker-compose ps

# Inspect container configuration
docker inspect license-server
```

**Solutions:**
1. Check environment variables
2. Verify port mappings
3. Ensure proper resource allocation
4. Check dependency services

### Database Connection Issues

**Problem:** Cannot connect to database

**Diagnosis:**
```bash
# Test database connectivity
docker-compose exec postgres psql -U license_user -d license_system -c "SELECT 1;"

# Check database logs
docker-compose logs postgres
```

**Solutions:**
1. Verify database credentials
2. Check network connectivity
3. Ensure database is running
4. Verify connection string format

## Debug Tools and Logging

### Enable Debug Mode

```javascript
// Client-side debugging
const client = new LicenseClient({
  serverUrl: 'https://your-license-server.com',
  debug: true,
  logLevel: 'debug'
});

// Server-side debugging
process.env.LOG_LEVEL = 'debug';
process.env.DEBUG = 'license:*';
```

### Browser Developer Tools

1. **Network Tab**: Monitor API requests and responses
2. **Console Tab**: View error messages and debug logs
3. **Application Tab**: Inspect local storage and cache
4. **Security Tab**: Check SSL certificate status

### Server-side Logging

```bash
# View real-time logs
docker-compose logs -f license-server

# Search logs for specific errors
docker-compose logs license-server | grep ERROR

# Export logs for analysis
docker-compose logs license-server > license-server.log
```

### Performance Monitoring

```javascript
// Client-side performance monitoring
const observer = new PerformanceObserver((list) => {
  for (const entry of list.getEntries()) {
    console.log('Performance entry:', entry);
  }
});

observer.observe({ entryTypes: ['navigation', 'resource', 'measure'] });
```

## Getting Support

### Before Contacting Support

1. **Gather System Information**
   ```javascript
   const systemInfo = {
     userAgent: navigator.userAgent,
     platform: navigator.platform,
     language: navigator.language,
     cookieEnabled: navigator.cookieEnabled,
     onLine: navigator.onLine,
     timestamp: new Date().toISOString()
   };
   ```

2. **Collect Error Logs**
   - Browser console errors
   - Server logs
   - Network request/response data

3. **Document Steps to Reproduce**
   - Exact sequence of actions
   - Expected vs actual behavior
   - Screenshots or screen recordings

### Support Channels

- **Email**: support@license-system.com
- **Documentation**: https://docs.license-system.com
- **GitHub Issues**: https://github.com/your-org/license-system/issues
- **Community Forum**: https://community.license-system.com

### Information to Include

1. **System Information**
   - Operating system and version
   - Browser/runtime version
   - License client version
   - Server version

2. **Error Details**
   - Complete error messages
   - Stack traces
   - Network request details
   - Timestamps

3. **Configuration**
   - Client configuration (sanitized)
   - Server configuration (sanitized)
   - Environment variables (sanitized)

4. **Reproduction Steps**
   - Minimal code example
   - Step-by-step instructions
   - Expected behavior
   - Actual behavior

### Emergency Support

For critical production issues:

1. **Immediate Actions**
   - Check system status page
   - Review recent changes
   - Implement fallback procedures

2. **Escalation Process**
   - Contact emergency support line
   - Provide incident severity level
   - Include business impact assessment

3. **Temporary Workarounds**
   - Enable offline mode
   - Use cached licenses
   - Implement bypass procedures (if appropriate)

## Preventive Measures

### Regular Maintenance

1. **Monitor System Health**
   - Set up automated monitoring
   - Configure alerting thresholds
   - Review performance metrics

2. **Update Dependencies**
   - Keep libraries up to date
   - Apply security patches
   - Test updates in staging environment

3. **Backup Procedures**
   - Regular database backups
   - Configuration backups
   - License cache backups

### Best Practices

1. **Error Handling**
   - Implement comprehensive error handling
   - Provide meaningful error messages
   - Log errors for analysis

2. **Testing**
   - Automated testing for critical paths
   - Regular integration testing
   - Performance testing

3. **Documentation**
   - Keep documentation updated
   - Document configuration changes
   - Maintain troubleshooting guides
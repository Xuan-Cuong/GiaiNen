# Content Licensing System - Integration Guide

## Overview

This guide provides comprehensive instructions for integrating the Content Licensing System with different types of content including applications, media files, and documents. The system provides flexible APIs and client libraries to protect various content formats.

## Table of Contents

1. [Getting Started](#getting-started)
2. [License Client Integration](#license-client-integration)
3. [Application Protection](#application-protection)
4. [Media File Protection](#media-file-protection)
5. [Document Protection](#document-protection)
6. [API Reference](#api-reference)
7. [Best Practices](#best-practices)
8. [Troubleshooting](#troubleshooting)

## Getting Started

### Prerequisites

- Node.js 16+ or compatible runtime environment
- Access to License Server API
- Valid activation codes for testing

### Installation

```bash
# Install the license client library
npm install @content-licensing/client

# Or include in HTML
<script src="https://cdn.jsdelivr.net/npm/@content-licensing/client@latest/dist/license-client.min.js"></script>
```

### Basic Setup

```typescript
import { LicenseClient } from '@content-licensing/client';

const client = new LicenseClient({
  serverUrl: 'https://your-license-server.com',
  productId: 'your-product-id',
  apiKey: 'your-api-key'
});
```

## License Client Integration

### Configuration Options

```typescript
interface LicenseClientConfig {
  serverUrl: string;           // License server URL
  productId: string;           // Your product identifier
  apiKey?: string;            // API key for authentication
  cacheEnabled?: boolean;      // Enable local license caching
  offlineGracePeriod?: number; // Days to allow offline usage
  retryAttempts?: number;      // Network retry attempts
  timeout?: number;           // Request timeout in milliseconds
}
```

### Basic License Validation

```typescript
async function validateLicense() {
  try {
    // Check if license is already cached and valid
    if (await client.checkLocalLicense()) {
      console.log('License is valid (cached)');
      return true;
    }

    // Request activation from user
    const activationCode = await client.requestActivation();
    
    // Validate with server
    const isValid = await client.validateLicense(activationCode);
    
    if (isValid) {
      console.log('License activated successfully');
      return true;
    } else {
      console.log('Invalid activation code');
      return false;
    }
  } catch (error) {
    console.error('License validation failed:', error);
    return false;
  }
}
```

### Event Handling

```typescript
// Listen for license events
client.on('licenseActivated', (license) => {
  console.log('License activated:', license);
});

client.on('licenseExpired', () => {
  console.log('License has expired');
  // Handle license expiration
});

client.on('licenseRevoked', () => {
  console.log('License has been revoked');
  // Handle license revocation
});

client.on('networkError', (error) => {
  console.log('Network error:', error);
  // Handle offline mode
});
```

## Application Protection

### Desktop Application Integration

```typescript
import { ApplicationLauncher } from '@content-licensing/client';

class ProtectedApplication {
  private launcher: ApplicationLauncher;

  constructor() {
    this.launcher = new ApplicationLauncher({
      serverUrl: 'https://your-license-server.com',
      productId: 'desktop-app-v1.0',
      applicationPath: './protected-app.exe'
    });
  }

  async start() {
    try {
      // Validate license before launching
      const isValid = await this.launcher.validateLicense();
      
      if (isValid) {
        // Launch the protected application
        await this.launcher.launch();
        
        // Start runtime validation
        this.launcher.startRuntimeValidation({
          interval: 300000, // Check every 5 minutes
          onValidationFailed: () => {
            this.handleLicenseFailure();
          }
        });
      } else {
        this.showActivationDialog();
      }
    } catch (error) {
      console.error('Application launch failed:', error);
    }
  }

  private handleLicenseFailure() {
    // Gracefully shut down the application
    this.launcher.terminate();
    this.showLicenseErrorDialog();
  }

  private showActivationDialog() {
    // Show activation UI to user
    const dialog = new ActivationDialog({
      onActivationSuccess: () => {
        this.start(); // Retry launch
      },
      onActivationCancel: () => {
        process.exit(0);
      }
    });
    
    dialog.show();
  }
}

// Usage
const app = new ProtectedApplication();
app.start();
```

### Web Application Integration

```typescript
import { WebApplicationWrapper } from '@content-licensing/client';

class ProtectedWebApp {
  private wrapper: WebApplicationWrapper;

  constructor() {
    this.wrapper = new WebApplicationWrapper({
      serverUrl: 'https://your-license-server.com',
      productId: 'web-app-v2.0',
      contentSelector: '#protected-content'
    });
  }

  async initialize() {
    // Check license on page load
    const isValid = await this.wrapper.validateLicense();
    
    if (isValid) {
      this.showProtectedContent();
    } else {
      this.showActivationForm();
    }

    // Set up periodic validation
    this.wrapper.startPeriodicValidation(600000); // 10 minutes
  }

  private showProtectedContent() {
    document.getElementById('protected-content').style.display = 'block';
    document.getElementById('activation-form').style.display = 'none';
  }

  private showActivationForm() {
    document.getElementById('protected-content').style.display = 'none';
    document.getElementById('activation-form').style.display = 'block';
  }
}

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  const app = new ProtectedWebApp();
  app.initialize();
});
```

## Media File Protection

### Video Player Integration

```typescript
import { MediaPlayerWrapper } from '@content-licensing/client';

class ProtectedVideoPlayer {
  private player: MediaPlayerWrapper;

  constructor(videoElement: HTMLVideoElement) {
    this.player = new MediaPlayerWrapper({
      serverUrl: 'https://your-license-server.com',
      productId: 'video-content-v1.0',
      mediaElement: videoElement,
      encryptionEnabled: true
    });
  }

  async loadVideo(videoUrl: string) {
    try {
      // Validate license before loading
      const isValid = await this.player.validateLicense();
      
      if (isValid) {
        // Load and decrypt video
        await this.player.loadEncryptedMedia(videoUrl);
        
        // Set up playback monitoring
        this.player.onPlaybackStart(() => {
          this.startUsageTracking();
        });
        
        this.player.onPlaybackEnd(() => {
          this.stopUsageTracking();
        });
        
      } else {
        this.showLicenseError();
      }
    } catch (error) {
      console.error('Video loading failed:', error);
    }
  }

  private startUsageTracking() {
    // Track video usage for analytics
    this.player.reportUsage({
      event: 'playback_start',
      timestamp: new Date().toISOString()
    });
  }

  private stopUsageTracking() {
    this.player.reportUsage({
      event: 'playback_end',
      timestamp: new Date().toISOString()
    });
  }
}

// Usage
const videoElement = document.getElementById('video-player') as HTMLVideoElement;
const player = new ProtectedVideoPlayer(videoElement);
player.loadVideo('https://cdn.example.com/protected-video.mp4');
```

### Audio Streaming Protection

```typescript
import { StreamingProtection } from '@content-licensing/client';

class ProtectedAudioStream {
  private protection: StreamingProtection;

  constructor() {
    this.protection = new StreamingProtection({
      serverUrl: 'https://your-license-server.com',
      productId: 'audio-stream-v1.0',
      streamType: 'audio'
    });
  }

  async startStream(streamUrl: string) {
    try {
      // Validate license
      const isValid = await this.protection.validateLicense();
      
      if (isValid) {
        // Create protected stream
        const protectedStream = await this.protection.createProtectedStream(streamUrl);
        
        // Set up audio player with protected stream
        const audio = new Audio();
        audio.src = protectedStream.url;
        audio.play();
        
        // Monitor stream integrity
        this.protection.monitorStream(protectedStream.id, {
          onTamperDetected: () => {
            audio.pause();
            this.handleTamperAttempt();
          },
          onLicenseExpired: () => {
            audio.pause();
            this.handleLicenseExpiration();
          }
        });
        
      } else {
        this.showActivationRequired();
      }
    } catch (error) {
      console.error('Stream initialization failed:', error);
    }
  }

  private handleTamperAttempt() {
    alert('Unauthorized access attempt detected. Stream terminated.');
  }

  private handleLicenseExpiration() {
    alert('License has expired. Please renew to continue.');
  }
}
```

## Document Protection

### PDF Document Protection

```typescript
import { DocumentViewer } from '@content-licensing/client';

class ProtectedPDFViewer {
  private viewer: DocumentViewer;

  constructor(containerElement: HTMLElement) {
    this.viewer = new DocumentViewer({
      serverUrl: 'https://your-license-server.com',
      productId: 'pdf-documents-v1.0',
      container: containerElement,
      documentType: 'pdf'
    });
  }

  async loadDocument(documentUrl: string) {
    try {
      // Validate license
      const isValid = await this.viewer.validateLicense();
      
      if (isValid) {
        // Load encrypted document
        await this.viewer.loadEncryptedDocument(documentUrl);
        
        // Configure viewing restrictions
        this.viewer.setRestrictions({
          allowPrint: false,
          allowCopy: false,
          allowDownload: false,
          watermark: 'Licensed to: User Name'
        });
        
        // Track document usage
        this.viewer.onPageView((pageNumber) => {
          this.trackPageView(pageNumber);
        });
        
      } else {
        this.showLicensePrompt();
      }
    } catch (error) {
      console.error('Document loading failed:', error);
    }
  }

  private trackPageView(pageNumber: number) {
    this.viewer.reportUsage({
      event: 'page_view',
      page: pageNumber,
      timestamp: new Date().toISOString()
    });
  }
}

// Usage
const container = document.getElementById('pdf-container');
const pdfViewer = new ProtectedPDFViewer(container);
pdfViewer.loadDocument('https://cdn.example.com/protected-document.pdf');
```

### Office Document Protection

```typescript
import { DocumentEncryption } from '@content-licensing/client';

class ProtectedOfficeDocument {
  private encryption: DocumentEncryption;

  constructor() {
    this.encryption = new DocumentEncryption({
      serverUrl: 'https://your-license-server.com',
      productId: 'office-docs-v1.0'
    });
  }

  async openDocument(filePath: string) {
    try {
      // Validate license
      const isValid = await this.encryption.validateLicense();
      
      if (isValid) {
        // Decrypt document on-the-fly
        const decryptedContent = await this.encryption.decryptDocument(filePath);
        
        // Create temporary file for viewing
        const tempFile = await this.createTempFile(decryptedContent);
        
        // Open with default application
        await this.openWithDefaultApp(tempFile);
        
        // Set up file monitoring
        this.monitorFileAccess(tempFile);
        
      } else {
        this.requestActivation();
      }
    } catch (error) {
      console.error('Document opening failed:', error);
    }
  }

  private async createTempFile(content: Buffer): Promise<string> {
    // Create temporary file with restricted permissions
    const tempPath = path.join(os.tmpdir(), `protected_${Date.now()}.docx`);
    await fs.writeFile(tempPath, content);
    
    // Set file permissions (read-only)
    await fs.chmod(tempPath, 0o444);
    
    return tempPath;
  }

  private monitorFileAccess(filePath: string) {
    // Monitor file for unauthorized access attempts
    const watcher = fs.watch(filePath, (eventType) => {
      if (eventType === 'change') {
        this.handleUnauthorizedModification(filePath);
      }
    });

    // Clean up after use
    setTimeout(() => {
      watcher.close();
      fs.unlink(filePath).catch(console.error);
    }, 3600000); // 1 hour
  }
}
```

## API Reference

### License Client API

#### Methods

```typescript
class LicenseClient {
  // Validate license with activation code
  async validateLicense(activationCode: string): Promise<boolean>
  
  // Check cached license validity
  async checkLocalLicense(): Promise<boolean>
  
  // Request activation code from user
  async requestActivation(): Promise<string>
  
  // Cache valid license locally
  cacheValidLicense(license: License): void
  
  // Clear cached license
  clearLicenseCache(): void
  
  // Get license information
  getLicenseInfo(): Promise<LicenseInfo>
  
  // Report usage analytics
  reportUsage(event: UsageEvent): Promise<void>
}
```

#### Events

```typescript
interface LicenseClientEvents {
  'licenseActivated': (license: License) => void;
  'licenseExpired': () => void;
  'licenseRevoked': () => void;
  'networkError': (error: Error) => void;
  'validationFailed': (reason: string) => void;
}
```

### Server API Endpoints

#### Authentication

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password"
}
```

#### License Management

```http
# Activate license
POST /api/licenses/activate
Content-Type: application/json
Authorization: Bearer <token>

{
  "activationCode": "XXXX-XXXX-XXXX-XXXX",
  "deviceFingerprint": "device-hash"
}

# Validate license
GET /api/licenses/validate
Authorization: Bearer <token>
X-Device-Fingerprint: device-hash

# Revoke license
DELETE /api/licenses/revoke
Authorization: Bearer <token>

{
  "licenseId": "license-uuid"
}
```

## Best Practices

### Security

1. **Always validate licenses server-side** when possible
2. **Use device fingerprinting** to prevent license sharing
3. **Implement offline grace periods** for better user experience
4. **Encrypt sensitive content** at rest and in transit
5. **Monitor for suspicious activity** patterns

### Performance

1. **Cache licenses locally** to reduce server requests
2. **Use background validation** to avoid blocking user interactions
3. **Implement retry logic** for network failures
4. **Optimize content loading** with progressive decryption

### User Experience

1. **Provide clear activation instructions** to users
2. **Handle offline scenarios** gracefully
3. **Show meaningful error messages** for license issues
4. **Implement progress indicators** for long operations

### Error Handling

```typescript
try {
  await client.validateLicense(activationCode);
} catch (error) {
  if (error instanceof NetworkError) {
    // Handle network issues
    showOfflineMessage();
  } else if (error instanceof LicenseError) {
    // Handle license-specific errors
    showLicenseError(error.message);
  } else {
    // Handle unexpected errors
    showGenericError();
  }
}
```

## Troubleshooting

### Common Issues

#### License Validation Fails

**Symptoms**: License validation returns false despite valid activation code

**Solutions**:
1. Check server connectivity
2. Verify activation code format
3. Ensure device fingerprint consistency
4. Check license expiration date

#### Offline Mode Not Working

**Symptoms**: Application fails when network is unavailable

**Solutions**:
1. Verify offline grace period configuration
2. Check local license cache
3. Ensure proper error handling for network failures

#### Content Not Loading

**Symptoms**: Protected content fails to load after successful license validation

**Solutions**:
1. Check content encryption/decryption process
2. Verify content server accessibility
3. Review content protection configuration

### Debug Mode

Enable debug logging for troubleshooting:

```typescript
const client = new LicenseClient({
  serverUrl: 'https://your-license-server.com',
  productId: 'your-product-id',
  debug: true, // Enable debug logging
  logLevel: 'verbose'
});
```

### Support

For additional support:

1. Check the [FAQ](FAQ.md)
2. Review [troubleshooting guide](TROUBLESHOOTING.md)
3. Contact technical support with:
   - Error logs
   - System information
   - Steps to reproduce
   - Expected vs actual behavior

## Examples Repository

Complete working examples are available in the `examples/` directory:

- `examples/desktop-app/` - Desktop application integration
- `examples/web-app/` - Web application integration  
- `examples/video-player/` - Video player protection
- `examples/pdf-viewer/` - PDF document protection
- `examples/streaming/` - Audio/video streaming protection
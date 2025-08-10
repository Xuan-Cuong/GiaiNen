#!/usr/bin/env node

/**
 * Protected Desktop Application Example
 * 
 * This example demonstrates how to integrate license protection
 * into a desktop application using Node.js and Electron.
 */

const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('path');
const { LicenseClient } = require('../../client/src/lib/license-client');
const { ApplicationLauncher } = require('../../shared/src/protection/application-launcher');

class ProtectedDesktopApp {
  constructor() {
    this.mainWindow = null;
    this.licenseClient = null;
    this.isLicenseValid = false;
    
    this.initializeLicenseClient();
    this.setupEventHandlers();
  }

  initializeLicenseClient() {
    this.licenseClient = new LicenseClient({
      serverUrl: process.env.LICENSE_SERVER_URL || 'http://localhost:3000',
      productId: 'desktop-app-example-v1.0',
      cacheEnabled: true,
      offlineGracePeriod: 7, // 7 days
      retryAttempts: 3,
      timeout: 10000
    });

    // Set up license event handlers
    this.licenseClient.on('licenseActivated', (license) => {
      console.log('License activated successfully:', license.id);
      this.isLicenseValid = true;
      this.showMainApplication();
    });

    this.licenseClient.on('licenseExpired', () => {
      console.log('License has expired');
      this.handleLicenseExpiration();
    });

    this.licenseClient.on('licenseRevoked', () => {
      console.log('License has been revoked');
      this.handleLicenseRevocation();
    });

    this.licenseClient.on('networkError', (error) => {
      console.log('Network error, attempting offline validation:', error.message);
      this.handleNetworkError();
    });
  }

  setupEventHandlers() {
    // Handle app ready
    app.whenReady().then(() => {
      this.validateLicenseAndStart();
    });

    // Handle all windows closed
    app.on('window-all-closed', () => {
      if (process.platform !== 'darwin') {
        app.quit();
      }
    });

    // Handle app activation (macOS)
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        this.validateLicenseAndStart();
      }
    });

    // IPC handlers for renderer process
    ipcMain.handle('validate-license', async (event, activationCode) => {
      return await this.validateLicense(activationCode);
    });

    ipcMain.handle('check-license-status', async () => {
      return this.isLicenseValid;
    });
  }

  async validateLicenseAndStart() {
    try {
      // First check if we have a valid cached license
      const hasValidCache = await this.licenseClient.checkLocalLicense();
      
      if (hasValidCache) {
        console.log('Valid license found in cache');
        this.isLicenseValid = true;
        this.showMainApplication();
        this.startRuntimeValidation();
        return;
      }

      // No valid cache, show activation dialog
      this.showActivationDialog();
      
    } catch (error) {
      console.error('License validation failed:', error);
      this.showErrorDialog('License validation failed', error.message);
    }
  }

  async validateLicense(activationCode) {
    try {
      const isValid = await this.licenseClient.validateLicense(activationCode);
      
      if (isValid) {
        this.isLicenseValid = true;
        return { success: true };
      } else {
        return { success: false, error: 'Invalid activation code' };
      }
    } catch (error) {
      console.error('License validation error:', error);
      return { success: false, error: error.message };
    }
  }

  showActivationDialog() {
    this.mainWindow = new BrowserWindow({
      width: 500,
      height: 400,
      resizable: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: path.join(__dirname, 'preload.js')
      },
      title: 'License Activation Required'
    });

    this.mainWindow.loadFile(path.join(__dirname, 'activation.html'));
    
    this.mainWindow.on('closed', () => {
      if (!this.isLicenseValid) {
        app.quit();
      }
    });
  }

  showMainApplication() {
    // Close activation window if it exists
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.close();
    }

    // Create main application window
    this.mainWindow = new BrowserWindow({
      width: 1200,
      height: 800,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: path.join(__dirname, 'preload.js')
      },
      title: 'Protected Desktop Application'
    });

    this.mainWindow.loadFile(path.join(__dirname, 'main.html'));

    this.mainWindow.on('closed', () => {
      this.mainWindow = null;
    });

    // Start runtime license validation
    this.startRuntimeValidation();
  }

  startRuntimeValidation() {
    // Validate license every 5 minutes
    setInterval(async () => {
      try {
        const isValid = await this.licenseClient.checkLocalLicense();
        
        if (!isValid) {
          console.log('Runtime validation failed');
          this.handleLicenseFailure();
        }
      } catch (error) {
        console.error('Runtime validation error:', error);
      }
    }, 5 * 60 * 1000); // 5 minutes
  }

  handleLicenseExpiration() {
    this.isLicenseValid = false;
    
    dialog.showMessageBox(this.mainWindow, {
      type: 'warning',
      title: 'License Expired',
      message: 'Your license has expired. Please renew your license to continue using this application.',
      buttons: ['Renew License', 'Exit Application']
    }).then((result) => {
      if (result.response === 0) {
        // Show activation dialog for renewal
        this.showActivationDialog();
      } else {
        app.quit();
      }
    });
  }

  handleLicenseRevocation() {
    this.isLicenseValid = false;
    
    dialog.showMessageBox(this.mainWindow, {
      type: 'error',
      title: 'License Revoked',
      message: 'Your license has been revoked. Please contact support for assistance.',
      buttons: ['Exit Application']
    }).then(() => {
      app.quit();
    });
  }

  handleNetworkError() {
    // Try to use cached license for offline operation
    this.licenseClient.checkLocalLicense().then((isValid) => {
      if (isValid) {
        console.log('Using cached license for offline operation');
        if (!this.isLicenseValid) {
          this.isLicenseValid = true;
          this.showMainApplication();
        }
      } else {
        this.showNetworkErrorDialog();
      }
    });
  }

  handleLicenseFailure() {
    this.isLicenseValid = false;
    
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.close();
    }
    
    dialog.showMessageBox(null, {
      type: 'error',
      title: 'License Validation Failed',
      message: 'License validation failed. The application will now exit.',
      buttons: ['OK']
    }).then(() => {
      app.quit();
    });
  }

  showErrorDialog(title, message) {
    dialog.showMessageBox(null, {
      type: 'error',
      title: title,
      message: message,
      buttons: ['OK']
    }).then(() => {
      app.quit();
    });
  }

  showNetworkErrorDialog() {
    dialog.showMessageBox(null, {
      type: 'warning',
      title: 'Network Error',
      message: 'Cannot connect to license server and no valid cached license found. Please check your internet connection and try again.',
      buttons: ['Retry', 'Exit']
    }).then((result) => {
      if (result.response === 0) {
        this.validateLicenseAndStart();
      } else {
        app.quit();
      }
    });
  }
}

// Create and start the protected application
const protectedApp = new ProtectedDesktopApp();

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
  dialog.showErrorBox('Application Error', 'An unexpected error occurred. The application will now exit.');
  app.quit();
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled rejection at:', promise, 'reason:', reason);
});
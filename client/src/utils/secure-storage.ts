export interface SecureStorageOptions {
  encryptionEnabled: boolean;
  compressionEnabled: boolean;
  integrityCheckEnabled: boolean;
  storagePrefix: string;
}

export interface StorageItem<T> {
  data: T;
  timestamp: number;
  checksum?: string;
  compressed?: boolean;
}

export class SecureStorage {
  private options: SecureStorageOptions;
  private encryptionKey: string;

  constructor(options: SecureStorageOptions) {
    this.options = options;
    this.encryptionKey = this.generateEncryptionKey();
  }

  /**
   * Stores data securely with optional encryption and compression
   */
  store<T>(key: string, data: T, expiresIn?: number): void {
    try {
      const item: StorageItem<T> = {
        data,
        timestamp: Date.now()
      };

      let serializedData = JSON.stringify(item);

      // Apply compression if enabled
      if (this.options.compressionEnabled) {
        serializedData = this.compress(serializedData);
        item.compressed = true;
      }

      // Generate integrity checksum if enabled
      if (this.options.integrityCheckEnabled) {
        item.checksum = this.generateChecksum(serializedData);
      }

      // Apply encryption if enabled
      if (this.options.encryptionEnabled) {
        serializedData = this.encrypt(serializedData);
      }

      const storageKey = this.getStorageKey(key);
      
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.setItem(storageKey, serializedData);
        
        // Set expiration if specified
        if (expiresIn) {
          const expirationKey = `${storageKey}_expires`;
          const expirationTime = Date.now() + expiresIn;
          localStorage.setItem(expirationKey, expirationTime.toString());
        }
      } else {
        // Fallback for non-browser environments
        this.memoryStorage.set(storageKey, serializedData);
        
        if (expiresIn) {
          setTimeout(() => {
            this.memoryStorage.delete(storageKey);
          }, expiresIn);
        }
      }
    } catch (error) {
      console.error('Failed to store data securely:', error);
      throw new Error('Secure storage operation failed');
    }
  }

  /**
   * Retrieves and validates stored data
   */
  retrieve<T>(key: string): T | null {
    try {
      const storageKey = this.getStorageKey(key);
      let serializedData: string | null = null;

      if (typeof window !== 'undefined' && window.localStorage) {
        // Check expiration first
        const expirationKey = `${storageKey}_expires`;
        const expirationTime = localStorage.getItem(expirationKey);
        
        if (expirationTime && Date.now() > parseInt(expirationTime, 10)) {
          this.remove(key);
          return null;
        }

        serializedData = localStorage.getItem(storageKey);
      } else {
        serializedData = this.memoryStorage.get(storageKey) || null;
      }

      if (!serializedData) {
        return null;
      }

      // Decrypt if encryption was used
      if (this.options.encryptionEnabled) {
        serializedData = this.decrypt(serializedData);
      }

      const item: StorageItem<T> = JSON.parse(serializedData);

      // Verify integrity if enabled
      if (this.options.integrityCheckEnabled && item.checksum) {
        const expectedChecksum = this.generateChecksum(serializedData);
        if (item.checksum !== expectedChecksum) {
          console.warn('Data integrity check failed, removing corrupted data');
          this.remove(key);
          return null;
        }
      }

      // Decompress if compression was used
      if (item.compressed) {
        const decompressedData = this.decompress(JSON.stringify(item));
        return JSON.parse(decompressedData).data;
      }

      return item.data;
    } catch (error) {
      console.error('Failed to retrieve data securely:', error);
      return null;
    }
  }

  /**
   * Removes stored data
   */
  remove(key: string): void {
    try {
      const storageKey = this.getStorageKey(key);
      
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.removeItem(storageKey);
        localStorage.removeItem(`${storageKey}_expires`);
      } else {
        this.memoryStorage.delete(storageKey);
      }
    } catch (error) {
      console.error('Failed to remove data:', error);
    }
  }

  /**
   * Checks if a key exists in storage
   */
  exists(key: string): boolean {
    const storageKey = this.getStorageKey(key);
    
    if (typeof window !== 'undefined' && window.localStorage) {
      return localStorage.getItem(storageKey) !== null;
    } else {
      return this.memoryStorage.has(storageKey);
    }
  }

  /**
   * Clears all data with the storage prefix
   */
  clear(): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const keys = Object.keys(localStorage);
        keys.forEach(key => {
          if (key.startsWith(this.options.storagePrefix)) {
            localStorage.removeItem(key);
          }
        });
      } else {
        this.memoryStorage.clear();
      }
    } catch (error) {
      console.error('Failed to clear storage:', error);
    }
  }

  /**
   * Gets storage statistics
   */
  getStats(): { totalItems: number; totalSize: number; encryptedItems: number } {
    let totalItems = 0;
    let totalSize = 0;
    let encryptedItems = 0;

    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const keys = Object.keys(localStorage);
        keys.forEach(key => {
          if (key.startsWith(this.options.storagePrefix) && !key.endsWith('_expires')) {
            totalItems++;
            const value = localStorage.getItem(key);
            if (value) {
              totalSize += value.length;
              if (this.options.encryptionEnabled) {
                encryptedItems++;
              }
            }
          }
        });
      } else {
        totalItems = this.memoryStorage.size;
        this.memoryStorage.forEach(value => {
          totalSize += value.length;
          if (this.options.encryptionEnabled) {
            encryptedItems++;
          }
        });
      }
    } catch (error) {
      console.error('Failed to get storage stats:', error);
    }

    return { totalItems, totalSize, encryptedItems };
  }

  private getStorageKey(key: string): string {
    return `${this.options.storagePrefix}${key}`;
  }

  private generateEncryptionKey(): string {
    // In a real implementation, this should be derived from device-specific information
    const deviceInfo = typeof window !== 'undefined' ? 
      `${navigator.userAgent}_${window.location.hostname}` : 
      'server_environment';
    
    return this.simpleHash(deviceInfo);
  }

  private encrypt(data: string): string {
    if (!this.options.encryptionEnabled) {
      return data;
    }

    // Simple XOR encryption (in production, use proper encryption like AES)
    let encrypted = '';
    for (let i = 0; i < data.length; i++) {
      const keyChar = this.encryptionKey.charCodeAt(i % this.encryptionKey.length);
      const dataChar = data.charCodeAt(i);
      encrypted += String.fromCharCode(dataChar ^ keyChar);
    }
    
    return btoa(encrypted); // Base64 encode
  }

  private decrypt(encryptedData: string): string {
    if (!this.options.encryptionEnabled) {
      return encryptedData;
    }

    try {
      const encrypted = atob(encryptedData); // Base64 decode
      let decrypted = '';
      
      for (let i = 0; i < encrypted.length; i++) {
        const keyChar = this.encryptionKey.charCodeAt(i % this.encryptionKey.length);
        const encryptedChar = encrypted.charCodeAt(i);
        decrypted += String.fromCharCode(encryptedChar ^ keyChar);
      }
      
      return decrypted;
    } catch (error) {
      throw new Error('Failed to decrypt data');
    }
  }

  private compress(data: string): string {
    // Simple compression simulation (in production, use proper compression)
    // This is just a placeholder - real compression would use algorithms like gzip
    return data;
  }

  private decompress(data: string): string {
    // Simple decompression simulation
    return data;
  }

  private generateChecksum(data: string): string {
    return this.simpleHash(data);
  }

  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(16).padStart(8, '0');
  }

  // Memory storage fallback for non-browser environments
  private memoryStorage = new Map<string, string>();
}
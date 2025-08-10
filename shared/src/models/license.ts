import { License as ILicense } from '../types/license';
import { DeviceFingerprint } from '../types/device';

export class License implements ILicense {
  public readonly id: string;
  public readonly activationCodeId: string;
  public readonly deviceFingerprint: string;
  public status: 'active' | 'expired' | 'revoked';
  public readonly activatedAt: Date;
  public lastValidatedAt: Date;
  public readonly expiresAt?: Date;
  public readonly permissions: string[];

  constructor(data: Omit<ILicense, 'id'> & { id?: string }) {
    this.validate(data);
    
    this.id = data.id || this.generateId();
    this.activationCodeId = data.activationCodeId;
    this.deviceFingerprint = data.deviceFingerprint;
    this.status = data.status;
    this.activatedAt = data.activatedAt;
    this.lastValidatedAt = data.lastValidatedAt;
    this.expiresAt = data.expiresAt;
    this.permissions = [...data.permissions]; // Create a copy
  }

  /**
   * Validates the license properties
   */
  private validate(data: Omit<ILicense, 'id'> & { id?: string }): void {
    if (!data.activationCodeId || data.activationCodeId.trim().length === 0) {
      throw new Error('Activation code ID is required');
    }

    if (!data.deviceFingerprint || data.deviceFingerprint.trim().length === 0) {
      throw new Error('Device fingerprint is required');
    }

    if (!License.isValidDeviceFingerprint(data.deviceFingerprint)) {
      throw new Error('Invalid device fingerprint format');
    }

    if (data.activatedAt > new Date()) {
      throw new Error('Activation date cannot be in the future');
    }

    if (data.lastValidatedAt < data.activatedAt) {
      throw new Error('Last validated date cannot be before activation date');
    }

    if (data.expiresAt && data.expiresAt <= data.activatedAt) {
      throw new Error('Expiration date must be after activation date');
    }

    if (!Array.isArray(data.permissions)) {
      throw new Error('Permissions must be an array');
    }
  }

  /**
   * Generates device fingerprint from device information
   */
  public static generateDeviceFingerprint(deviceInfo: {
    hardwareId: string;
    osInfo: string;
    browserInfo?: string;
  }): string {
    if (!deviceInfo.hardwareId || !deviceInfo.osInfo) {
      throw new Error('Hardware ID and OS info are required for device fingerprinting');
    }

    const timestamp = Date.now();
    const components = [
      deviceInfo.hardwareId,
      deviceInfo.osInfo,
      deviceInfo.browserInfo || '',
      timestamp.toString()
    ];

    // Create a simple hash-like fingerprint
    const combined = components.join('|');
    const fingerprint = License.simpleHash(combined);
    
    return `fp_${fingerprint}_${timestamp}`;
  }

  /**
   * Validates device fingerprint format
   */
  public static isValidDeviceFingerprint(fingerprint: string): boolean {
    if (!fingerprint || typeof fingerprint !== 'string') {
      return false;
    }

    // Expected format: fp_[hash]_[timestamp]
    const fingerprintRegex = /^fp_[a-f0-9]{8,16}_\d{13}$/;
    return fingerprintRegex.test(fingerprint);
  }

  /**
   * Extracts device information from fingerprint
   */
  public static parseDeviceFingerprint(fingerprint: string): DeviceFingerprint | null {
    if (!License.isValidDeviceFingerprint(fingerprint)) {
      return null;
    }

    const parts = fingerprint.split('_');
    if (parts.length !== 3) {
      return null;
    }

    const timestamp = parseInt(parts[2], 10);
    if (isNaN(timestamp)) {
      return null;
    }

    return {
      hardwareId: parts[1], // This is simplified - in real implementation would decode
      osInfo: 'decoded_os_info', // This would be decoded from the hash
      timestamp
    };
  }

  /**
   * Validates if the provided device fingerprint matches this license
   */
  public validateDeviceFingerprint(providedFingerprint: string): boolean {
    if (!License.isValidDeviceFingerprint(providedFingerprint)) {
      return false;
    }

    // Extract the hash part from both fingerprints for comparison
    const licenseHash = this.deviceFingerprint.split('_')[1];
    const providedHash = providedFingerprint.split('_')[1];

    return licenseHash === providedHash;
  }

  /**
   * Checks if the license is currently valid
   */
  public isValid(): boolean {
    if (this.status !== 'active') {
      return false;
    }

    if (this.isExpired()) {
      return false;
    }

    return true;
  }

  /**
   * Checks if the license is expired
   */
  public isExpired(): boolean {
    if (!this.expiresAt) {
      return false;
    }

    return new Date() > this.expiresAt;
  }

  /**
   * Updates the last validated timestamp
   */
  public updateLastValidated(): void {
    this.lastValidatedAt = new Date();
  }

  /**
   * Revokes the license
   */
  public revoke(): void {
    if (this.status === 'revoked') {
      throw new Error('License is already revoked');
    }

    this.status = 'revoked';
  }

  /**
   * Marks the license as expired
   */
  public markAsExpired(): void {
    if (this.status === 'revoked') {
      throw new Error('Cannot expire a revoked license');
    }

    this.status = 'expired';
  }

  /**
   * Checks if the license has a specific permission
   */
  public hasPermission(permission: string): boolean {
    return this.permissions.includes(permission);
  }

  /**
   * Checks if the license has all specified permissions
   */
  public hasAllPermissions(permissions: string[]): boolean {
    return permissions.every(permission => this.hasPermission(permission));
  }

  /**
   * Checks if the license has any of the specified permissions
   */
  public hasAnyPermission(permissions: string[]): boolean {
    return permissions.some(permission => this.hasPermission(permission));
  }

  /**
   * Generates a unique ID for the license
   */
  private generateId(): string {
    return `lic_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Simple hash function for device fingerprinting
   */
  private static simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(16).padStart(8, '0');
  }

  /**
   * Converts the model to a plain object
   */
  public toJSON(): ILicense {
    return {
      id: this.id,
      activationCodeId: this.activationCodeId,
      deviceFingerprint: this.deviceFingerprint,
      status: this.status,
      activatedAt: this.activatedAt,
      lastValidatedAt: this.lastValidatedAt,
      expiresAt: this.expiresAt,
      permissions: [...this.permissions]
    };
  }
}
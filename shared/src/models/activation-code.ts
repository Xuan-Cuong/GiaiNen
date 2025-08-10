import { ActivationCode as IActivationCode } from '../types/activation-code';

export class ActivationCode implements IActivationCode {
  public readonly id: string;
  public readonly code: string;
  public readonly customerId: string;
  public readonly productId: string;
  public status: 'active' | 'used' | 'revoked';
  public readonly createdAt: Date;
  public usedAt?: Date;
  public readonly expiresAt?: Date;

  constructor(data: Omit<IActivationCode, 'id'> & { id?: string }) {
    this.id = data.id || this.generateId();
    this.code = data.code;
    this.customerId = data.customerId;
    this.productId = data.productId;
    this.status = data.status;
    this.createdAt = data.createdAt;
    this.usedAt = data.usedAt;
    this.expiresAt = data.expiresAt;

    this.validate();
  }

  /**
   * Validates the activation code format and properties
   */
  private validate(): void {
    if (!ActivationCode.isValidCodeFormat(this.code)) {
      throw new Error('Invalid activation code format. Code must be 16-20 characters alphanumeric.');
    }

    if (!this.customerId || this.customerId.trim().length === 0) {
      throw new Error('Customer ID is required');
    }

    if (!this.productId || this.productId.trim().length === 0) {
      throw new Error('Product ID is required');
    }

    if (this.expiresAt && this.expiresAt <= this.createdAt) {
      throw new Error('Expiration date must be after creation date');
    }

    if (this.usedAt && this.usedAt < this.createdAt) {
      throw new Error('Used date cannot be before creation date');
    }

    if (this.status === 'used' && !this.usedAt) {
      throw new Error('Used date is required when status is used');
    }
  }

  /**
   * Validates activation code format
   * Format: 16-20 alphanumeric characters, case-insensitive
   */
  public static isValidCodeFormat(code: string): boolean {
    if (!code || typeof code !== 'string') {
      return false;
    }

    // Remove any hyphens or spaces for validation
    const cleanCode = code.replace(/[-\s]/g, '');
    
    // Check length (16-20 characters)
    if (cleanCode.length < 16 || cleanCode.length > 20) {
      return false;
    }

    // Check alphanumeric only
    const alphanumericRegex = /^[A-Za-z0-9]+$/;
    return alphanumericRegex.test(cleanCode);
  }

  /**
   * Generates a unique activation code
   */
  public static generateActivationCode(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    
    for (let i = 0; i < 16; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    
    // Format as XXXX-XXXX-XXXX-XXXX for readability
    return result.replace(/(.{4})/g, '$1-').slice(0, -1);
  }

  /**
   * Marks the activation code as used
   */
  public markAsUsed(): void {
    if (this.status === 'used') {
      throw new Error('Activation code is already used');
    }

    if (this.status === 'revoked') {
      throw new Error('Cannot use a revoked activation code');
    }

    if (this.isExpired()) {
      throw new Error('Cannot use an expired activation code');
    }

    this.status = 'used';
    this.usedAt = new Date();
  }

  /**
   * Revokes the activation code
   */
  public revoke(): void {
    if (this.status === 'revoked') {
      throw new Error('Activation code is already revoked');
    }

    this.status = 'revoked';
  }

  /**
   * Checks if the activation code is expired
   */
  public isExpired(): boolean {
    if (!this.expiresAt) {
      return false;
    }

    return new Date() > this.expiresAt;
  }

  /**
   * Checks if the activation code can be used
   */
  public canBeUsed(): boolean {
    return this.status === 'active' && !this.isExpired();
  }

  /**
   * Generates a unique ID for the activation code
   */
  private generateId(): string {
    return `ac_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Converts the model to a plain object
   */
  public toJSON(): IActivationCode {
    return {
      id: this.id,
      code: this.code,
      customerId: this.customerId,
      productId: this.productId,
      status: this.status,
      createdAt: this.createdAt,
      usedAt: this.usedAt,
      expiresAt: this.expiresAt
    };
  }
}
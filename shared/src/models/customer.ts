import { Customer as ICustomer } from '../types/customer';
import { ActivationCode as IActivationCode } from '../types/activation-code';

export class Customer implements ICustomer {
  public readonly id: string;
  public email: string;
  public name: string;
  public readonly createdAt: Date;
  public activationCodes: IActivationCode[];

  constructor(data: Omit<ICustomer, 'id'> & { id?: string }) {
    this.validate(data);
    
    this.id = data.id || this.generateId();
    this.email = data.email;
    this.name = data.name;
    this.createdAt = data.createdAt;
    this.activationCodes = [...data.activationCodes]; // Create a copy
  }

  /**
   * Validates the customer properties
   */
  private validate(data: Omit<ICustomer, 'id'> & { id?: string }): void {
    if (!data.email || data.email.trim().length === 0) {
      throw new Error('Email is required');
    }

    if (!Customer.isValidEmail(data.email)) {
      throw new Error('Invalid email format');
    }

    if (!data.name || data.name.trim().length === 0) {
      throw new Error('Name is required');
    }

    if (data.name.length > 100) {
      throw new Error('Name cannot exceed 100 characters');
    }

    if (data.createdAt > new Date()) {
      throw new Error('Creation date cannot be in the future');
    }

    if (!Array.isArray(data.activationCodes)) {
      throw new Error('Activation codes must be an array');
    }
  }

  /**
   * Validates email format
   */
  public static isValidEmail(email: string): boolean {
    if (!email || typeof email !== 'string') {
      return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email.trim());
  }

  /**
   * Updates the customer's email
   */
  public updateEmail(newEmail: string): void {
    if (!Customer.isValidEmail(newEmail)) {
      throw new Error('Invalid email format');
    }

    this.email = newEmail.trim();
  }

  /**
   * Updates the customer's name
   */
  public updateName(newName: string): void {
    if (!newName || newName.trim().length === 0) {
      throw new Error('Name is required');
    }

    if (newName.length > 100) {
      throw new Error('Name cannot exceed 100 characters');
    }

    this.name = newName.trim();
  }

  /**
   * Adds an activation code to the customer
   */
  public addActivationCode(activationCode: IActivationCode): void {
    if (!activationCode) {
      throw new Error('Activation code is required');
    }

    // Check if activation code already exists
    const existingCode = this.activationCodes.find(code => code.id === activationCode.id);
    if (existingCode) {
      throw new Error('Activation code already exists for this customer');
    }

    // Verify the activation code belongs to this customer
    if (activationCode.customerId !== this.id) {
      throw new Error('Activation code does not belong to this customer');
    }

    this.activationCodes.push(activationCode);
  }

  /**
   * Removes an activation code from the customer
   */
  public removeActivationCode(activationCodeId: string): boolean {
    const initialLength = this.activationCodes.length;
    this.activationCodes = this.activationCodes.filter(code => code.id !== activationCodeId);
    return this.activationCodes.length < initialLength;
  }

  /**
   * Gets an activation code by ID
   */
  public getActivationCode(activationCodeId: string): IActivationCode | undefined {
    return this.activationCodes.find(code => code.id === activationCodeId);
  }

  /**
   * Gets all active activation codes
   */
  public getActiveActivationCodes(): IActivationCode[] {
    return this.activationCodes.filter(code => code.status === 'active');
  }

  /**
   * Gets all used activation codes
   */
  public getUsedActivationCodes(): IActivationCode[] {
    return this.activationCodes.filter(code => code.status === 'used');
  }

  /**
   * Gets all revoked activation codes
   */
  public getRevokedActivationCodes(): IActivationCode[] {
    return this.activationCodes.filter(code => code.status === 'revoked');
  }

  /**
   * Gets activation codes for a specific product
   */
  public getActivationCodesForProduct(productId: string): IActivationCode[] {
    return this.activationCodes.filter(code => code.productId === productId);
  }

  /**
   * Counts activation codes by status
   */
  public getActivationCodeStats(): { active: number; used: number; revoked: number; total: number } {
    const stats = {
      active: 0,
      used: 0,
      revoked: 0,
      total: this.activationCodes.length
    };

    this.activationCodes.forEach(code => {
      stats[code.status]++;
    });

    return stats;
  }

  /**
   * Generates a unique ID for the customer
   */
  private generateId(): string {
    return `cust_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Converts the model to a plain object
   */
  public toJSON(): ICustomer {
    return {
      id: this.id,
      email: this.email,
      name: this.name,
      createdAt: this.createdAt,
      activationCodes: [...this.activationCodes]
    };
  }
}
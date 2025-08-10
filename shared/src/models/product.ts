import { Product as IProduct, LicenseTemplate } from '../types/product';

export class Product implements IProduct {
  public readonly id: string;
  public name: string;
  public version: string;
  public contentType: 'application' | 'media' | 'document';
  public protectionLevel: 'basic' | 'advanced';
  public licenseTemplate: LicenseTemplate;

  constructor(data: Omit<IProduct, 'id'> & { id?: string }) {
    this.validate(data);
    
    this.id = data.id || this.generateId();
    this.name = data.name;
    this.version = data.version;
    this.contentType = data.contentType;
    this.protectionLevel = data.protectionLevel;
    this.licenseTemplate = { ...data.licenseTemplate }; // Create a copy
  }

  /**
   * Validates the product properties
   */
  private validate(data: Omit<IProduct, 'id'> & { id?: string }): void {
    if (!data.name || data.name.trim().length === 0) {
      throw new Error('Product name is required');
    }

    if (data.name.length > 100) {
      throw new Error('Product name cannot exceed 100 characters');
    }

    if (!data.version || data.version.trim().length === 0) {
      throw new Error('Product version is required');
    }

    if (!Product.isValidVersion(data.version)) {
      throw new Error('Invalid version format. Use semantic versioning (e.g., 1.0.0)');
    }

    if (!['application', 'media', 'document'].includes(data.contentType)) {
      throw new Error('Content type must be application, media, or document');
    }

    if (!['basic', 'advanced'].includes(data.protectionLevel)) {
      throw new Error('Protection level must be basic or advanced');
    }

    this.validateLicenseTemplate(data.licenseTemplate);
  }

  /**
   * Validates the license template
   */
  private validateLicenseTemplate(template: LicenseTemplate): void {
    if (!template) {
      throw new Error('License template is required');
    }

    if (!Number.isInteger(template.maxDevices) || template.maxDevices < 1) {
      throw new Error('Max devices must be a positive integer');
    }

    if (template.maxDevices > 1000) {
      throw new Error('Max devices cannot exceed 1000');
    }

    if (!Number.isInteger(template.validityPeriod) || template.validityPeriod < 1) {
      throw new Error('Validity period must be a positive integer (days)');
    }

    if (template.validityPeriod > 3650) { // 10 years
      throw new Error('Validity period cannot exceed 3650 days (10 years)');
    }

    if (!Array.isArray(template.permissions)) {
      throw new Error('Permissions must be an array');
    }

    if (template.permissions.length === 0) {
      throw new Error('At least one permission is required');
    }

    // Validate each permission
    template.permissions.forEach(permission => {
      if (!permission || typeof permission !== 'string' || permission.trim().length === 0) {
        throw new Error('All permissions must be non-empty strings');
      }
    });

    if (typeof template.allowOffline !== 'boolean') {
      throw new Error('Allow offline must be a boolean');
    }

    if (!Number.isInteger(template.offlineGracePeriod) || template.offlineGracePeriod < 0) {
      throw new Error('Offline grace period must be a non-negative integer (days)');
    }

    if (template.offlineGracePeriod > 365) {
      throw new Error('Offline grace period cannot exceed 365 days');
    }

    if (!template.allowOffline && template.offlineGracePeriod > 0) {
      throw new Error('Offline grace period must be 0 when offline access is not allowed');
    }
  }

  /**
   * Validates version format (semantic versioning)
   */
  public static isValidVersion(version: string): boolean {
    if (!version || typeof version !== 'string') {
      return false;
    }

    // Basic semantic versioning pattern: major.minor.patch
    const versionRegex = /^\d+\.\d+\.\d+(-[a-zA-Z0-9\-\.]+)?(\+[a-zA-Z0-9\-\.]+)?$/;
    return versionRegex.test(version.trim());
  }

  /**
   * Updates the product name
   */
  public updateName(newName: string): void {
    if (!newName || newName.trim().length === 0) {
      throw new Error('Product name is required');
    }

    if (newName.length > 100) {
      throw new Error('Product name cannot exceed 100 characters');
    }

    this.name = newName.trim();
  }

  /**
   * Updates the product version
   */
  public updateVersion(newVersion: string): void {
    if (!Product.isValidVersion(newVersion)) {
      throw new Error('Invalid version format. Use semantic versioning (e.g., 1.0.0)');
    }

    this.version = newVersion.trim();
  }

  /**
   * Updates the content type
   */
  public updateContentType(newContentType: 'application' | 'media' | 'document'): void {
    if (!['application', 'media', 'document'].includes(newContentType)) {
      throw new Error('Content type must be application, media, or document');
    }

    this.contentType = newContentType;
  }

  /**
   * Updates the protection level
   */
  public updateProtectionLevel(newProtectionLevel: 'basic' | 'advanced'): void {
    if (!['basic', 'advanced'].includes(newProtectionLevel)) {
      throw new Error('Protection level must be basic or advanced');
    }

    this.protectionLevel = newProtectionLevel;
  }

  /**
   * Updates the license template
   */
  public updateLicenseTemplate(newTemplate: LicenseTemplate): void {
    this.validateLicenseTemplate(newTemplate);
    this.licenseTemplate = { ...newTemplate };
  }

  /**
   * Updates max devices in license template
   */
  public updateMaxDevices(maxDevices: number): void {
    if (!Number.isInteger(maxDevices) || maxDevices < 1) {
      throw new Error('Max devices must be a positive integer');
    }

    if (maxDevices > 1000) {
      throw new Error('Max devices cannot exceed 1000');
    }

    this.licenseTemplate.maxDevices = maxDevices;
  }

  /**
   * Updates validity period in license template
   */
  public updateValidityPeriod(validityPeriod: number): void {
    if (!Number.isInteger(validityPeriod) || validityPeriod < 1) {
      throw new Error('Validity period must be a positive integer (days)');
    }

    if (validityPeriod > 3650) {
      throw new Error('Validity period cannot exceed 3650 days (10 years)');
    }

    this.licenseTemplate.validityPeriod = validityPeriod;
  }

  /**
   * Adds a permission to the license template
   */
  public addPermission(permission: string): void {
    if (!permission || typeof permission !== 'string' || permission.trim().length === 0) {
      throw new Error('Permission must be a non-empty string');
    }

    const trimmedPermission = permission.trim();
    if (this.licenseTemplate.permissions.includes(trimmedPermission)) {
      throw new Error('Permission already exists');
    }

    this.licenseTemplate.permissions.push(trimmedPermission);
  }

  /**
   * Removes a permission from the license template
   */
  public removePermission(permission: string): boolean {
    const initialLength = this.licenseTemplate.permissions.length;
    this.licenseTemplate.permissions = this.licenseTemplate.permissions.filter(p => p !== permission);
    
    if (this.licenseTemplate.permissions.length === 0) {
      throw new Error('Cannot remove the last permission. At least one permission is required');
    }

    return this.licenseTemplate.permissions.length < initialLength;
  }

  /**
   * Checks if the product has a specific permission
   */
  public hasPermission(permission: string): boolean {
    return this.licenseTemplate.permissions.includes(permission);
  }

  /**
   * Updates offline settings
   */
  public updateOfflineSettings(allowOffline: boolean, offlineGracePeriod: number): void {
    if (typeof allowOffline !== 'boolean') {
      throw new Error('Allow offline must be a boolean');
    }

    if (!Number.isInteger(offlineGracePeriod) || offlineGracePeriod < 0) {
      throw new Error('Offline grace period must be a non-negative integer (days)');
    }

    if (offlineGracePeriod > 365) {
      throw new Error('Offline grace period cannot exceed 365 days');
    }

    if (!allowOffline && offlineGracePeriod > 0) {
      throw new Error('Offline grace period must be 0 when offline access is not allowed');
    }

    this.licenseTemplate.allowOffline = allowOffline;
    this.licenseTemplate.offlineGracePeriod = offlineGracePeriod;
  }

  /**
   * Gets the full product identifier (name + version)
   */
  public getFullIdentifier(): string {
    return `${this.name} v${this.version}`;
  }

  /**
   * Checks if this product is compatible with another version
   */
  public isCompatibleWith(otherVersion: string): boolean {
    if (!Product.isValidVersion(otherVersion)) {
      return false;
    }

    const [thisMajor] = this.version.split('.');
    const [otherMajor] = otherVersion.split('.');

    // Compatible if major versions match
    return thisMajor === otherMajor;
  }

  /**
   * Generates a unique ID for the product
   */
  private generateId(): string {
    return `prod_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Converts the model to a plain object
   */
  public toJSON(): IProduct {
    return {
      id: this.id,
      name: this.name,
      version: this.version,
      contentType: this.contentType,
      protectionLevel: this.protectionLevel,
      licenseTemplate: { ...this.licenseTemplate }
    };
  }
}
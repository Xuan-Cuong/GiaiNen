// License-related types for Content Licensing System

export interface License {
  id: string;
  activationCodeId: string;
  deviceFingerprint: string;
  status: 'active' | 'expired' | 'revoked';
  activatedAt: Date;
  lastValidatedAt: Date;
  expiresAt?: Date;
  permissions: string[];
}

export interface LicenseValidationRequest {
  activationCode?: string;
  deviceFingerprint: string;
  licenseId?: string;
}

export interface LicenseActivationRequest {
  activationCode: string;
  deviceFingerprint: string;
  productId?: string;
}

export interface LicenseValidationResponse {
  isValid: boolean;
  license?: License;
  reason?: string;
  expiresAt?: Date;
}

export interface LicenseUsageInfo {
  licenseId: string;
  lastUsed: Date;
  usageCount: number;
  features: string[];
}
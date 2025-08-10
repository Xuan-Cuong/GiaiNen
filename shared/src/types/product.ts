export interface LicenseTemplate {
  maxDevices: number;
  validityPeriod: number; // in days
  permissions: string[];
  allowOffline: boolean;
  offlineGracePeriod: number; // in days
}

export interface Product {
  id: string;
  name: string;
  version: string;
  contentType: 'application' | 'media' | 'document';
  protectionLevel: 'basic' | 'advanced';
  licenseTemplate: LicenseTemplate;
}

export interface CreateProductRequest {
  name: string;
  version: string;
  contentType: 'application' | 'media' | 'document';
  protectionLevel: 'basic' | 'advanced';
  licenseTemplate: LicenseTemplate;
}

export interface ProductResponse {
  id: string;
  name: string;
  version: string;
  contentType: string;
  protectionLevel: string;
}
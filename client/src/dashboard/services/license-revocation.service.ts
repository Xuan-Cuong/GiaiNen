export interface License {
  id: string;
  activationCodeId: string;
  deviceFingerprint: string;
  status: 'active' | 'expired' | 'revoked';
  activatedAt: string;
  lastValidatedAt: string;
  expiresAt?: string;
  permissions: string[];
}

export interface LicenseFilters {
  activationCodeId?: string;
  deviceFingerprint?: string;
  status?: 'active' | 'expired' | 'revoked';
  search?: string;
}

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface LicenseSearchResult {
  data: License[];
  pagination: PaginationInfo;
}

export interface BulkRevocationRequest {
  licenseIds: string[];
  reason?: string;
}

export interface BulkRevocationResult {
  revokedCount: number;
  failedCount: number;
  revokedLicenses: License[];
  failedLicenses: Array<{ id: string; error: string }>;
}

export class LicenseRevocationService {
  private apiBaseUrl: string;

  constructor(apiBaseUrl: string) {
    this.apiBaseUrl = apiBaseUrl;
  }

  /**
   * Search for licenses with filters and pagination
   */
  async searchLicenses(
    filters: LicenseFilters = {},
    page: number = 1,
    limit: number = 20
  ): Promise<LicenseSearchResult> {
    const params = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
      ...(filters.activationCodeId && { activationCodeId: filters.activationCodeId }),
      ...(filters.deviceFingerprint && { deviceFingerprint: filters.deviceFingerprint }),
      ...(filters.status && { status: filters.status }),
      ...(filters.search && { search: filters.search })
    });

    const response = await fetch(`${this.apiBaseUrl}/api/licenses?${params}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.getAuthToken()}`
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to search licenses: ${response.statusText}`);
    }

    const result = await response.json();
    
    if (!result.success) {
      throw new Error(result.message || 'Failed to search licenses');
    }

    return {
      data: result.data,
      pagination: result.pagination
    };
  }

  /**
   * Revoke a single license
   */
  async revokeLicense(licenseId: string, reason?: string): Promise<License> {
    const response = await fetch(`${this.apiBaseUrl}/api/licenses/revoke/${licenseId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.getAuthToken()}`
      },
      body: JSON.stringify({ reason })
    });

    if (!response.ok) {
      throw new Error(`Failed to revoke license: ${response.statusText}`);
    }

    const result = await response.json();
    
    if (!result.success) {
      throw new Error(result.message || 'Failed to revoke license');
    }

    return result.data;
  }

  /**
   * Bulk revoke multiple licenses
   */
  async bulkRevokeLicenses(request: BulkRevocationRequest): Promise<BulkRevocationResult> {
    const response = await fetch(`${this.apiBaseUrl}/api/licenses/bulk-revoke`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.getAuthToken()}`
      },
      body: JSON.stringify(request)
    });

    if (!response.ok) {
      throw new Error(`Failed to bulk revoke licenses: ${response.statusText}`);
    }

    const result = await response.json();
    
    if (!result.success) {
      throw new Error(result.message || 'Failed to bulk revoke licenses');
    }

    return result.data;
  }

  /**
   * Get license by ID
   */
  async getLicenseById(licenseId: string): Promise<License> {
    const response = await fetch(`${this.apiBaseUrl}/api/licenses/${licenseId}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.getAuthToken()}`
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to get license: ${response.statusText}`);
    }

    const result = await response.json();
    
    if (!result.success) {
      throw new Error(result.message || 'Failed to get license');
    }

    return result.data;
  }

  /**
   * Get authentication token from storage
   */
  private getAuthToken(): string {
    const token = localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token');
    if (!token) {
      throw new Error('No authentication token found');
    }
    return token;
  }
}
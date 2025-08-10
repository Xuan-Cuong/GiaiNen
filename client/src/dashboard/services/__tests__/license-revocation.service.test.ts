import { LicenseRevocationService } from '../license-revocation.service';

// Mock fetch
global.fetch = jest.fn();

describe('LicenseRevocationService', () => {
  let service: LicenseRevocationService;
  const apiBaseUrl = 'http://localhost:3000';

  beforeEach(() => {
    service = new LicenseRevocationService(apiBaseUrl);
    
    // Mock localStorage
    Object.defineProperty(window, 'localStorage', {
      value: {
        getItem: jest.fn(() => 'mock-token'),
        setItem: jest.fn(),
        removeItem: jest.fn(),
        clear: jest.fn()
      },
      writable: true
    });

    jest.clearAllMocks();
  });

  describe('searchLicenses', () => {
    const mockLicenses = [
      {
        id: 'lic_123',
        activationCodeId: 'ac_456',
        deviceFingerprint: 'fp_789',
        status: 'active',
        activatedAt: '2024-01-01T00:00:00Z',
        lastValidatedAt: '2024-01-02T00:00:00Z',
        expiresAt: '2024-12-31T23:59:59Z',
        permissions: ['basic']
      }
    ];

    const mockResponse = {
      success: true,
      data: mockLicenses,
      pagination: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1
      }
    };

    test('should search licenses with default parameters', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      });

      const result = await service.searchLicenses();

      expect(fetch).toHaveBeenCalledWith(
        `${apiBaseUrl}/api/licenses?page=1&limit=20`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer mock-token'
          }
        }
      );

      expect(result).toEqual({
        data: mockLicenses,
        pagination: mockResponse.pagination
      });
    });

    test('should search licenses with filters', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      });

      const filters = {
        search: 'lic_123',
        status: 'active' as const,
        activationCodeId: 'ac_456'
      };

      await service.searchLicenses(filters, 2, 10);

      expect(fetch).toHaveBeenCalledWith(
        `${apiBaseUrl}/api/licenses?page=2&limit=10&activationCodeId=ac_456&status=active&search=lic_123`,
        expect.any(Object)
      );
    });

    test('should handle search failure', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: false,
        statusText: 'Bad Request'
      });

      await expect(service.searchLicenses()).rejects.toThrow('Failed to search licenses: Bad Request');
    });

    test('should handle API error response', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          success: false,
          message: 'Invalid parameters'
        })
      });

      await expect(service.searchLicenses()).rejects.toThrow('Invalid parameters');
    });

    test('should handle network error', async () => {
      (fetch as jest.Mock).mockRejectedValue(new Error('Network error'));

      await expect(service.searchLicenses()).rejects.toThrow('Network error');
    });
  });

  describe('revokeLicense', () => {
    const mockRevokedLicense = {
      id: 'lic_123',
      activationCodeId: 'ac_456',
      deviceFingerprint: 'fp_789',
      status: 'revoked',
      activatedAt: '2024-01-01T00:00:00Z',
      lastValidatedAt: '2024-01-02T00:00:00Z',
      permissions: ['basic']
    };

    const mockResponse = {
      success: true,
      data: mockRevokedLicense,
      message: 'License revoked successfully'
    };

    test('should revoke license without reason', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      });

      const result = await service.revokeLicense('lic_123');

      expect(fetch).toHaveBeenCalledWith(
        `${apiBaseUrl}/api/licenses/revoke/lic_123`,
        {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer mock-token'
          },
          body: JSON.stringify({ reason: undefined })
        }
      );

      expect(result).toEqual(mockRevokedLicense);
    });

    test('should revoke license with reason', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      });

      await service.revokeLicense('lic_123', 'Security breach');

      expect(fetch).toHaveBeenCalledWith(
        `${apiBaseUrl}/api/licenses/revoke/lic_123`,
        {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer mock-token'
          },
          body: JSON.stringify({ reason: 'Security breach' })
        }
      );
    });

    test('should handle revocation failure', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: false,
        statusText: 'Not Found'
      });

      await expect(service.revokeLicense('lic_123')).rejects.toThrow('Failed to revoke license: Not Found');
    });

    test('should handle API error response', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          success: false,
          message: 'License not found'
        })
      });

      await expect(service.revokeLicense('lic_123')).rejects.toThrow('License not found');
    });
  });

  describe('bulkRevokeLicenses', () => {
    const mockBulkResult = {
      revokedCount: 2,
      failedCount: 1,
      revokedLicenses: [
        {
          id: 'lic_123',
          activationCodeId: 'ac_456',
          deviceFingerprint: 'fp_789',
          status: 'revoked',
          activatedAt: '2024-01-01T00:00:00Z',
          lastValidatedAt: '2024-01-02T00:00:00Z',
          permissions: ['basic']
        }
      ],
      failedLicenses: [
        {
          id: 'lic_456',
          error: 'License not found'
        }
      ]
    };

    const mockResponse = {
      success: true,
      data: mockBulkResult,
      message: 'Successfully revoked 2 licenses. 1 failed.'
    };

    test('should bulk revoke licenses without reason', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      });

      const request = {
        licenseIds: ['lic_123', 'lic_456', 'lic_789']
      };

      const result = await service.bulkRevokeLicenses(request);

      expect(fetch).toHaveBeenCalledWith(
        `${apiBaseUrl}/api/licenses/bulk-revoke`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer mock-token'
          },
          body: JSON.stringify(request)
        }
      );

      expect(result).toEqual(mockBulkResult);
    });

    test('should bulk revoke licenses with reason', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      });

      const request = {
        licenseIds: ['lic_123', 'lic_456'],
        reason: 'Bulk security cleanup'
      };

      await service.bulkRevokeLicenses(request);

      expect(fetch).toHaveBeenCalledWith(
        `${apiBaseUrl}/api/licenses/bulk-revoke`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer mock-token'
          },
          body: JSON.stringify(request)
        }
      );
    });

    test('should handle bulk revocation failure', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: false,
        statusText: 'Bad Request'
      });

      const request = {
        licenseIds: ['lic_123']
      };

      await expect(service.bulkRevokeLicenses(request)).rejects.toThrow('Failed to bulk revoke licenses: Bad Request');
    });

    test('should handle API error response', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          success: false,
          message: 'Invalid license IDs'
        })
      });

      const request = {
        licenseIds: ['invalid_id']
      };

      await expect(service.bulkRevokeLicenses(request)).rejects.toThrow('Invalid license IDs');
    });
  });

  describe('getLicenseById', () => {
    const mockLicense = {
      id: 'lic_123',
      activationCodeId: 'ac_456',
      deviceFingerprint: 'fp_789',
      status: 'active',
      activatedAt: '2024-01-01T00:00:00Z',
      lastValidatedAt: '2024-01-02T00:00:00Z',
      expiresAt: '2024-12-31T23:59:59Z',
      permissions: ['basic']
    };

    const mockResponse = {
      success: true,
      data: mockLicense
    };

    test('should get license by ID', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      });

      const result = await service.getLicenseById('lic_123');

      expect(fetch).toHaveBeenCalledWith(
        `${apiBaseUrl}/api/licenses/lic_123`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer mock-token'
          }
        }
      );

      expect(result).toEqual(mockLicense);
    });

    test('should handle license not found', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: false,
        statusText: 'Not Found'
      });

      await expect(service.getLicenseById('lic_123')).rejects.toThrow('Failed to get license: Not Found');
    });

    test('should handle API error response', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          success: false,
          message: 'License not found'
        })
      });

      await expect(service.getLicenseById('lic_123')).rejects.toThrow('License not found');
    });
  });

  describe('Authentication', () => {
    test('should throw error when no auth token is found', async () => {
      // Mock localStorage to return null
      (window.localStorage.getItem as jest.Mock).mockReturnValue(null);
      
      // Mock sessionStorage to also return null
      Object.defineProperty(window, 'sessionStorage', {
        value: {
          getItem: jest.fn(() => null)
        },
        writable: true
      });

      await expect(service.searchLicenses()).rejects.toThrow('No authentication token found');
    });

    test('should use sessionStorage token when localStorage is empty', async () => {
      (window.localStorage.getItem as jest.Mock).mockReturnValue(null);
      
      Object.defineProperty(window, 'sessionStorage', {
        value: {
          getItem: jest.fn(() => 'session-token')
        },
        writable: true
      });

      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          success: true,
          data: [],
          pagination: { page: 1, limit: 20, total: 0, totalPages: 0 }
        })
      });

      await service.searchLicenses();

      expect(fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            'Authorization': 'Bearer session-token'
          })
        })
      );
    });
  });

  describe('URL Parameter Building', () => {
    test('should build URL parameters correctly with all filters', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          success: true,
          data: [],
          pagination: { page: 1, limit: 20, total: 0, totalPages: 0 }
        })
      });

      const filters = {
        activationCodeId: 'ac_123',
        deviceFingerprint: 'fp_456',
        status: 'active' as const,
        search: 'test search'
      };

      await service.searchLicenses(filters, 3, 50);

      const expectedUrl = `${apiBaseUrl}/api/licenses?page=3&limit=50&activationCodeId=ac_123&deviceFingerprint=fp_456&status=active&search=test+search`;
      
      expect(fetch).toHaveBeenCalledWith(
        expectedUrl,
        expect.any(Object)
      );
    });

    test('should build URL parameters correctly with partial filters', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          success: true,
          data: [],
          pagination: { page: 1, limit: 20, total: 0, totalPages: 0 }
        })
      });

      const filters = {
        status: 'revoked' as const
      };

      await service.searchLicenses(filters);

      const expectedUrl = `${apiBaseUrl}/api/licenses?page=1&limit=20&status=revoked`;
      
      expect(fetch).toHaveBeenCalledWith(
        expectedUrl,
        expect.any(Object)
      );
    });

    test('should handle special characters in search', async () => {
      (fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          success: true,
          data: [],
          pagination: { page: 1, limit: 20, total: 0, totalPages: 0 }
        })
      });

      const filters = {
        search: 'test & search with special chars!'
      };

      await service.searchLicenses(filters);

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('search=test+%26+search+with+special+chars%21'),
        expect.any(Object)
      );
    });
  });
});
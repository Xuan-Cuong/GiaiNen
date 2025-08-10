import { Request, Response } from 'express';
import { LicenseController } from '../../controllers/license.controller';
import { licenseRepository } from '../../repositories/license.repository';

// Mock the repository
jest.mock('../../repositories/license.repository', () => ({
  licenseRepository: {
    activate: jest.fn(),
    validate: jest.fn(),
    revoke: jest.fn(),
    findById: jest.fn(),
    findMany: jest.fn()
  }
}));

describe('LicenseController', () => {
  let controller: LicenseController;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockJson: jest.Mock;
  let mockStatus: jest.Mock;

  beforeEach(() => {
    controller = new LicenseController();
    mockJson = jest.fn();
    mockStatus = jest.fn().mockReturnValue({ json: mockJson });
    
    mockRequest = {};
    mockResponse = {
      json: mockJson,
      status: mockStatus
    };

    jest.clearAllMocks();
  });

  describe('activate', () => {
    it('should activate license successfully', async () => {
      const mockLicense = {
        id: 'lic_123',
        activationCodeId: 'ac_123',
        deviceFingerprint: 'fp_abc123_1234567890123',
        status: 'active',
        activatedAt: new Date('2024-01-01T00:00:00Z'),
        lastValidatedAt: new Date('2024-01-01T00:00:00Z'),
        expiresAt: new Date('2024-12-31T23:59:59Z'),
        permissions: ['basic', 'read']
      };

      mockRequest.body = {
        activationCode: 'ABCD-EFGH-IJKL-MNOP',
        deviceFingerprint: 'fp_abc123_1234567890123'
      };

      (licenseRepository.activate as jest.Mock).mockResolvedValue(mockLicense);

      await controller.activate(mockRequest as Request, mockResponse as Response);

      expect(licenseRepository.activate).toHaveBeenCalledWith({
        activationCode: 'ABCD-EFGH-IJKL-MNOP',
        deviceFingerprint: 'fp_abc123_1234567890123'
      });

      expect(mockStatus).toHaveBeenCalledWith(201);
      expect(mockJson).toHaveBeenCalledWith({
        success: true,
        data: {
          id: 'lic_123',
          activationCodeId: 'ac_123',
          deviceFingerprint: 'fp_abc123_1234567890123',
          status: 'active',
          activatedAt: '2024-01-01T00:00:00.000Z',
          lastValidatedAt: '2024-01-01T00:00:00.000Z',
          expiresAt: '2024-12-31T23:59:59.000Z',
          permissions: ['basic', 'read']
        }
      });
    });

    it('should handle invalid activation code', async () => {
      mockRequest.body = {
        activationCode: 'INVALID-CODE',
        deviceFingerprint: 'fp_abc123_1234567890123'
      };

      (licenseRepository.activate as jest.Mock).mockRejectedValue(new Error('Invalid activation code'));

      await controller.activate(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        error: 'Bad Request',
        message: 'Invalid activation code'
      });
    });

    it('should handle activation error', async () => {
      mockRequest.body = {
        activationCode: 'ABCD-EFGH-IJKL-MNOP',
        deviceFingerprint: 'fp_abc123_1234567890123'
      };

      (licenseRepository.activate as jest.Mock).mockRejectedValue(new Error('Database error'));

      await controller.activate(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(500);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        error: 'Internal Server Error',
        message: 'Failed to activate license'
      });
    });
  });

  describe('validate', () => {
    it('should validate license successfully', async () => {
      const mockLicense = {
        id: 'lic_123',
        activationCodeId: 'ac_123',
        deviceFingerprint: 'fp_abc123_1234567890123',
        status: 'active',
        activatedAt: new Date('2024-01-01T00:00:00Z'),
        lastValidatedAt: new Date('2024-01-01T00:00:00Z'),
        expiresAt: new Date('2024-12-31T23:59:59Z'),
        permissions: ['basic', 'read'],
        isValid: () => true
      };

      mockRequest.query = {
        licenseId: 'lic_123',
        deviceFingerprint: 'fp_abc123_1234567890123'
      };

      (licenseRepository.validate as jest.Mock).mockResolvedValue(mockLicense);

      await controller.validate(mockRequest as Request, mockResponse as Response);

      expect(licenseRepository.validate).toHaveBeenCalledWith({
        licenseId: 'lic_123',
        deviceFingerprint: 'fp_abc123_1234567890123'
      });

      expect(mockJson).toHaveBeenCalledWith({
        success: true,
        data: {
          valid: true,
          license: {
            id: 'lic_123',
            activationCodeId: 'ac_123',
            deviceFingerprint: 'fp_abc123_1234567890123',
            status: 'active',
            activatedAt: '2024-01-01T00:00:00.000Z',
            lastValidatedAt: '2024-01-01T00:00:00.000Z',
            expiresAt: '2024-12-31T23:59:59.000Z',
            permissions: ['basic', 'read']
          }
        }
      });
    });

    it('should handle license not found', async () => {
      mockRequest.query = {
        licenseId: 'lic_nonexistent',
        deviceFingerprint: 'fp_abc123_1234567890123'
      };

      (licenseRepository.validate as jest.Mock).mockResolvedValue(null);

      await controller.validate(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(404);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        error: 'Not Found',
        message: 'License not found or device fingerprint mismatch'
      });
    });

    it('should handle missing parameters', async () => {
      mockRequest.query = {
        licenseId: 'lic_123'
        // Missing deviceFingerprint
      };

      await controller.validate(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        error: 'Bad Request',
        message: 'License ID and device fingerprint are required'
      });
    });
  });

  describe('revoke', () => {
    it('should revoke license successfully', async () => {
      const mockLicense = {
        id: 'lic_123',
        activationCodeId: 'ac_123',
        deviceFingerprint: 'fp_abc123_1234567890123',
        status: 'revoked',
        activatedAt: new Date('2024-01-01T00:00:00Z'),
        lastValidatedAt: new Date('2024-01-01T00:00:00Z'),
        expiresAt: new Date('2024-12-31T23:59:59Z'),
        permissions: ['basic', 'read']
      };

      mockRequest.params = { id: 'lic_123' };

      (licenseRepository.revoke as jest.Mock).mockResolvedValue(mockLicense);

      await controller.revoke(mockRequest as Request, mockResponse as Response);

      expect(licenseRepository.revoke).toHaveBeenCalledWith('lic_123');

      expect(mockJson).toHaveBeenCalledWith({
        success: true,
        data: {
          id: 'lic_123',
          activationCodeId: 'ac_123',
          deviceFingerprint: 'fp_abc123_1234567890123',
          status: 'revoked',
          activatedAt: '2024-01-01T00:00:00.000Z',
          lastValidatedAt: '2024-01-01T00:00:00.000Z',
          expiresAt: '2024-12-31T23:59:59.000Z',
          permissions: ['basic', 'read']
        },
        message: 'License revoked successfully'
      });
    });

    it('should handle license not found for revocation', async () => {
      mockRequest.params = { id: 'lic_nonexistent' };

      (licenseRepository.revoke as jest.Mock).mockResolvedValue(null);

      await controller.revoke(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(404);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        error: 'Not Found',
        message: 'License not found'
      });
    });
  });

  describe('getById', () => {
    it('should get license by ID successfully', async () => {
      const mockLicense = {
        id: 'lic_123',
        activationCodeId: 'ac_123',
        deviceFingerprint: 'fp_abc123_1234567890123',
        status: 'active',
        activatedAt: new Date('2024-01-01T00:00:00Z'),
        lastValidatedAt: new Date('2024-01-01T00:00:00Z'),
        expiresAt: new Date('2024-12-31T23:59:59Z'),
        permissions: ['basic', 'read']
      };

      mockRequest.params = { id: 'lic_123' };

      (licenseRepository.findById as jest.Mock).mockResolvedValue(mockLicense);

      await controller.getById(mockRequest as Request, mockResponse as Response);

      expect(licenseRepository.findById).toHaveBeenCalledWith('lic_123');

      expect(mockJson).toHaveBeenCalledWith({
        success: true,
        data: {
          id: 'lic_123',
          activationCodeId: 'ac_123',
          deviceFingerprint: 'fp_abc123_1234567890123',
          status: 'active',
          activatedAt: '2024-01-01T00:00:00.000Z',
          lastValidatedAt: '2024-01-01T00:00:00.000Z',
          expiresAt: '2024-12-31T23:59:59.000Z',
          permissions: ['basic', 'read']
        }
      });
    });

    it('should handle license not found', async () => {
      mockRequest.params = { id: 'lic_nonexistent' };

      (licenseRepository.findById as jest.Mock).mockResolvedValue(null);

      await controller.getById(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(404);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        error: 'Not Found',
        message: 'License not found'
      });
    });
  });
});
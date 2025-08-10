import { Request, Response } from 'express';
import { licenseRepository } from '../repositories/license.repository';
import { LicenseActivationRequest, LicenseValidationRequest } from '../../../shared/src/types/license';

export class LicenseController {
  /**
   * Activate a license
   * POST /api/licenses/activate
   */
  async activate(req: Request, res: Response): Promise<void> {
    try {
      const activationRequest: LicenseActivationRequest = req.body;
      
      const license = await licenseRepository.activate(activationRequest);
      
      res.status(201).json({
        success: true,
        data: {
          id: license.id,
          activationCodeId: license.activationCodeId,
          deviceFingerprint: license.deviceFingerprint,
          status: license.status,
          activatedAt: license.activatedAt.toISOString(),
          lastValidatedAt: license.lastValidatedAt.toISOString(),
          expiresAt: license.expiresAt?.toISOString(),
          permissions: license.permissions
        }
      });
    } catch (error) {
      console.error('Error activating license:', error);
      
      // Handle specific error cases
      if (error instanceof Error) {
        if (error.message.includes('Invalid activation code') || 
            error.message.includes('not active') ||
            error.message.includes('expired') ||
            error.message.includes('already exists')) {
          res.status(400).json({
            success: false,
            error: 'Bad Request',
            message: error.message
          });
          return;
        }
      }
      
      res.status(500).json({
        success: false,
        error: 'Internal Server Error',
        message: 'Failed to activate license'
      });
    }
  }

  /**
   * Validate a license
   * GET /api/licenses/validate
   */
  async validate(req: Request, res: Response): Promise<void> {
    try {
      const { licenseId, deviceFingerprint } = req.query;
      
      if (!licenseId || !deviceFingerprint) {
        res.status(400).json({
          success: false,
          error: 'Bad Request',
          message: 'License ID and device fingerprint are required'
        });
        return;
      }

      const validationRequest: LicenseValidationRequest = {
        licenseId: licenseId as string,
        deviceFingerprint: deviceFingerprint as string
      };
      
      const license = await licenseRepository.validate(validationRequest);
      
      if (!license) {
        res.status(404).json({
          success: false,
          error: 'Not Found',
          message: 'License not found or device fingerprint mismatch'
        });
        return;
      }

      const isValid = license.isValid();
      
      res.json({
        success: true,
        data: {
          valid: isValid,
          license: {
            id: license.id,
            activationCodeId: license.activationCodeId,
            deviceFingerprint: license.deviceFingerprint,
            status: license.status,
            activatedAt: license.activatedAt.toISOString(),
            lastValidatedAt: license.lastValidatedAt.toISOString(),
            expiresAt: license.expiresAt?.toISOString(),
            permissions: license.permissions
          },
          ...(isValid ? {} : { 
            error: license.status === 'revoked' ? 'License has been revoked' : 
                   license.isExpired() ? 'License has expired' : 'License is not valid'
          })
        }
      });
    } catch (error) {
      console.error('Error validating license:', error);
      res.status(500).json({
        success: false,
        error: 'Internal Server Error',
        message: 'Failed to validate license'
      });
    }
  }

  /**
   * Revoke a license
   * DELETE /api/licenses/revoke/:id
   */
  async revoke(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      
      const license = await licenseRepository.revoke(id);
      
      if (!license) {
        res.status(404).json({
          success: false,
          error: 'Not Found',
          message: 'License not found'
        });
        return;
      }

      res.json({
        success: true,
        data: {
          id: license.id,
          activationCodeId: license.activationCodeId,
          deviceFingerprint: license.deviceFingerprint,
          status: license.status,
          activatedAt: license.activatedAt.toISOString(),
          lastValidatedAt: license.lastValidatedAt.toISOString(),
          expiresAt: license.expiresAt?.toISOString(),
          permissions: license.permissions
        },
        message: 'License revoked successfully'
      });
    } catch (error) {
      console.error('Error revoking license:', error);
      res.status(500).json({
        success: false,
        error: 'Internal Server Error',
        message: 'Failed to revoke license'
      });
    }
  }

  /**
   * Get license by ID
   * GET /api/licenses/:id
   */
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      
      const license = await licenseRepository.findById(id);
      
      if (!license) {
        res.status(404).json({
          success: false,
          error: 'Not Found',
          message: 'License not found'
        });
        return;
      }

      res.json({
        success: true,
        data: {
          id: license.id,
          activationCodeId: license.activationCodeId,
          deviceFingerprint: license.deviceFingerprint,
          status: license.status,
          activatedAt: license.activatedAt.toISOString(),
          lastValidatedAt: license.lastValidatedAt.toISOString(),
          expiresAt: license.expiresAt?.toISOString(),
          permissions: license.permissions
        }
      });
    } catch (error) {
      console.error('Error fetching license:', error);
      res.status(500).json({
        success: false,
        error: 'Internal Server Error',
        message: 'Failed to fetch license'
      });
    }
  }

  /**
   * Get licenses with pagination and filtering
   * GET /api/licenses
   */
  async getMany(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit = 20,
        activationCodeId,
        deviceFingerprint,
        status,
        search
      } = req.query;

      const filters = {
        ...(activationCodeId && { activationCodeId: activationCodeId as string }),
        ...(deviceFingerprint && { deviceFingerprint: deviceFingerprint as string }),
        ...(status && { status: status as 'active' | 'expired' | 'revoked' }),
        ...(search && { search: search as string })
      };

      const pagination = {
        page: Number(page),
        limit: Number(limit)
      };

      const result = await licenseRepository.findMany(filters, pagination);
      
      res.json({
        success: true,
        data: result.data.map(license => ({
          id: license.id,
          activationCodeId: license.activationCodeId,
          deviceFingerprint: license.deviceFingerprint,
          status: license.status,
          activatedAt: license.activatedAt.toISOString(),
          lastValidatedAt: license.lastValidatedAt.toISOString(),
          expiresAt: license.expiresAt?.toISOString(),
          permissions: license.permissions
        })),
        pagination: {
          page: result.page,
          limit: result.limit,
          total: result.total,
          totalPages: result.totalPages
        }
      });
    } catch (error) {
      console.error('Error fetching licenses:', error);
      res.status(500).json({
        success: false,
        error: 'Internal Server Error',
        message: 'Failed to fetch licenses'
      });
    }
  }

  /**
   * Bulk revoke licenses
   * POST /api/licenses/bulk-revoke
   */
  async bulkRevoke(req: Request, res: Response): Promise<void> {
    try {
      const { licenseIds, reason } = req.body;
      
      if (!Array.isArray(licenseIds) || licenseIds.length === 0) {
        res.status(400).json({
          success: false,
          error: 'Bad Request',
          message: 'License IDs array is required and cannot be empty'
        });
        return;
      }

      if (licenseIds.length > 100) {
        res.status(400).json({
          success: false,
          error: 'Bad Request',
          message: 'Cannot revoke more than 100 licenses at once'
        });
        return;
      }

      const result = await licenseRepository.bulkRevoke(licenseIds, reason);
      
      res.json({
        success: true,
        data: {
          revokedCount: result.revokedCount,
          failedCount: result.failedCount,
          revokedLicenses: result.revokedLicenses.map(license => ({
            id: license.id,
            activationCodeId: license.activationCodeId,
            deviceFingerprint: license.deviceFingerprint,
            status: license.status,
            activatedAt: license.activatedAt.toISOString(),
            lastValidatedAt: license.lastValidatedAt.toISOString(),
            expiresAt: license.expiresAt?.toISOString(),
            permissions: license.permissions
          })),
          failedLicenses: result.failedLicenses
        },
        message: `Successfully revoked ${result.revokedCount} licenses. ${result.failedCount} failed.`
      });
    } catch (error) {
      console.error('Error bulk revoking licenses:', error);
      res.status(500).json({
        success: false,
        error: 'Internal Server Error',
        message: 'Failed to bulk revoke licenses'
      });
    }
  }
}

export const licenseController = new LicenseController();
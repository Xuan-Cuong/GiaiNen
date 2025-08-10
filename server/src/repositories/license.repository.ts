import { databaseService } from '../services/database.service';
import { License } from '../../../shared/src/models/license';
import { LicenseActivationRequest, LicenseValidationRequest } from '../../../shared/src/types/license';

export interface LicenseFilters {
  activationCodeId?: string;
  deviceFingerprint?: string;
  status?: 'active' | 'expired' | 'revoked';
  search?: string;
}

export interface BulkRevocationResult {
  revokedCount: number;
  failedCount: number;
  revokedLicenses: License[];
  failedLicenses: Array<{ id: string; error: string }>;
}

export interface PaginationOptions {
  page: number;
  limit: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export class LicenseRepository {
  /**
   * Activate a license using activation code and device fingerprint
   */
  async activate(request: LicenseActivationRequest): Promise<License> {
    const client = await databaseService.getClient();
    
    try {
      await client.query('BEGIN');

      // First, find and validate the activation code
      const activationCodeQuery = `
        SELECT id, status, expires_at, product_id
        FROM activation_codes 
        WHERE code = $1
      `;
      
      const activationCodeResult = await client.query(activationCodeQuery, [request.activationCode]);
      
      if (activationCodeResult.rows.length === 0) {
        throw new Error('Invalid activation code');
      }

      const activationCode = activationCodeResult.rows[0];
      
      if (activationCode.status !== 'active') {
        throw new Error('Activation code is not active');
      }

      if (activationCode.expires_at && new Date(activationCode.expires_at) <= new Date()) {
        throw new Error('Activation code has expired');
      }

      // Check if license already exists for this activation code and device
      const existingLicenseQuery = `
        SELECT id FROM licenses 
        WHERE activation_code_id = $1 AND device_fingerprint = $2
      `;
      
      const existingLicenseResult = await client.query(existingLicenseQuery, [
        activationCode.id,
        request.deviceFingerprint
      ]);

      if (existingLicenseResult.rows.length > 0) {
        throw new Error('License already exists for this device');
      }

      // Get product information for permissions
      const productQuery = `
        SELECT name, license_template
        FROM products 
        WHERE id = $1
      `;
      
      const productResult = await client.query(productQuery, [activationCode.product_id]);
      
      if (productResult.rows.length === 0) {
        throw new Error('Product not found');
      }

      const product = productResult.rows[0];
      const licenseTemplate = product.license_template || {};
      const permissions = licenseTemplate.permissions || ['basic'];
      const validityDays = licenseTemplate.validityDays || 365;

      // Create the license
      const now = new Date();
      const expiresAt = new Date(now.getTime() + (validityDays * 24 * 60 * 60 * 1000));

      const license = new License({
        activationCodeId: activationCode.id,
        deviceFingerprint: request.deviceFingerprint,
        status: 'active',
        activatedAt: now,
        lastValidatedAt: now,
        expiresAt: expiresAt,
        permissions: permissions
      });

      const insertQuery = `
        INSERT INTO licenses (id, activation_code_id, device_fingerprint, status, permissions, activated_at, last_validated_at, expires_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *
      `;

      const values = [
        license.id,
        license.activationCodeId,
        license.deviceFingerprint,
        license.status,
        JSON.stringify(license.permissions),
        license.activatedAt,
        license.lastValidatedAt,
        license.expiresAt
      ];

      await client.query(insertQuery, values);

      // Mark activation code as used
      const updateActivationCodeQuery = `
        UPDATE activation_codes 
        SET status = 'used', used_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `;
      
      await client.query(updateActivationCodeQuery, [activationCode.id]);

      await client.query('COMMIT');
      
      return license;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Validate a license
   */
  async validate(request: LicenseValidationRequest): Promise<License | null> {
    const query = `
      SELECT * FROM licenses 
      WHERE id = $1 AND device_fingerprint = $2
    `;

    try {
      const result = await databaseService.query(query, [request.licenseId, request.deviceFingerprint]);
      
      if (result.rows.length === 0) {
        return null;
      }

      const license = this.mapRowToLicense(result.rows[0]);
      
      // Update last validated timestamp if license is valid
      if (license.isValid()) {
        await this.updateLastValidated(license.id);
        license.updateLastValidated();
      }

      return license;
    } catch (error) {
      throw error;
    }
  }

  /**
   * Revoke a license
   */
  async revoke(licenseId: string): Promise<License | null> {
    const query = `
      UPDATE licenses 
      SET status = 'revoked', updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
    `;

    try {
      const result = await databaseService.query(query, [licenseId]);
      
      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToLicense(result.rows[0]);
    } catch (error) {
      throw error;
    }
  }

  /**
   * Find license by ID
   */
  async findById(id: string): Promise<License | null> {
    const query = 'SELECT * FROM licenses WHERE id = $1';
    
    try {
      const result = await databaseService.query(query, [id]);
      
      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToLicense(result.rows[0]);
    } catch (error) {
      throw error;
    }
  }

  /**
   * Find licenses with pagination and filtering
   */
  async findMany(
    filters: LicenseFilters = {},
    pagination: PaginationOptions = { page: 1, limit: 20 }
  ): Promise<PaginatedResult<License>> {
    const offset = (pagination.page - 1) * pagination.limit;
    
    let whereClause = 'WHERE 1=1';
    const queryParams: any[] = [];
    let paramIndex = 1;

    // Build WHERE clause based on filters
    if (filters.activationCodeId) {
      whereClause += ` AND activation_code_id = $${paramIndex}`;
      queryParams.push(filters.activationCodeId);
      paramIndex++;
    }

    if (filters.deviceFingerprint) {
      whereClause += ` AND device_fingerprint = $${paramIndex}`;
      queryParams.push(filters.deviceFingerprint);
      paramIndex++;
    }

    if (filters.status) {
      whereClause += ` AND status = $${paramIndex}`;
      queryParams.push(filters.status);
      paramIndex++;
    }

    if (filters.search) {
      whereClause += ` AND (
        id ILIKE $${paramIndex} OR 
        activation_code_id ILIKE $${paramIndex} OR 
        device_fingerprint ILIKE $${paramIndex}
      )`;
      queryParams.push(`%${filters.search}%`);
      paramIndex++;
    }

    // Count query
    const countQuery = `
      SELECT COUNT(*) as total
      FROM licenses
      ${whereClause}
    `;

    // Data query
    const dataQuery = `
      SELECT *
      FROM licenses
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    queryParams.push(pagination.limit, offset);

    try {
      const [countResult, dataResult] = await Promise.all([
        databaseService.query(countQuery, queryParams.slice(0, -2)),
        databaseService.query(dataQuery, queryParams)
      ]);

      const total = parseInt(countResult.rows[0].total);
      const totalPages = Math.ceil(total / pagination.limit);
      
      const data = dataResult.rows.map(row => this.mapRowToLicense(row));

      return {
        data,
        total,
        page: pagination.page,
        limit: pagination.limit,
        totalPages
      };
    } catch (error) {
      throw error;
    }
  }

  /**
   * Update last validated timestamp
   */
  private async updateLastValidated(licenseId: string): Promise<void> {
    const query = `
      UPDATE licenses 
      SET last_validated_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
    `;

    try {
      await databaseService.query(query, [licenseId]);
    } catch (error) {
      // Log error but don't throw - validation should still work
      console.error('Failed to update last validated timestamp:', error);
    }
  }

  /**
   * Bulk revoke licenses
   */
  async bulkRevoke(licenseIds: string[], reason?: string): Promise<BulkRevocationResult> {
    const client = await databaseService.getClient();
    
    const result: BulkRevocationResult = {
      revokedCount: 0,
      failedCount: 0,
      revokedLicenses: [],
      failedLicenses: []
    };

    try {
      await client.query('BEGIN');

      for (const licenseId of licenseIds) {
        try {
          const query = `
            UPDATE licenses 
            SET status = 'revoked', updated_at = CURRENT_TIMESTAMP
            WHERE id = $1 AND status != 'revoked'
            RETURNING *
          `;

          const licenseResult = await client.query(query, [licenseId]);
          
          if (licenseResult.rows.length > 0) {
            const license = this.mapRowToLicense(licenseResult.rows[0]);
            result.revokedLicenses.push(license);
            result.revokedCount++;

            // Log the revocation for audit purposes
            const auditQuery = `
              INSERT INTO license_audit_log (license_id, action, reason, performed_at)
              VALUES ($1, 'revoked', $2, CURRENT_TIMESTAMP)
              ON CONFLICT DO NOTHING
            `;
            
            try {
              await client.query(auditQuery, [licenseId, reason || 'Bulk revocation']);
            } catch (auditError) {
              // Log audit error but don't fail the revocation
              console.error('Failed to log audit entry:', auditError);
            }
          } else {
            result.failedLicenses.push({
              id: licenseId,
              error: 'License not found or already revoked'
            });
            result.failedCount++;
          }
        } catch (error) {
          result.failedLicenses.push({
            id: licenseId,
            error: error instanceof Error ? error.message : 'Unknown error'
          });
          result.failedCount++;
        }
      }

      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Map database row to License model
   */
  private mapRowToLicense(row: any): License {
    return new License({
      id: row.id,
      activationCodeId: row.activation_code_id,
      deviceFingerprint: row.device_fingerprint,
      status: row.status,
      activatedAt: new Date(row.activated_at),
      lastValidatedAt: new Date(row.last_validated_at),
      expiresAt: row.expires_at ? new Date(row.expires_at) : undefined,
      permissions: Array.isArray(row.permissions) ? row.permissions : JSON.parse(row.permissions || '[]')
    });
  }
}

export const licenseRepository = new LicenseRepository();
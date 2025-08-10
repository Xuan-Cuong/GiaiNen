import { databaseService } from '../services/database.service';
import { ActivationCode } from '../../../shared/src/models/activation-code';
import { CreateActivationCodeRequest } from '../../../shared/src/types/activation-code';

export interface ActivationCodeFilters {
  customerId?: string;
  productId?: string;
  status?: 'active' | 'used' | 'revoked';
  search?: string;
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

export class ActivationCodeRepository {
  /**
   * Create a new activation code
   */
  async create(request: CreateActivationCodeRequest): Promise<ActivationCode> {
    const code = ActivationCode.generateActivationCode();
    const now = new Date();
    
    const activationCode = new ActivationCode({
      code,
      customerId: request.customerId,
      productId: request.productId,
      status: 'active',
      createdAt: now,
      expiresAt: request.expiresAt
    });

    const query = `
      INSERT INTO activation_codes (id, code, customer_id, product_id, status, created_at, expires_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;

    const values = [
      activationCode.id,
      activationCode.code,
      activationCode.customerId,
      activationCode.productId,
      activationCode.status,
      activationCode.createdAt,
      activationCode.expiresAt
    ];

    try {
      const result = await databaseService.query(query, values);
      return this.mapRowToActivationCode(result.rows[0]);
    } catch (error) {
      if (error instanceof Error && error.message.includes('duplicate key')) {
        // Retry with a new code if there's a collision (very unlikely)
        return this.create(request);
      }
      throw error;
    }
  }

  /**
   * Find activation codes with pagination and filtering
   */
  async findMany(
    filters: ActivationCodeFilters = {},
    pagination: PaginationOptions = { page: 1, limit: 20 }
  ): Promise<PaginatedResult<ActivationCode>> {
    const offset = (pagination.page - 1) * pagination.limit;
    
    let whereClause = 'WHERE 1=1';
    const queryParams: any[] = [];
    let paramIndex = 1;

    // Build WHERE clause based on filters
    if (filters.customerId) {
      whereClause += ` AND customer_id = $${paramIndex}`;
      queryParams.push(filters.customerId);
      paramIndex++;
    }

    if (filters.productId) {
      whereClause += ` AND product_id = $${paramIndex}`;
      queryParams.push(filters.productId);
      paramIndex++;
    }

    if (filters.status) {
      whereClause += ` AND status = $${paramIndex}`;
      queryParams.push(filters.status);
      paramIndex++;
    }

    if (filters.search) {
      whereClause += ` AND (code ILIKE $${paramIndex} OR id::text ILIKE $${paramIndex})`;
      queryParams.push(`%${filters.search}%`);
      paramIndex++;
    }

    // Count query
    const countQuery = `
      SELECT COUNT(*) as total
      FROM activation_codes
      ${whereClause}
    `;

    // Data query
    const dataQuery = `
      SELECT *
      FROM activation_codes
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
      
      const data = dataResult.rows.map(row => this.mapRowToActivationCode(row));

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
   * Find activation code by ID
   */
  async findById(id: string): Promise<ActivationCode | null> {
    const query = 'SELECT * FROM activation_codes WHERE id = $1';
    
    try {
      const result = await databaseService.query(query, [id]);
      
      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToActivationCode(result.rows[0]);
    } catch (error) {
      throw error;
    }
  }

  /**
   * Find activation code by code
   */
  async findByCode(code: string): Promise<ActivationCode | null> {
    const query = 'SELECT * FROM activation_codes WHERE code = $1';
    
    try {
      const result = await databaseService.query(query, [code]);
      
      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToActivationCode(result.rows[0]);
    } catch (error) {
      throw error;
    }
  }

  /**
   * Update activation code status
   */
  async updateStatus(id: string, status: 'active' | 'used' | 'revoked', usedAt?: Date): Promise<ActivationCode | null> {
    const query = `
      UPDATE activation_codes 
      SET status = $1, used_at = $2, updated_at = CURRENT_TIMESTAMP
      WHERE id = $3
      RETURNING *
    `;

    try {
      const result = await databaseService.query(query, [status, usedAt, id]);
      
      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToActivationCode(result.rows[0]);
    } catch (error) {
      throw error;
    }
  }

  /**
   * Delete activation code
   */
  async delete(id: string): Promise<boolean> {
    const query = 'DELETE FROM activation_codes WHERE id = $1';
    
    try {
      const result = await databaseService.query(query, [id]);
      return (result.rowCount ?? 0) > 0;
    } catch (error) {
      throw error;
    }
  }

  /**
   * Map database row to ActivationCode model
   */
  private mapRowToActivationCode(row: any): ActivationCode {
    return new ActivationCode({
      id: row.id,
      code: row.code,
      customerId: row.customer_id,
      productId: row.product_id,
      status: row.status,
      createdAt: new Date(row.created_at),
      usedAt: row.used_at ? new Date(row.used_at) : undefined,
      expiresAt: row.expires_at ? new Date(row.expires_at) : undefined
    });
  }
}

export const activationCodeRepository = new ActivationCodeRepository();
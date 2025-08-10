import { executeQuery } from '../config/database';

export interface LicenseUsageStats {
  totalLicenses: number;
  activeLicenses: number;
  expiredLicenses: number;
  revokedLicenses: number;
  activationsToday: number;
  activationsThisWeek: number;
  activationsThisMonth: number;
}

export interface ActivationActivity {
  id: string;
  activationCodeId: string;
  deviceFingerprint: string;
  activatedAt: Date;
  productName: string;
  status: string;
  isRecentActivity?: boolean;
}

export interface SuspiciousActivity {
  type: 'multiple_devices' | 'rapid_activations' | 'expired_code_usage' | 'unusual_pattern';
  description: string;
  severity: 'low' | 'medium' | 'high';
  timestamp: Date;
  details: any;
}

export interface TimeSeriesData {
  date: string;
  activations: number;
  validations: number;
}

export class AnalyticsRepository {
  /**
   * Get license usage statistics
   */
  async getLicenseUsageStats(): Promise<LicenseUsageStats> {
    const queries = {
      total: 'SELECT COUNT(*) as count FROM licenses',
      active: 'SELECT COUNT(*) as count FROM licenses WHERE status = \'active\' AND (expires_at IS NULL OR expires_at > NOW())',
      expired: 'SELECT COUNT(*) as count FROM licenses WHERE expires_at IS NOT NULL AND expires_at <= NOW()',
      revoked: 'SELECT COUNT(*) as count FROM licenses WHERE status = \'revoked\'',
      today: 'SELECT COUNT(*) as count FROM licenses WHERE DATE(activated_at) = CURRENT_DATE',
      thisWeek: 'SELECT COUNT(*) as count FROM licenses WHERE activated_at >= DATE_TRUNC(\'week\', CURRENT_DATE)',
      thisMonth: 'SELECT COUNT(*) as count FROM licenses WHERE activated_at >= DATE_TRUNC(\'month\', CURRENT_DATE)'
    };

    try {
      const results = await Promise.all([
        executeQuery(queries.total),
        executeQuery(queries.active),
        executeQuery(queries.expired),
        executeQuery(queries.revoked),
        executeQuery(queries.today),
        executeQuery(queries.thisWeek),
        executeQuery(queries.thisMonth)
      ]);

      return {
        totalLicenses: parseInt(results[0].rows[0].count),
        activeLicenses: parseInt(results[1].rows[0].count),
        expiredLicenses: parseInt(results[2].rows[0].count),
        revokedLicenses: parseInt(results[3].rows[0].count),
        activationsToday: parseInt(results[4].rows[0].count),
        activationsThisWeek: parseInt(results[5].rows[0].count),
        activationsThisMonth: parseInt(results[6].rows[0].count)
      };
    } catch (error) {
      throw error;
    }
  }

  /**
   * Get recent activation activities
   */
  async getRecentActivations(limit: number = 50): Promise<ActivationActivity[]> {
    const query = `
      SELECT 
        l.id,
        l.activation_code_id,
        l.device_fingerprint,
        l.activated_at,
        l.status,
        p.name as product_name,
        CASE 
          WHEN l.activated_at >= NOW() - INTERVAL '1 hour' THEN true 
          ELSE false 
        END as is_recent_activity
      FROM licenses l
      JOIN activation_codes ac ON l.activation_code_id = ac.id
      JOIN products p ON ac.product_id = p.id
      ORDER BY l.activated_at DESC
      LIMIT $1
    `;

    try {
      const result = await executeQuery(query, [limit]);
      
      return result.rows.map((row: any) => ({
        id: row.id,
        activationCodeId: row.activation_code_id,
        deviceFingerprint: row.device_fingerprint,
        activatedAt: new Date(row.activated_at),
        productName: row.product_name,
        status: row.status,
        isRecentActivity: row.is_recent_activity
      }));
    } catch (error) {
      throw error;
    }
  }

  /**
   * Detect suspicious activities
   */
  async detectSuspiciousActivities(): Promise<SuspiciousActivity[]> {
    const activities: SuspiciousActivity[] = [];

    try {
      // Check for multiple devices using same activation code
      const multipleDevicesQuery = `
        SELECT 
          ac.code,
          COUNT(DISTINCT l.device_fingerprint) as device_count,
          p.name as product_name,
          MAX(l.activated_at) as latest_activation
        FROM licenses l
        JOIN activation_codes ac ON l.activation_code_id = ac.id
        JOIN products p ON ac.product_id = p.id
        GROUP BY ac.code, p.name
        HAVING COUNT(DISTINCT l.device_fingerprint) > 1
        ORDER BY device_count DESC
      `;

      const multipleDevicesResult = await executeQuery(multipleDevicesQuery);
      
      for (const row of multipleDevicesResult.rows) {
        activities.push({
          type: 'multiple_devices',
          description: `Activation code used on ${row.device_count} different devices for product ${row.product_name}`,
          severity: row.device_count > 3 ? 'high' : 'medium',
          timestamp: new Date(row.latest_activation),
          details: {
            activationCode: row.code,
            deviceCount: row.device_count,
            productName: row.product_name
          }
        });
      }

      // Check for rapid activations from same device
      const rapidActivationsQuery = `
        SELECT 
          device_fingerprint,
          COUNT(*) as activation_count,
          MIN(activated_at) as first_activation,
          MAX(activated_at) as last_activation
        FROM licenses
        WHERE activated_at >= NOW() - INTERVAL '1 hour'
        GROUP BY device_fingerprint
        HAVING COUNT(*) > 5
        ORDER BY activation_count DESC
      `;

      const rapidActivationsResult = await executeQuery(rapidActivationsQuery);
      
      for (const row of rapidActivationsResult.rows) {
        activities.push({
          type: 'rapid_activations',
          description: `${row.activation_count} activations from same device within 1 hour`,
          severity: row.activation_count > 10 ? 'high' : 'medium',
          timestamp: new Date(row.last_activation),
          details: {
            deviceFingerprint: row.device_fingerprint,
            activationCount: row.activation_count,
            timeSpan: '1 hour'
          }
        });
      }

      return activities.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
    } catch (error) {
      throw error;
    }
  }

  /**
   * Get time series data for activations and validations
   */
  async getTimeSeriesData(days: number = 30): Promise<TimeSeriesData[]> {
    const query = `
      WITH date_series AS (
        SELECT generate_series(
          CURRENT_DATE - INTERVAL '${days} days',
          CURRENT_DATE,
          '1 day'::interval
        )::date as date
      ),
      activation_data AS (
        SELECT 
          DATE(activated_at) as date,
          COUNT(*) as activations
        FROM licenses
        WHERE activated_at >= CURRENT_DATE - INTERVAL '${days} days'
        GROUP BY DATE(activated_at)
      ),
      validation_data AS (
        SELECT 
          DATE(last_validated_at) as date,
          COUNT(*) as validations
        FROM licenses
        WHERE last_validated_at >= CURRENT_DATE - INTERVAL '${days} days'
        AND last_validated_at != activated_at
        GROUP BY DATE(last_validated_at)
      )
      SELECT 
        ds.date::text,
        COALESCE(ad.activations, 0) as activations,
        COALESCE(vd.validations, 0) as validations
      FROM date_series ds
      LEFT JOIN activation_data ad ON ds.date = ad.date
      LEFT JOIN validation_data vd ON ds.date = vd.date
      ORDER BY ds.date
    `;

    try {
      const result = await executeQuery(query);
      
      return result.rows.map((row: any) => ({
        date: row.date,
        activations: parseInt(row.activations),
        validations: parseInt(row.validations)
      }));
    } catch (error) {
      throw error;
    }
  }
}

export const analyticsRepository = new AnalyticsRepository();
import { Pool, PoolClient, QueryResult } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

export interface DatabaseConfig {
  host?: string;
  port?: number;
  database?: string;
  user?: string;
  password?: string;
  connectionString?: string;
  ssl?: boolean | { rejectUnauthorized: boolean };
  max?: number;
  idleTimeoutMillis?: number;
  connectionTimeoutMillis?: number;
}

// Hàm parse DATABASE_URL
const parseDatabaseUrl = (url: string) => {
  const urlObj = new URL(url);
  return {
    host: urlObj.hostname,
    port: parseInt(urlObj.port) || 5432,
    database: urlObj.pathname.slice(1), // Remove leading slash
    user: urlObj.username,
    password: urlObj.password,
    ssl: urlObj.searchParams.get('sslmode') === 'require' ? { rejectUnauthorized: false } : false
  };
};

// Cấu hình database với ưu tiên DATABASE_URL
export const databaseConfig: DatabaseConfig = (() => {
  if (process.env.DATABASE_URL) {
    // Sử dụng DATABASE_URL nếu có
    return {
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_URL.includes('sslmode=require') ? { rejectUnauthorized: false } : false,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000, // Tăng timeout cho cloud database
    };
  } else {
    // Fallback về các biến riêng lẻ
    return {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432'),
      database: process.env.DB_NAME || 'license_system',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'password',
      ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    };
  }
})();

let pool: Pool | null = null;

export const createDatabasePool = (): Pool => {
  if (!pool) {
    pool = new Pool(databaseConfig);
    
    // Handle pool errors
    pool.on('error', (err) => {
      console.error('Unexpected error on idle client', err);
      process.exit(-1);
    });

    // Handle pool connection events
    pool.on('connect', (client) => {
      console.log('New client connected to database');
    });

    pool.on('remove', (client) => {
      console.log('Client removed from pool');
    });
  }
  
  return pool;
};

export const getDatabasePool = (): Pool => {
  if (!pool) {
    throw new Error('Database pool not initialized. Call createDatabasePool() first.');
  }
  return pool;
};

export const closeDatabasePool = async (): Promise<void> => {
  if (pool) {
    await pool.end();
    pool = null;
    console.log('Database pool closed');
  }
};

export const testDatabaseConnection = async (): Promise<boolean> => {
  try {
    const pool = getDatabasePool();
    const client = await pool.connect();
    const result = await client.query('SELECT NOW()');
    client.release();
    console.log('Database connection test successful:', result.rows[0]);
    return true;
  } catch (error) {
    console.error('Database connection test failed:', error);
    return false;
  }
};

export const executeQuery = async (
  text: string, 
  params?: any[]
): Promise<QueryResult> => {
  const pool = getDatabasePool();
  const client = await pool.connect();
  
  try {
    const result = await client.query(text, params);
    return result;
  } catch (error) {
    console.error('Query execution error:', error);
    throw error;
  } finally {
    client.release();
  }
};

export const executeTransaction = async (
  queries: Array<{ text: string; params?: any[] }>
): Promise<QueryResult[]> => {
  const pool = getDatabasePool();
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    const results: QueryResult[] = [];
    
    for (const query of queries) {
      const result = await client.query(query.text, query.params);
      results.push(result);
    }
    
    await client.query('COMMIT');
    return results;
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Transaction error:', error);
    throw error;
  } finally {
    client.release();
  }
};
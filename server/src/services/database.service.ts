import { 
  createDatabasePool, 
  getDatabasePool, 
  closeDatabasePool, 
  testDatabaseConnection,
  executeQuery,
  executeTransaction 
} from '../config/database';
import { migrationRunner } from '../utils/migration-runner';

export class DatabaseService {
  private static instance: DatabaseService;
  private isInitialized = false;

  private constructor() {}

  static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  /**
   * Initialize database connection and run migrations
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      console.log('Database already initialized');
      return;
    }

    try {
      console.log('Initializing database connection...');
      
      // Create connection pool
      createDatabasePool();
      
      // Test connection
      const isConnected = await testDatabaseConnection();
      if (!isConnected) {
        throw new Error('Failed to connect to database');
      }
      
      // Run migrations
      console.log('Running database migrations...');
      await migrationRunner.runMigrations();
      
      this.isInitialized = true;
      console.log('✅ Database initialized successfully');
      
    } catch (error) {
      console.error('❌ Database initialization failed:', error);
      throw error;
    }
  }

  /**
   * Check if database is initialized
   */
  isReady(): boolean {
    return this.isInitialized;
  }

  /**
   * Get database pool (throws if not initialized)
   */
  getPool() {
    if (!this.isInitialized) {
      throw new Error('Database not initialized. Call initialize() first.');
    }
    return getDatabasePool();
  }

  /**
   * Execute a query with error handling
   */
  async query(text: string, params?: any[]) {
    if (!this.isInitialized) {
      throw new Error('Database not initialized');
    }
    
    try {
      return await executeQuery(text, params);
    } catch (error) {
      console.error('Database query error:', { text, params, error });
      throw error;
    }
  }

  /**
   * Execute multiple queries in a transaction
   */
  async transaction(queries: Array<{ text: string; params?: any[] }>) {
    if (!this.isInitialized) {
      throw new Error('Database not initialized');
    }
    
    try {
      return await executeTransaction(queries);
    } catch (error) {
      console.error('Database transaction error:', { queries, error });
      throw error;
    }
  }

  /**
   * Get a database client from the pool
   */
  async getClient() {
    if (!this.isInitialized) {
      throw new Error('Database not initialized');
    }
    
    const pool = this.getPool();
    return await pool.connect();
  }

  /**
   * Health check for database connection
   */
  async healthCheck(): Promise<{ status: 'healthy' | 'unhealthy'; message: string }> {
    try {
      if (!this.isInitialized) {
        return { status: 'unhealthy', message: 'Database not initialized' };
      }
      
      const isConnected = await testDatabaseConnection();
      if (isConnected) {
        return { status: 'healthy', message: 'Database connection is healthy' };
      } else {
        return { status: 'unhealthy', message: 'Database connection failed' };
      }
    } catch (error) {
      return { 
        status: 'unhealthy', 
        message: `Database health check failed: ${error instanceof Error ? error.message : 'Unknown error'}` 
      };
    }
  }

  /**
   * Gracefully close database connections
   */
  async close(): Promise<void> {
    if (this.isInitialized) {
      await closeDatabasePool();
      this.isInitialized = false;
      console.log('Database connections closed');
    }
  }
}

// Export singleton instance
export const databaseService = DatabaseService.getInstance();
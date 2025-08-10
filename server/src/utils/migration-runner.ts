import fs from 'fs';
import path from 'path';
import { executeQuery, getDatabasePool } from '../config/database';

export interface Migration {
  id: string;
  filename: string;
  sql: string;
}

export class MigrationRunner {
  private migrationsPath: string;

  constructor(migrationsPath: string = path.join(__dirname, '../migrations')) {
    this.migrationsPath = migrationsPath;
  }

  /**
   * Create migrations tracking table if it doesn't exist
   */
  private async createMigrationsTable(): Promise<void> {
    const createTableQuery = `
      CREATE TABLE IF NOT EXISTS migrations (
        id SERIAL PRIMARY KEY,
        filename VARCHAR(255) UNIQUE NOT NULL,
        executed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `;
    
    await executeQuery(createTableQuery);
    console.log('Migrations table created or already exists');
  }

  /**
   * Get list of executed migrations from database
   */
  private async getExecutedMigrations(): Promise<string[]> {
    try {
      const result = await executeQuery('SELECT filename FROM migrations ORDER BY id');
      return result.rows.map(row => row.filename);
    } catch (error) {
      console.error('Error fetching executed migrations:', error);
      return [];
    }
  }

  /**
   * Get list of migration files from filesystem
   */
  private getMigrationFiles(): Migration[] {
    try {
      const files = fs.readdirSync(this.migrationsPath)
        .filter(file => file.endsWith('.sql'))
        .sort();

      return files.map(filename => {
        const filePath = path.join(this.migrationsPath, filename);
        const sql = fs.readFileSync(filePath, 'utf8');
        const id = filename.replace('.sql', '');
        
        return { id, filename, sql };
      });
    } catch (error) {
      console.error('Error reading migration files:', error);
      return [];
    }
  }

  /**
   * Execute a single migration
   */
  private async executeMigration(migration: Migration): Promise<void> {
    const pool = getDatabasePool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');
      
      // Execute the migration SQL
      await client.query(migration.sql);
      
      // Record the migration as executed
      await client.query(
        'INSERT INTO migrations (filename) VALUES ($1)',
        [migration.filename]
      );
      
      await client.query('COMMIT');
      console.log(`✓ Executed migration: ${migration.filename}`);
    } catch (error) {
      await client.query('ROLLBACK');
      console.error(`✗ Failed to execute migration ${migration.filename}:`, error);
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Run all pending migrations
   */
  async runMigrations(): Promise<void> {
    try {
      console.log('Starting database migrations...');
      
      // Create migrations table if it doesn't exist
      await this.createMigrationsTable();
      
      // Get executed migrations and available migration files
      const executedMigrations = await this.getExecutedMigrations();
      const migrationFiles = this.getMigrationFiles();
      
      // Filter out already executed migrations
      const pendingMigrations = migrationFiles.filter(
        migration => !executedMigrations.includes(migration.filename)
      );
      
      if (pendingMigrations.length === 0) {
        console.log('No pending migrations to execute');
        return;
      }
      
      console.log(`Found ${pendingMigrations.length} pending migrations`);
      
      // Execute pending migrations in order
      for (const migration of pendingMigrations) {
        await this.executeMigration(migration);
      }
      
      console.log('All migrations completed successfully');
    } catch (error) {
      console.error('Migration failed:', error);
      throw error;
    }
  }

  /**
   * Check migration status
   */
  async getMigrationStatus(): Promise<{
    executed: string[];
    pending: string[];
    total: number;
  }> {
    await this.createMigrationsTable();
    
    const executedMigrations = await this.getExecutedMigrations();
    const migrationFiles = this.getMigrationFiles();
    const pendingMigrations = migrationFiles
      .filter(migration => !executedMigrations.includes(migration.filename))
      .map(migration => migration.filename);
    
    return {
      executed: executedMigrations,
      pending: pendingMigrations,
      total: migrationFiles.length
    };
  }
}

// Export a default instance
export const migrationRunner = new MigrationRunner();
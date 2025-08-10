import fs from 'fs';
import path from 'path';
import { MigrationRunner } from '../utils/migration-runner';
import { executeQuery, getDatabasePool } from '../config/database';

// Mock dependencies
jest.mock('fs');
jest.mock('../config/database');

const mockFs = fs as jest.Mocked<typeof fs>;
const mockExecuteQuery = executeQuery as jest.MockedFunction<typeof executeQuery>;
const mockGetDatabasePool = getDatabasePool as jest.MockedFunction<typeof getDatabasePool>;

describe('MigrationRunner', () => {
  let migrationRunner: MigrationRunner;
  const mockMigrationsPath = '/mock/migrations';

  beforeEach(() => {
    jest.clearAllMocks();
    migrationRunner = new MigrationRunner(mockMigrationsPath);
    
    // Mock database pool and client
    const mockClient = {
      query: jest.fn(),
      release: jest.fn()
    };
    
    const mockPool = {
      connect: jest.fn().mockResolvedValue(mockClient)
    };
    
    mockGetDatabasePool.mockReturnValue(mockPool as any);
  });

  describe('getMigrationStatus', () => {
    it('should return correct migration status', async () => {
      // Mock file system
      mockFs.readdirSync.mockReturnValue([
        '001_create_customers_table.sql',
        '002_create_products_table.sql',
        '003_create_activation_codes_table.sql'
      ] as any);
      
      mockFs.readFileSync.mockReturnValue('CREATE TABLE test;');
      
      // Mock database queries
      mockExecuteQuery
        .mockResolvedValueOnce({ rows: [] } as any) // Create migrations table
        .mockResolvedValueOnce({ 
          rows: [{ filename: '001_create_customers_table.sql' }] 
        } as any); // Get executed migrations
      
      const status = await migrationRunner.getMigrationStatus();
      
      expect(status.total).toBe(3);
      expect(status.executed).toEqual(['001_create_customers_table.sql']);
      expect(status.pending).toEqual([
        '002_create_products_table.sql',
        '003_create_activation_codes_table.sql'
      ]);
    });

    it('should handle empty migrations directory', async () => {
      mockFs.readdirSync.mockReturnValue([] as any);
      mockExecuteQuery
        .mockResolvedValueOnce({ rows: [] } as any) // Create migrations table
        .mockResolvedValueOnce({ rows: [] } as any); // Get executed migrations
      
      const status = await migrationRunner.getMigrationStatus();
      
      expect(status.total).toBe(0);
      expect(status.executed).toEqual([]);
      expect(status.pending).toEqual([]);
    });
  });

  describe('runMigrations', () => {
    it('should run pending migrations successfully', async () => {
      // Mock file system
      mockFs.readdirSync.mockReturnValue([
        '001_create_customers_table.sql'
      ] as any);
      
      mockFs.readFileSync.mockReturnValue('CREATE TABLE customers;');
      
      // Mock database queries
      mockExecuteQuery
        .mockResolvedValueOnce({ rows: [] } as any) // Create migrations table
        .mockResolvedValueOnce({ rows: [] } as any); // Get executed migrations
      
      // Mock client for transaction
      const mockClient = {
        query: jest.fn()
          .mockResolvedValueOnce(undefined) // BEGIN
          .mockResolvedValueOnce(undefined) // Migration SQL
          .mockResolvedValueOnce(undefined) // Insert migration record
          .mockResolvedValueOnce(undefined), // COMMIT
        release: jest.fn()
      };
      
      const mockPool = {
        connect: jest.fn().mockResolvedValue(mockClient)
      };
      
      mockGetDatabasePool.mockReturnValue(mockPool as any);
      
      await migrationRunner.runMigrations();
      
      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.query).toHaveBeenCalledWith('CREATE TABLE customers;');
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
    });

    it('should handle no pending migrations', async () => {
      mockFs.readdirSync.mockReturnValue([
        '001_create_customers_table.sql'
      ] as any);
      
      mockFs.readFileSync.mockReturnValue('CREATE TABLE customers;');
      
      // Mock all migrations as executed
      mockExecuteQuery
        .mockResolvedValueOnce({ rows: [] } as any) // Create migrations table
        .mockResolvedValueOnce({ 
          rows: [{ filename: '001_create_customers_table.sql' }] 
        } as any); // Get executed migrations
      
      await migrationRunner.runMigrations();
      
      // Should not attempt to run any migrations
      expect(mockGetDatabasePool).toHaveBeenCalledTimes(0);
    });

    it('should rollback on migration failure', async () => {
      mockFs.readdirSync.mockReturnValue([
        '001_create_customers_table.sql'
      ] as any);
      
      mockFs.readFileSync.mockReturnValue('INVALID SQL;');
      
      mockExecuteQuery
        .mockResolvedValueOnce({ rows: [] } as any) // Create migrations table
        .mockResolvedValueOnce({ rows: [] } as any); // Get executed migrations
      
      // Mock client with failing migration
      const mockClient = {
        query: jest.fn()
          .mockResolvedValueOnce(undefined) // BEGIN
          .mockRejectedValueOnce(new Error('SQL Error')) // Migration SQL fails
          .mockResolvedValueOnce(undefined), // ROLLBACK
        release: jest.fn()
      };
      
      const mockPool = {
        connect: jest.fn().mockResolvedValue(mockClient)
      };
      
      mockGetDatabasePool.mockReturnValue(mockPool as any);
      
      await expect(migrationRunner.runMigrations()).rejects.toThrow('SQL Error');
      
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    });
  });
});
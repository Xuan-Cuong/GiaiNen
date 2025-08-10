#!/usr/bin/env ts-node

import { createDatabasePool, closeDatabasePool, testDatabaseConnection } from '../config/database';
import { migrationRunner } from '../utils/migration-runner';

async function runMigrations() {
  try {
    console.log('🚀 Starting database migration process...');
    
    // Initialize database pool
    createDatabasePool();
    
    // Test database connection
    const isConnected = await testDatabaseConnection();
    if (!isConnected) {
      console.error('❌ Database connection failed. Please check your database configuration.');
      process.exit(1);
    }
    
    // Get migration status
    const status = await migrationRunner.getMigrationStatus();
    console.log(`📊 Migration Status:`);
    console.log(`   Total migrations: ${status.total}`);
    console.log(`   Executed: ${status.executed.length}`);
    console.log(`   Pending: ${status.pending.length}`);
    
    if (status.pending.length > 0) {
      console.log(`\n📋 Pending migrations:`);
      status.pending.forEach(migration => console.log(`   - ${migration}`));
    }
    
    // Run migrations
    await migrationRunner.runMigrations();
    
    console.log('✅ Database migration completed successfully!');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await closeDatabasePool();
  }
}

// Handle command line arguments
const args = process.argv.slice(2);
const command = args[0];

switch (command) {
  case 'status':
    (async () => {
      try {
        createDatabasePool();
        const status = await migrationRunner.getMigrationStatus();
        console.log('Migration Status:');
        console.log(`  Total: ${status.total}`);
        console.log(`  Executed: ${status.executed.length}`);
        console.log(`  Pending: ${status.pending.length}`);
        
        if (status.executed.length > 0) {
          console.log('\nExecuted migrations:');
          status.executed.forEach(migration => console.log(`  ✓ ${migration}`));
        }
        
        if (status.pending.length > 0) {
          console.log('\nPending migrations:');
          status.pending.forEach(migration => console.log(`  - ${migration}`));
        }
      } catch (error) {
        console.error('Error checking migration status:', error);
        process.exit(1);
      } finally {
        await closeDatabasePool();
      }
    })();
    break;
    
  case 'run':
  default:
    runMigrations();
    break;
}
#!/usr/bin/env node

// Script test kết nối Neon database
const { Pool } = require('pg');
require('dotenv').config();

const testNeonConnection = async () => {
  console.log('🔍 Testing Neon database connection...');
  
  const config = process.env.DATABASE_URL ? {
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  } : {
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false
  };

  console.log('📋 Connection config:');
  if (process.env.DATABASE_URL) {
    console.log('   Using DATABASE_URL');
    console.log('   SSL: enabled');
  } else {
    console.log(`   Host: ${config.host}`);
    console.log(`   Port: ${config.port}`);
    console.log(`   Database: ${config.database}`);
    console.log(`   User: ${config.user}`);
    console.log(`   SSL: ${config.ssl ? 'enabled' : 'disabled'}`);
  }

  const pool = new Pool(config);

  try {
    // Test basic connection
    console.log('\n🔌 Testing basic connection...');
    const client = await pool.connect();
    console.log('✅ Connected successfully!');

    // Test query
    console.log('📊 Testing query...');
    const result = await client.query('SELECT NOW() as current_time, version() as pg_version');
    console.log('✅ Query successful!');
    console.log(`   Current time: ${result.rows[0].current_time}`);
    console.log(`   PostgreSQL version: ${result.rows[0].pg_version.split(' ')[0]}`);

    // Test database info
    console.log('\n📋 Database information:');
    const dbInfo = await client.query(`
      SELECT 
        current_database() as database_name,
        current_user as current_user,
        inet_server_addr() as server_ip,
        inet_server_port() as server_port
    `);
    
    console.log(`   Database: ${dbInfo.rows[0].database_name}`);
    console.log(`   User: ${dbInfo.rows[0].current_user}`);
    console.log(`   Server: ${dbInfo.rows[0].server_ip}:${dbInfo.rows[0].server_port}`);

    // Test permissions
    console.log('\n🔐 Testing permissions...');
    try {
      await client.query('CREATE TABLE IF NOT EXISTS test_connection (id SERIAL PRIMARY KEY, created_at TIMESTAMP DEFAULT NOW())');
      await client.query('INSERT INTO test_connection DEFAULT VALUES');
      const testResult = await client.query('SELECT COUNT(*) as count FROM test_connection');
      await client.query('DROP TABLE test_connection');
      console.log('✅ Create/Insert/Drop permissions: OK');
    } catch (permError) {
      console.log('⚠️  Limited permissions detected:', permError.message);
    }

    client.release();
    console.log('\n🎉 Neon database connection test completed successfully!');
    
  } catch (error) {
    console.error('\n❌ Connection test failed:');
    console.error('   Error:', error.message);
    console.error('   Code:', error.code);
    
    if (error.code === 'ENOTFOUND') {
      console.error('\n💡 Suggestions:');
      console.error('   - Check your internet connection');
      console.error('   - Verify the database host URL');
    } else if (error.code === '28P01') {
      console.error('\n💡 Suggestions:');
      console.error('   - Check your database credentials');
      console.error('   - Verify the username and password');
    } else if (error.code === '3D000') {
      console.error('\n💡 Suggestions:');
      console.error('   - Check if the database name is correct');
    }
    
    process.exit(1);
  } finally {
    await pool.end();
  }
};

// Chạy test
testNeonConnection().catch(console.error);
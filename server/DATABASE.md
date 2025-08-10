# Database Setup Guide

This document explains how to set up and manage the database for the Content Licensing Server.

## Prerequisites

- PostgreSQL 12+ installed and running
- Node.js and npm installed
- Environment variables configured (see `.env.example`)

## Database Configuration

1. **Create Database**
   ```sql
   CREATE DATABASE content_licensing;
   ```

2. **Configure Environment Variables**
   Copy `.env.example` to `.env` and update the database connection settings:
   ```bash
   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=content_licensing
   DB_USER=postgres
   DB_PASSWORD=your_password
   ```

## Migration Management

### Running Migrations

To run all pending migrations:
```bash
npm run migrate
```

To check migration status:
```bash
npm run migrate:status
```

### Migration Files

Migration files are located in `src/migrations/` and follow the naming convention:
- `001_create_customers_table.sql`
- `002_create_products_table.sql`
- `003_create_activation_codes_table.sql`
- `004_create_licenses_table.sql`

### Database Schema

The system creates the following tables:

#### customers
- `id` (UUID, Primary Key)
- `email` (VARCHAR, Unique)
- `name` (VARCHAR)
- `created_at` (TIMESTAMP)
- `updated_at` (TIMESTAMP)

#### products
- `id` (UUID, Primary Key)
- `name` (VARCHAR)
- `version` (VARCHAR)
- `content_type` (ENUM: 'application', 'media', 'document')
- `protection_level` (ENUM: 'basic', 'advanced')
- `license_template` (JSONB)
- `created_at` (TIMESTAMP)
- `updated_at` (TIMESTAMP)

#### activation_codes
- `id` (UUID, Primary Key)
- `code` (VARCHAR, Unique)
- `customer_id` (UUID, Foreign Key → customers.id)
- `product_id` (UUID, Foreign Key → products.id)
- `status` (ENUM: 'active', 'used', 'revoked')
- `created_at` (TIMESTAMP)
- `used_at` (TIMESTAMP)
- `expires_at` (TIMESTAMP)
- `updated_at` (TIMESTAMP)

#### licenses
- `id` (UUID, Primary Key)
- `activation_code_id` (UUID, Foreign Key → activation_codes.id)
- `device_fingerprint` (VARCHAR)
- `status` (ENUM: 'active', 'expired', 'revoked')
- `permissions` (JSONB)
- `activated_at` (TIMESTAMP)
- `last_validated_at` (TIMESTAMP)
- `expires_at` (TIMESTAMP)
- `created_at` (TIMESTAMP)
- `updated_at` (TIMESTAMP)

## Database Connection Features

### Connection Pool
- Maximum 20 concurrent connections
- 30-second idle timeout
- 2-second connection timeout
- Automatic error handling and reconnection

### Transaction Support
- ACID compliance
- Automatic rollback on errors
- Support for multi-query transactions

### Health Monitoring
- Built-in health check endpoint: `GET /health`
- Connection status monitoring
- Automatic error logging

## Development

### Running Tests
```bash
npm test
```

### Starting the Server
```bash
npm run dev
```

The server will automatically:
1. Initialize the database connection pool
2. Run pending migrations
3. Start the Express server
4. Provide health check endpoint

### Manual Database Operations

You can use the database service directly in your code:

```typescript
import { databaseService } from './services/database.service';

// Execute a query
const result = await databaseService.query(
  'SELECT * FROM customers WHERE email = $1',
  ['user@example.com']
);

// Execute a transaction
const results = await databaseService.transaction([
  { text: 'INSERT INTO customers (email, name) VALUES ($1, $2)', params: ['user@example.com', 'John Doe'] },
  { text: 'INSERT INTO activation_codes (code, customer_id, product_id) VALUES ($1, $2, $3)', params: ['ABC123', customerId, productId] }
]);
```

## Troubleshooting

### Common Issues

1. **Connection Refused**
   - Ensure PostgreSQL is running
   - Check host and port configuration
   - Verify firewall settings

2. **Authentication Failed**
   - Check username and password
   - Verify user permissions
   - Ensure database exists

3. **Migration Errors**
   - Check PostgreSQL version compatibility
   - Verify database permissions
   - Review migration SQL syntax

### Logs

The system provides detailed logging for:
- Connection events
- Migration execution
- Query errors
- Health check results

Check the console output for diagnostic information.
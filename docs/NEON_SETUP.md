# Hướng Dẫn Sử Dụng Neon Database

## Giới Thiệu

Neon là một serverless PostgreSQL database service, rất phù hợp cho development và production. Hệ thống Content Licensing đã được cấu hình để hỗ trợ Neon database.

## Cấu Hình

### 1. Lấy Connection String từ Neon

1. Đăng nhập vào [Neon Console](https://console.neon.tech)
2. Chọn project của bạn
3. Vào tab "Connection Details"
4. Copy "Connection string"

### 2. Cập Nhật File .env

Thêm DATABASE_URL vào file `.env`:

```bash
DATABASE_URL="postgresql://username:password@host/database?sslmode=require"
```

### 3. Test Kết Nối

```bash
# Test kết nối database
npm run test:db
```

## Ưu Điểm Của Neon

### ✅ Serverless
- Tự động scale theo nhu cầu
- Chỉ trả tiền khi sử dụng
- Không cần quản lý server

### ✅ Branching
- Tạo branch database cho development
- Merge changes giống như Git
- Isolated testing environments

### ✅ Point-in-Time Recovery
- Backup tự động
- Restore về bất kỳ thời điểm nào
- Data protection tốt

### ✅ Connection Pooling
- Built-in connection pooling
- Tối ưu performance
- Giảm connection overhead

## Cấu Hình Cho Các Môi Trường

### Development
```bash
# .env
DATABASE_URL="postgresql://user:pass@host/dev_db?sslmode=require"
NODE_ENV=development
```

### Staging
```bash
# .env.staging
DATABASE_URL="postgresql://user:pass@host/staging_db?sslmode=require"
NODE_ENV=staging
```

### Production
```bash
# .env.production
DATABASE_URL="postgresql://user:pass@host/prod_db?sslmode=require"
NODE_ENV=production
```

## Migration với Neon

### Chạy Migrations

```bash
# Chạy tất cả migrations
npm run migrate

# Kiểm tra trạng thái migrations
npm run migrate:status
```

### Tạo Migration Mới

1. Tạo file SQL trong `server/src/migrations/`
2. Đặt tên theo format: `XXX_description.sql`
3. Viết SQL commands
4. Chạy migration

Ví dụ:
```sql
-- 005_add_user_preferences.sql
CREATE TABLE user_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES customers(id),
    preferences JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

## Best Practices

### 1. Connection Management
```typescript
// Sử dụng connection pooling
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 20, // Maximum connections
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
});
```

### 2. Error Handling
```typescript
try {
  const result = await pool.query('SELECT * FROM customers');
  return result.rows;
} catch (error) {
  if (error.code === '23505') {
    // Unique constraint violation
    throw new Error('Email already exists');
  }
  throw error;
}
```

### 3. Transactions
```typescript
const client = await pool.connect();
try {
  await client.query('BEGIN');
  await client.query('INSERT INTO customers ...');
  await client.query('INSERT INTO licenses ...');
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  client.release();
}
```

## Monitoring và Performance

### 1. Query Performance
```sql
-- Kiểm tra slow queries
SELECT query, mean_time, calls 
FROM pg_stat_statements 
ORDER BY mean_time DESC 
LIMIT 10;
```

### 2. Connection Monitoring
```sql
-- Kiểm tra active connections
SELECT count(*) as active_connections 
FROM pg_stat_activity 
WHERE state = 'active';
```

### 3. Database Size
```sql
-- Kiểm tra kích thước database
SELECT 
  pg_size_pretty(pg_database_size(current_database())) as db_size;
```

## Troubleshooting

### Lỗi Connection Timeout
```bash
# Tăng timeout trong config
connectionTimeoutMillis: 15000
```

### Lỗi SSL
```bash
# Đảm bảo SSL được cấu hình đúng
ssl: { rejectUnauthorized: false }
```

### Lỗi Too Many Connections
```bash
# Giảm max connections
max: 10
```

## Backup và Recovery

### Automatic Backups
Neon tự động backup database của bạn. Bạn có thể:
- Restore về bất kỳ thời điểm nào trong 7 ngày qua
- Tạo manual snapshots
- Clone database cho testing

### Manual Backup
```bash
# Export database
pg_dump $DATABASE_URL > backup.sql

# Import database
psql $DATABASE_URL < backup.sql
```

## Security

### 1. Connection Security
- Luôn sử dụng SSL/TLS
- Không hardcode credentials
- Sử dụng environment variables

### 2. Database Security
- Tạo user riêng cho application
- Giới hạn permissions
- Regular security updates

### 3. Network Security
- Whitelist IP addresses nếu cần
- Sử dụng VPN cho sensitive data
- Monitor access logs

## Support

### Neon Support
- [Neon Documentation](https://neon.tech/docs)
- [Neon Discord](https://discord.gg/92vNTzKDGp)
- [GitHub Issues](https://github.com/neondatabase/neon)

### Project Support
- Xem [TROUBLESHOOTING.md](TROUBLESHOOTING.md)
- Tạo issue trên GitHub
- Contact team qua email
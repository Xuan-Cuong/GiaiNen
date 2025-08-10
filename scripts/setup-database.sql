-- Script thiết lập database cho Content Licensing System
-- Chạy script này với quyền superuser của PostgreSQL

-- Tạo database
CREATE DATABASE license_system;

-- Tạo database cho testing
CREATE DATABASE license_system_test;

-- Tạo user (nếu chưa tồn tại)
DO
$do$
BEGIN
   IF NOT EXISTS (
      SELECT FROM pg_catalog.pg_roles
      WHERE  rolname = 'license_user') THEN

      CREATE ROLE license_user LOGIN PASSWORD '123456';
   END IF;
END
$do$;

-- Cấp quyền cho user
GRANT ALL PRIVILEGES ON DATABASE license_system TO license_user;
GRANT ALL PRIVILEGES ON DATABASE license_system_test TO license_user;

-- Kết nối đến database license_system
\c license_system;

-- Cấp quyền tạo schema
GRANT CREATE ON DATABASE license_system TO license_user;
ALTER USER license_user CREATEDB;

-- Tạo extension uuid-ossp nếu cần
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Kết nối đến database test
\c license_system_test;

-- Cấp quyền cho database test
GRANT CREATE ON DATABASE license_system_test TO license_user;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Thông báo hoàn thành
\echo 'Database setup completed successfully!'
\echo 'Database: license_system'
\echo 'Test Database: license_system_test'
\echo 'User: license_user'
\echo 'Password: 123456'
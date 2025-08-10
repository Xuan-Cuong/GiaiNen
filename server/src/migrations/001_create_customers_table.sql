-- Migration: Create customers table
-- Created: 2024-01-01
-- Description: Tạo bảng customers để lưu thông tin khách hàng

CREATE TABLE IF NOT EXISTS customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    company VARCHAR(255),
    phone VARCHAR(50),
    address TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    is_active BOOLEAN DEFAULT true
);

-- Tạo index cho email (thường xuyên query)
CREATE INDEX IF NOT EXISTS idx_customers_email ON customers(email);

-- Tạo index cho created_at (để sort)
CREATE INDEX IF NOT EXISTS idx_customers_created_at ON customers(created_at);

-- Tạo index cho is_active
CREATE INDEX IF NOT EXISTS idx_customers_active ON customers(is_active);

-- Thêm comment cho bảng
COMMENT ON TABLE customers IS 'Bảng lưu thông tin khách hàng sử dụng hệ thống licensing';
COMMENT ON COLUMN customers.id IS 'ID duy nhất của khách hàng (UUID)';
COMMENT ON COLUMN customers.email IS 'Email khách hàng (duy nhất)';
COMMENT ON COLUMN customers.name IS 'Tên khách hàng';
COMMENT ON COLUMN customers.company IS 'Tên công ty (tùy chọn)';
COMMENT ON COLUMN customers.is_active IS 'Trạng thái hoạt động của khách hàng';
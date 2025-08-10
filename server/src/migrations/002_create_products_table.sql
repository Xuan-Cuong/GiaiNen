-- Migration: Create products table
-- Description: Table to store product information and license templates

CREATE TYPE content_type_enum AS ENUM ('application', 'media', 'document');
CREATE TYPE protection_level_enum AS ENUM ('basic', 'advanced');

CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    version VARCHAR(50) NOT NULL,
    content_type content_type_enum NOT NULL,
    protection_level protection_level_enum NOT NULL DEFAULT 'basic',
    license_template JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);
CREATE INDEX IF NOT EXISTS idx_products_content_type ON products(content_type);

-- Create trigger to update updated_at timestamp
CREATE TRIGGER update_products_updated_at 
    BEFORE UPDATE ON products 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Add comments for table and columns
COMMENT ON TABLE products IS 'Bảng lưu thông tin sản phẩm và template license';
COMMENT ON COLUMN products.id IS 'ID duy nhất của sản phẩm (UUID)';
COMMENT ON COLUMN products.name IS 'Tên sản phẩm';
COMMENT ON COLUMN products.version IS 'Phiên bản sản phẩm';
COMMENT ON COLUMN products.content_type IS 'Loại nội dung (application, media, document)';
COMMENT ON COLUMN products.protection_level IS 'Mức độ bảo vệ (basic, advanced)';
COMMENT ON COLUMN products.license_template IS 'Template cấu hình license (JSON)';
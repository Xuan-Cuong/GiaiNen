-- Migration: Create activation_codes table
-- Description: Table to store activation codes and their status

CREATE TYPE activation_code_status_enum AS ENUM ('active', 'used', 'revoked');

CREATE TABLE IF NOT EXISTS activation_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(255) UNIQUE NOT NULL,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    status activation_code_status_enum NOT NULL DEFAULT 'active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    used_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE UNIQUE INDEX IF NOT EXISTS idx_activation_codes_code ON activation_codes(code);
CREATE INDEX IF NOT EXISTS idx_activation_codes_customer_id ON activation_codes(customer_id);
CREATE INDEX IF NOT EXISTS idx_activation_codes_product_id ON activation_codes(product_id);
CREATE INDEX IF NOT EXISTS idx_activation_codes_status ON activation_codes(status);
CREATE INDEX IF NOT EXISTS idx_activation_codes_expires_at ON activation_codes(expires_at);

-- Create trigger to update updated_at timestamp
CREATE TRIGGER update_activation_codes_updated_at 
    BEFORE UPDATE ON activation_codes 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Add comments for table and columns
COMMENT ON TABLE activation_codes IS 'Bảng lưu mã kích hoạt và trạng thái của chúng';
COMMENT ON COLUMN activation_codes.id IS 'ID duy nhất của mã kích hoạt (UUID)';
COMMENT ON COLUMN activation_codes.code IS 'Mã kích hoạt (format: XXXX-XXXX-XXXX-XXXX)';
COMMENT ON COLUMN activation_codes.customer_id IS 'ID khách hàng sở hữu mã kích hoạt';
COMMENT ON COLUMN activation_codes.product_id IS 'ID sản phẩm mà mã kích hoạt áp dụng';
COMMENT ON COLUMN activation_codes.status IS 'Trạng thái mã kích hoạt (active, used, revoked)';
COMMENT ON COLUMN activation_codes.used_at IS 'Thời điểm mã kích hoạt được sử dụng';
COMMENT ON COLUMN activation_codes.expires_at IS 'Thời điểm mã kích hoạt hết hạn';
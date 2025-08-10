-- Migration: Create licenses table
-- Description: Table to store license information and device fingerprints

CREATE TYPE license_status_enum AS ENUM ('active', 'expired', 'revoked');

CREATE TABLE IF NOT EXISTS licenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    activation_code_id UUID NOT NULL REFERENCES activation_codes(id) ON DELETE CASCADE,
    device_fingerprint VARCHAR(255) NOT NULL,
    status license_status_enum NOT NULL DEFAULT 'active',
    permissions JSONB NOT NULL DEFAULT '[]',
    activated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    last_validated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_licenses_activation_code_id ON licenses(activation_code_id);
CREATE INDEX IF NOT EXISTS idx_licenses_device_fingerprint ON licenses(device_fingerprint);
CREATE INDEX IF NOT EXISTS idx_licenses_status ON licenses(status);
CREATE INDEX IF NOT EXISTS idx_licenses_expires_at ON licenses(expires_at);
CREATE INDEX IF NOT EXISTS idx_licenses_last_validated_at ON licenses(last_validated_at);

-- Create unique constraint to prevent multiple licenses for same activation code and device
CREATE UNIQUE INDEX IF NOT EXISTS idx_licenses_unique_activation_device 
    ON licenses(activation_code_id, device_fingerprint);

-- Create trigger to update updated_at timestamp
CREATE TRIGGER update_licenses_updated_at 
    BEFORE UPDATE ON licenses 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Add comments for table and columns
COMMENT ON TABLE licenses IS 'Bảng lưu thông tin license và device fingerprint';
COMMENT ON COLUMN licenses.id IS 'ID duy nhất của license (UUID)';
COMMENT ON COLUMN licenses.activation_code_id IS 'ID mã kích hoạt được sử dụng để tạo license';
COMMENT ON COLUMN licenses.device_fingerprint IS 'Fingerprint của thiết bị được cấp license';
COMMENT ON COLUMN licenses.status IS 'Trạng thái license (active, expired, revoked)';
COMMENT ON COLUMN licenses.permissions IS 'Quyền hạn của license (JSON array)';
COMMENT ON COLUMN licenses.activated_at IS 'Thời điểm license được kích hoạt';
COMMENT ON COLUMN licenses.last_validated_at IS 'Lần cuối license được validate';
COMMENT ON COLUMN licenses.expires_at IS 'Thời điểm license hết hạn';
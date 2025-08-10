-- Migration: Create utility functions
-- Created: 2024-01-01
-- Description: Tạo các function tiện ích cho database

-- Function để tự động cập nhật updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Function để tạo activation code
CREATE OR REPLACE FUNCTION generate_activation_code()
RETURNS TEXT AS $$
DECLARE
    code TEXT;
    chars TEXT := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    i INTEGER;
BEGIN
    code := '';
    FOR i IN 1..4 LOOP
        code := code || substr(chars, floor(random() * length(chars) + 1)::integer, 1);
    END LOOP;
    code := code || '-';
    FOR i IN 1..4 LOOP
        code := code || substr(chars, floor(random() * length(chars) + 1)::integer, 1);
    END LOOP;
    code := code || '-';
    FOR i IN 1..4 LOOP
        code := code || substr(chars, floor(random() * length(chars) + 1)::integer, 1);
    END LOOP;
    code := code || '-';
    FOR i IN 1..4 LOOP
        code := code || substr(chars, floor(random() * length(chars) + 1)::integer, 1);
    END LOOP;
    
    RETURN code;
END;
$$ language 'plpgsql';

-- Function để kiểm tra license có hợp lệ không
CREATE OR REPLACE FUNCTION is_license_valid(license_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    license_record RECORD;
BEGIN
    SELECT * INTO license_record 
    FROM licenses 
    WHERE id = license_id 
    AND is_active = true 
    AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP);
    
    RETURN FOUND;
END;
$$ language 'plpgsql';

-- Function để tạo device fingerprint hash
CREATE OR REPLACE FUNCTION hash_device_fingerprint(fingerprint TEXT)
RETURNS TEXT AS $$
BEGIN
    RETURN encode(digest(fingerprint, 'sha256'), 'hex');
END;
$$ language 'plpgsql';

-- Comment cho các functions
COMMENT ON FUNCTION update_updated_at_column() IS 'Tự động cập nhật updated_at timestamp khi record được update';
COMMENT ON FUNCTION generate_activation_code() IS 'Tạo activation code ngẫu nhiên theo format XXXX-XXXX-XXXX-XXXX';
COMMENT ON FUNCTION is_license_valid(UUID) IS 'Kiểm tra license có hợp lệ và chưa hết hạn không';
COMMENT ON FUNCTION hash_device_fingerprint(TEXT) IS 'Tạo hash SHA256 cho device fingerprint';
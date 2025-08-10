#!/bin/bash

# Script thiết lập database cho Content Licensing System
# Chạy script này để tự động tạo database và user

echo "🚀 Thiết lập database cho Content Licensing System..."

# Kiểm tra PostgreSQL có đang chạy không
if ! pg_isready -q; then
    echo "❌ PostgreSQL không đang chạy. Vui lòng khởi động PostgreSQL trước."
    echo "Ubuntu/Debian: sudo systemctl start postgresql"
    echo "macOS: brew services start postgresql"
    echo "Windows: net start postgresql-x64-13"
    exit 1
fi

echo "✅ PostgreSQL đang chạy"

# Chạy script SQL để tạo database
echo "📝 Tạo database và user..."

# Thử với user postgres mặc định
if psql -U postgres -f scripts/setup-database.sql; then
    echo "✅ Database được tạo thành công với user postgres"
elif psql -f scripts/setup-database.sql; then
    echo "✅ Database được tạo thành công với user hiện tại"
else
    echo "❌ Không thể tạo database. Thử các cách sau:"
    echo "1. Chạy với user postgres: sudo -u postgres psql -f scripts/setup-database.sql"
    echo "2. Hoặc tạo database thủ công:"
    echo "   createdb license_system"
    echo "   createdb license_system_test"
    exit 1
fi

# Kiểm tra kết nối database
echo "🔍 Kiểm tra kết nối database..."

if psql -h localhost -U license_user -d license_system -c "SELECT 1;" > /dev/null 2>&1; then
    echo "✅ Kết nối database thành công"
else
    echo "⚠️  Không thể kết nối với user license_user"
    echo "Thử kết nối với user postgres để chạy migrations"
fi

echo "🎉 Thiết lập database hoàn tất!"
echo ""
echo "📋 Thông tin database:"
echo "   Database: license_system"
echo "   Test DB:  license_system_test"
echo "   Host:     localhost"
echo "   Port:     5432"
echo "   User:     license_user"
echo "   Password: 123456"
echo ""
echo "🔧 Bước tiếp theo:"
echo "   1. Chạy migrations: npm run migrate"
echo "   2. Khởi động server: npm run dev"
#!/bin/bash

# Script thiết lập hoàn chỉnh cho Content Licensing System

echo "🚀 Thiết lập Content Licensing System..."
echo "======================================"

# Kiểm tra Node.js
echo "🔍 Kiểm tra Node.js..."
if ! command -v node &> /dev/null; then
    echo "❌ Node.js chưa được cài đặt. Vui lòng cài đặt Node.js 16+ trước."
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 16 ]; then
    echo "❌ Node.js version $NODE_VERSION không được hỗ trợ. Cần Node.js 16+."
    exit 1
fi

echo "✅ Node.js $(node -v) - OK"

# Kiểm tra npm
if ! command -v npm &> /dev/null; then
    echo "❌ npm chưa được cài đặt."
    exit 1
fi

echo "✅ npm $(npm -v) - OK"

# Tạo thư mục logs
echo "📁 Tạo thư mục logs..."
mkdir -p logs
mkdir -p server/logs
mkdir -p uploads

# Cài đặt dependencies
echo "📦 Cài đặt dependencies..."
echo "Cài đặt root dependencies..."
npm install

echo "Cài đặt shared dependencies..."
cd shared && npm install && npm run build
cd ..

echo "Cài đặt server dependencies..."
cd server && npm install
cd ..

echo "Cài đặt client dependencies..."
cd client && npm install
cd ..

echo "Cài đặt integration-tests dependencies..."
cd integration-tests && npm install
cd ..

echo "✅ Dependencies đã được cài đặt"

# Thiết lập database
echo "🗄️  Thiết lập database..."
if command -v psql &> /dev/null; then
    chmod +x scripts/setup-database.sh
    ./scripts/setup-database.sh
else
    echo "⚠️  PostgreSQL chưa được cài đặt. Vui lòng:"
    echo "   1. Cài đặt PostgreSQL"
    echo "   2. Tạo database 'license_system'"
    echo "   3. Chạy: npm run migrate"
fi

# Kiểm tra Redis
echo "🔴 Kiểm tra Redis..."
if command -v redis-cli &> /dev/null; then
    if redis-cli ping > /dev/null 2>&1; then
        echo "✅ Redis đang chạy"
    else
        echo "⚠️  Redis chưa chạy. Khởi động Redis:"
        echo "   Ubuntu/Debian: sudo systemctl start redis-server"
        echo "   macOS: brew services start redis"
    fi
else
    echo "⚠️  Redis chưa được cài đặt. Vui lòng cài đặt Redis."
fi

# Build project
echo "🔨 Build project..."
npm run build

echo ""
echo "🎉 Thiết lập hoàn tất!"
echo "===================="
echo ""
echo "🔧 Các lệnh hữu ích:"
echo "   npm run dev          - Khởi động development server"
echo "   npm run docker:up    - Chạy với Docker"
echo "   npm test            - Chạy tests"
echo "   npm run migrate     - Chạy database migrations"
echo ""
echo "🌐 Sau khi khởi động:"
echo "   Server:    http://localhost:3000"
echo "   Dashboard: http://localhost:80"
echo "   Health:    http://localhost:3000/health"
echo ""
echo "📚 Tài liệu:"
echo "   README.md                    - Hướng dẫn chung"
echo "   docs/INTEGRATION_GUIDE.md    - Hướng dẫn tích hợp"
echo "   docs/TROUBLESHOOTING.md      - Xử lý sự cố"
echo ""
echo "🚀 Để bắt đầu: npm run dev"
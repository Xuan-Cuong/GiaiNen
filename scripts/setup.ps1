# Script thiết lập hoàn chỉnh cho Content Licensing System (Windows PowerShell)

Write-Host "🚀 Thiết lập Content Licensing System..." -ForegroundColor Green
Write-Host "======================================" -ForegroundColor Green

# Kiểm tra Node.js
Write-Host "🔍 Kiểm tra Node.js..." -ForegroundColor Blue
try {
    $nodeVersion = node -v
    $versionNumber = [int]($nodeVersion -replace 'v(\d+)\..*', '$1')
    
    if ($versionNumber -lt 16) {
        Write-Host "❌ Node.js version $nodeVersion không được hỗ trợ. Cần Node.js 16+." -ForegroundColor Red
        exit 1
    }
    
    Write-Host "✅ Node.js $nodeVersion - OK" -ForegroundColor Green
} catch {
    Write-Host "❌ Node.js chưa được cài đặt. Vui lòng cài đặt Node.js 16+ trước." -ForegroundColor Red
    exit 1
}

# Kiểm tra npm
try {
    $npmVersion = npm -v
    Write-Host "✅ npm $npmVersion - OK" -ForegroundColor Green
} catch {
    Write-Host "❌ npm chưa được cài đặt." -ForegroundColor Red
    exit 1
}

# Tạo thư mục logs
Write-Host "📁 Tạo thư mục logs..." -ForegroundColor Blue
New-Item -ItemType Directory -Path "logs" -Force | Out-Null
New-Item -ItemType Directory -Path "server/logs" -Force | Out-Null
New-Item -ItemType Directory -Path "uploads" -Force | Out-Null

# Cài đặt dependencies
Write-Host "📦 Cài đặt dependencies..." -ForegroundColor Blue

Write-Host "Cài đặt root dependencies..." -ForegroundColor Yellow
npm install

Write-Host "Cài đặt shared dependencies..." -ForegroundColor Yellow
Set-Location shared
npm install
npm run build
Set-Location ..

Write-Host "Cài đặt server dependencies..." -ForegroundColor Yellow
Set-Location server
npm install
Set-Location ..

Write-Host "Cài đặt client dependencies..." -ForegroundColor Yellow
Set-Location client
npm install
Set-Location ..

Write-Host "Cài đặt integration-tests dependencies..." -ForegroundColor Yellow
Set-Location integration-tests
npm install
Set-Location ..

Write-Host "✅ Dependencies đã được cài đặt" -ForegroundColor Green

# Thiết lập database
Write-Host "🗄️  Thiết lập database..." -ForegroundColor Blue
try {
    psql --version | Out-Null
    .\scripts\setup-database.ps1
} catch {
    Write-Host "⚠️  PostgreSQL chưa được cài đặt. Vui lòng:" -ForegroundColor Yellow
    Write-Host "   1. Cài đặt PostgreSQL" -ForegroundColor White
    Write-Host "   2. Tạo database 'license_system'" -ForegroundColor White
    Write-Host "   3. Chạy: npm run migrate" -ForegroundColor White
}

# Kiểm tra Redis
Write-Host "🔴 Kiểm tra Redis..." -ForegroundColor Blue
try {
    redis-cli ping | Out-Null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✅ Redis đang chạy" -ForegroundColor Green
    } else {
        Write-Host "⚠️  Redis chưa chạy. Khởi động Redis từ Services.msc" -ForegroundColor Yellow
    }
} catch {
    Write-Host "⚠️  Redis chưa được cài đặt. Vui lòng cài đặt Redis." -ForegroundColor Yellow
}

# Build project
Write-Host "🔨 Build project..." -ForegroundColor Blue
npm run build

Write-Host ""
Write-Host "🎉 Thiết lập hoàn tất!" -ForegroundColor Green
Write-Host "====================" -ForegroundColor Green
Write-Host ""
Write-Host "🔧 Các lệnh hữu ích:" -ForegroundColor Cyan
Write-Host "   npm run dev          - Khởi động development server" -ForegroundColor White
Write-Host "   npm run docker:up    - Chạy với Docker" -ForegroundColor White
Write-Host "   npm test            - Chạy tests" -ForegroundColor White
Write-Host "   npm run migrate     - Chạy database migrations" -ForegroundColor White
Write-Host ""
Write-Host "🌐 Sau khi khởi động:" -ForegroundColor Cyan
Write-Host "   Server:    http://localhost:3000" -ForegroundColor White
Write-Host "   Dashboard: http://localhost:80" -ForegroundColor White
Write-Host "   Health:    http://localhost:3000/health" -ForegroundColor White
Write-Host ""
Write-Host "📚 Tài liệu:" -ForegroundColor Cyan
Write-Host "   README.md                    - Hướng dẫn chung" -ForegroundColor White
Write-Host "   docs/INTEGRATION_GUIDE.md    - Hướng dẫn tích hợp" -ForegroundColor White
Write-Host "   docs/TROUBLESHOOTING.md      - Xử lý sự cố" -ForegroundColor White
Write-Host ""
Write-Host "🚀 Để bắt đầu: npm run dev" -ForegroundColor Green
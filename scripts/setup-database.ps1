# Script thiết lập database cho Content Licensing System (Windows PowerShell)

Write-Host "🚀 Thiết lập database cho Content Licensing System..." -ForegroundColor Green

# Kiểm tra PostgreSQL có đang chạy không
try {
    $pgStatus = pg_isready 2>$null
    if ($LASTEXITCODE -ne 0) {
        throw "PostgreSQL not running"
    }
    Write-Host "✅ PostgreSQL đang chạy" -ForegroundColor Green
} catch {
    Write-Host "❌ PostgreSQL không đang chạy. Vui lòng khởi động PostgreSQL trước." -ForegroundColor Red
    Write-Host "Windows: net start postgresql-x64-13" -ForegroundColor Yellow
    Write-Host "Hoặc khởi động từ Services.msc" -ForegroundColor Yellow
    exit 1
}

# Chạy script SQL để tạo database
Write-Host "📝 Tạo database và user..." -ForegroundColor Blue

try {
    # Thử với user postgres
    psql -U postgres -f scripts/setup-database.sql
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✅ Database được tạo thành công với user postgres" -ForegroundColor Green
    } else {
        throw "Failed with postgres user"
    }
} catch {
    try {
        # Thử với user hiện tại
        psql -f scripts/setup-database.sql
        if ($LASTEXITCODE -eq 0) {
            Write-Host "✅ Database được tạo thành công với user hiện tại" -ForegroundColor Green
        } else {
            throw "Failed with current user"
        }
    } catch {
        Write-Host "❌ Không thể tạo database. Thử các cách sau:" -ForegroundColor Red
        Write-Host "1. Chạy PowerShell as Administrator" -ForegroundColor Yellow
        Write-Host "2. Hoặc tạo database thủ công trong pgAdmin" -ForegroundColor Yellow
        Write-Host "3. Hoặc chạy: createdb license_system" -ForegroundColor Yellow
        exit 1
    }
}

# Kiểm tra kết nối database
Write-Host "🔍 Kiểm tra kết nối database..." -ForegroundColor Blue

try {
    psql -h localhost -U license_user -d license_system -c "SELECT 1;" > $null 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✅ Kết nối database thành công" -ForegroundColor Green
    } else {
        Write-Host "⚠️  Không thể kết nối với user license_user" -ForegroundColor Yellow
        Write-Host "Thử kết nối với user postgres để chạy migrations" -ForegroundColor Yellow
    }
} catch {
    Write-Host "⚠️  Lỗi khi kiểm tra kết nối database" -ForegroundColor Yellow
}

Write-Host "🎉 Thiết lập database hoàn tất!" -ForegroundColor Green
Write-Host ""
Write-Host "📋 Thông tin database:" -ForegroundColor Cyan
Write-Host "   Database: license_system" -ForegroundColor White
Write-Host "   Test DB:  license_system_test" -ForegroundColor White
Write-Host "   Host:     localhost" -ForegroundColor White
Write-Host "   Port:     5432" -ForegroundColor White
Write-Host "   User:     license_user" -ForegroundColor White
Write-Host "   Password: 123456" -ForegroundColor White
Write-Host ""
Write-Host "🔧 Bước tiếp theo:" -ForegroundColor Cyan
Write-Host "   1. Chạy migrations: npm run migrate" -ForegroundColor White
Write-Host "   2. Khởi động server: npm run dev" -ForegroundColor White
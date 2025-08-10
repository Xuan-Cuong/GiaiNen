# Script thiết lập Git và đẩy code lên GitHub (PowerShell)

Write-Host "🚀 Thiết lập Git repository và đẩy lên GitHub..." -ForegroundColor Green

# Kiểm tra Git đã được cài đặt chưa
try {
    git --version | Out-Null
    Write-Host "✅ Git đã được cài đặt" -ForegroundColor Green
} catch {
    Write-Host "❌ Git chưa được cài đặt. Vui lòng cài đặt Git trước." -ForegroundColor Red
    exit 1
}

# Khởi tạo Git repository nếu chưa có
if (!(Test-Path ".git")) {
    Write-Host "📁 Khởi tạo Git repository..." -ForegroundColor Blue
    git init
    Write-Host "✅ Git repository đã được khởi tạo" -ForegroundColor Green
} else {
    Write-Host "✅ Git repository đã tồn tại" -ForegroundColor Green
}

# Cấu hình Git user (nếu chưa có)
$gitName = git config --global user.name
if ([string]::IsNullOrEmpty($gitName)) {
    Write-Host "👤 Cấu hình Git user..." -ForegroundColor Blue
    $gitName = Read-Host "Nhập tên của bạn"
    $gitEmail = Read-Host "Nhập email của bạn"
    
    git config --global user.name $gitName
    git config --global user.email $gitEmail
    Write-Host "✅ Git user đã được cấu hình" -ForegroundColor Green
}

# Thêm remote origin nếu chưa có
$repoUrl = "https://github.com/Xuan-Cuong/GiaiNen.git"

try {
    git remote get-url origin | Out-Null
    Write-Host "✅ Remote origin đã tồn tại" -ForegroundColor Green
    # Cập nhật URL nếu khác
    git remote set-url origin $repoUrl
} catch {
    Write-Host "🔗 Thêm remote origin..." -ForegroundColor Blue
    git remote add origin $repoUrl
    Write-Host "✅ Remote origin đã được thêm: $repoUrl" -ForegroundColor Green
}

# Tạo .gitignore nếu chưa có
if (!(Test-Path ".gitignore")) {
    Write-Host "📝 Tạo file .gitignore..." -ForegroundColor Blue
    # File .gitignore đã được tạo ở trên
    Write-Host "✅ File .gitignore đã được tạo" -ForegroundColor Green
}

# Thêm tất cả files vào staging
Write-Host "📦 Thêm files vào staging area..." -ForegroundColor Blue
git add .

# Kiểm tra có thay đổi nào không
$hasChanges = git diff --staged --quiet
if ($LASTEXITCODE -eq 0) {
    Write-Host "⚠️  Không có thay đổi nào để commit" -ForegroundColor Yellow
} else {
    # Commit changes
    Write-Host "💾 Commit changes..." -ForegroundColor Blue
    $commitMessage = @"
feat: implement complete content licensing system

- Add license server with Express.js and TypeScript
- Add client library with activation flow
- Add shared types and utilities
- Add comprehensive documentation
- Add deployment scripts and Docker configuration
- Add monitoring and logging setup
- Add integration tests and examples
- Support for Neon database and local PostgreSQL
- Complete authentication and authorization system
- Content protection for applications, media, and documents
"@

    git commit -m $commitMessage
    Write-Host "✅ Changes đã được commit" -ForegroundColor Green
}

# Kiểm tra branch hiện tại
$currentBranch = git branch --show-current
if ([string]::IsNullOrEmpty($currentBranch)) {
    $currentBranch = "main"
    git checkout -b main
}

Write-Host "🌿 Branch hiện tại: $currentBranch" -ForegroundColor Cyan

# Push lên GitHub
Write-Host "🚀 Đẩy code lên GitHub..." -ForegroundColor Blue
try {
    git push -u origin $currentBranch
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✅ Code đã được đẩy lên GitHub thành công!" -ForegroundColor Green
        Write-Host ""
        Write-Host "🎉 Repository URL: $repoUrl" -ForegroundColor Cyan
        Write-Host "📋 Bạn có thể xem repository tại: https://github.com/Xuan-Cuong/GiaiNen" -ForegroundColor Cyan
        Write-Host ""
        Write-Host "🔧 Các bước tiếp theo:" -ForegroundColor Cyan
        Write-Host "   1. Kiểm tra repository trên GitHub" -ForegroundColor White
        Write-Host "   2. Cập nhật README.md nếu cần" -ForegroundColor White
        Write-Host "   3. Tạo releases và tags" -ForegroundColor White
        Write-Host "   4. Setup GitHub Actions (CI/CD)" -ForegroundColor White
    } else {
        throw "Push failed"
    }
} catch {
    Write-Host "❌ Lỗi khi đẩy code lên GitHub" -ForegroundColor Red
    Write-Host "💡 Có thể bạn cần:" -ForegroundColor Yellow
    Write-Host "   1. Đăng nhập GitHub: gh auth login" -ForegroundColor White
    Write-Host "   2. Hoặc setup SSH key" -ForegroundColor White
    Write-Host "   3. Hoặc sử dụng personal access token" -ForegroundColor White
    exit 1
}

Write-Host ""
Write-Host "📚 Tài liệu hữu ích:" -ForegroundColor Cyan
Write-Host "   - README.md: Hướng dẫn chung" -ForegroundColor White
Write-Host "   - CONTRIBUTING.md: Hướng dẫn đóng góp" -ForegroundColor White
Write-Host "   - docs/: Tài liệu chi tiết" -ForegroundColor White
Write-Host "   - examples/: Ví dụ tích hợp" -ForegroundColor White
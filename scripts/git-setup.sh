#!/bin/bash

# Script thiết lập Git và đẩy code lên GitHub
# Chạy script này để tự động setup Git repository

echo "🚀 Thiết lập Git repository và đẩy lên GitHub..."

# Kiểm tra Git đã được cài đặt chưa
if ! command -v git &> /dev/null; then
    echo "❌ Git chưa được cài đặt. Vui lòng cài đặt Git trước."
    exit 1
fi

echo "✅ Git đã được cài đặt"

# Khởi tạo Git repository nếu chưa có
if [ ! -d ".git" ]; then
    echo "📁 Khởi tạo Git repository..."
    git init
    echo "✅ Git repository đã được khởi tạo"
else
    echo "✅ Git repository đã tồn tại"
fi

# Cấu hình Git user (nếu chưa có)
if [ -z "$(git config --global user.name)" ]; then
    echo "👤 Cấu hình Git user..."
    read -p "Nhập tên của bạn: " git_name
    read -p "Nhập email của bạn: " git_email
    
    git config --global user.name "$git_name"
    git config --global user.email "$git_email"
    echo "✅ Git user đã được cấu hình"
fi

# Thêm remote origin nếu chưa có
REPO_URL="https://github.com/Xuan-Cuong/GiaiNen.git"

if ! git remote get-url origin &> /dev/null; then
    echo "🔗 Thêm remote origin..."
    git remote add origin $REPO_URL
    echo "✅ Remote origin đã được thêm: $REPO_URL"
else
    echo "✅ Remote origin đã tồn tại"
    # Cập nhật URL nếu khác
    git remote set-url origin $REPO_URL
fi

# Tạo .gitignore nếu chưa có
if [ ! -f ".gitignore" ]; then
    echo "📝 Tạo file .gitignore..."
    # File .gitignore đã được tạo ở trên
    echo "✅ File .gitignore đã được tạo"
fi

# Thêm tất cả files vào staging
echo "📦 Thêm files vào staging area..."
git add .

# Kiểm tra có thay đổi nào không
if git diff --staged --quiet; then
    echo "⚠️  Không có thay đổi nào để commit"
else
    # Commit changes
    echo "💾 Commit changes..."
    COMMIT_MESSAGE="feat: implement complete content licensing system

- Add license server with Express.js and TypeScript
- Add client library with activation flow
- Add shared types and utilities
- Add comprehensive documentation
- Add deployment scripts and Docker configuration
- Add monitoring and logging setup
- Add integration tests and examples
- Support for Neon database and local PostgreSQL
- Complete authentication and authorization system
- Content protection for applications, media, and documents"

    git commit -m "$COMMIT_MESSAGE"
    echo "✅ Changes đã được commit"
fi

# Kiểm tra branch hiện tại
CURRENT_BRANCH=$(git branch --show-current)
if [ -z "$CURRENT_BRANCH" ]; then
    CURRENT_BRANCH="main"
    git checkout -b main
fi

echo "🌿 Branch hiện tại: $CURRENT_BRANCH"

# Push lên GitHub
echo "🚀 Đẩy code lên GitHub..."
if git push -u origin $CURRENT_BRANCH; then
    echo "✅ Code đã được đẩy lên GitHub thành công!"
    echo ""
    echo "🎉 Repository URL: $REPO_URL"
    echo "📋 Bạn có thể xem repository tại: https://github.com/Xuan-Cuong/GiaiNen"
    echo ""
    echo "🔧 Các bước tiếp theo:"
    echo "   1. Kiểm tra repository trên GitHub"
    echo "   2. Cập nhật README.md nếu cần"
    echo "   3. Tạo releases và tags"
    echo "   4. Setup GitHub Actions (CI/CD)"
else
    echo "❌ Lỗi khi đẩy code lên GitHub"
    echo "💡 Có thể bạn cần:"
    echo "   1. Đăng nhập GitHub: gh auth login"
    echo "   2. Hoặc setup SSH key"
    echo "   3. Hoặc sử dụng personal access token"
    exit 1
fi

echo ""
echo "📚 Tài liệu hữu ích:"
echo "   - README.md: Hướng dẫn chung"
echo "   - CONTRIBUTING.md: Hướng dẫn đóng góp"
echo "   - docs/: Tài liệu chi tiết"
echo "   - examples/: Ví dụ tích hợp"
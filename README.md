# Hệ Thống Cấp Phép Nội Dung (Content Licensing System)

Hệ thống toàn diện để bảo vệ nội dung số thông qua mã kích hoạt và xác thực giấy phép. Hệ thống này ngăn chặn việc sử dụng trái phép nội dung sau khi được trích xuất bằng cách yêu cầu xác thực giấy phép hợp lệ trước khi cho phép truy cập vào tài liệu được bảo vệ.

## Tính Năng

- **Bảo Vệ Đa Nội Dung**: Hỗ trợ ứng dụng, file media và tài liệu
- **Hệ Thống Mã Kích Hoạt**: Kích hoạt giấy phép an toàn với mã duy nhất
- **Hỗ Trợ Offline**: Thời gian gia hạn cho việc sử dụng offline
- **Quản Lý Thiết Bị**: Kiểm soát việc sử dụng giấy phép trên nhiều thiết bị
- **Giám Sát Thời Gian Thực**: Phân tích và theo dõi việc sử dụng
- **Tích Hợp Linh Hoạt**: Dễ dàng tích hợp với các ứng dụng hiện có

## Bắt Đầu Nhanh

### Yêu Cầu Hệ Thống

- Node.js 16+
- Docker và Docker Compose
- PostgreSQL (cho development)
- Redis (cho caching)

### Cài Đặt

1. **Clone repository**:
   ```bash
   git clone <repository-url>
   cd content-licensing-system
   ```

2. **Cài đặt dependencies**:
   ```bash
   npm run install:all
   ```

3. **Thiết lập môi trường**:
   ```bash
   cp .env.example .env
   # Chỉnh sửa .env với cấu hình của bạn
   ```

4. **Build dự án**:
   ```bash
   npm run build
   ```

5. **Chạy với Docker**:
   ```bash
   npm run docker:up
   ```

### Phát Triển

1. **Khởi động server development**:
   ```bash
   npm run dev
   ```

2. **Chạy tests**:
   ```bash
   npm test
   ```

3. **Chạy migrations**:
   ```bash
   npm run migrate
   ```

## Cấu Trúc Dự Án

```
content-licensing-system/
├── server/                 # License server (Node.js/Express)
├── client/                 # Client library và dashboard
├── shared/                 # Shared types và utilities
├── integration-tests/      # End-to-end tests
├── examples/              # Ví dụ tích hợp
├── docs/                  # Tài liệu
├── scripts/               # Scripts deployment
├── monitoring/            # Cấu hình monitoring
└── docker-compose.yml     # Docker orchestration
```

## Tài Liệu

- [Hướng Dẫn Tích Hợp](docs/INTEGRATION_GUIDE.md) - Cách tích hợp với ứng dụng của bạn
- [Hướng Dẫn Deployment](DEPLOYMENT.md) - Hướng dẫn triển khai production
- [Xử Lý Sự Cố](docs/TROUBLESHOOTING.md) - Các vấn đề thường gặp và giải pháp
- [FAQ](docs/FAQ.md) - Câu hỏi thường gặp

## Ví Dụ

Kiểm tra thư mục `examples/` để xem các ví dụ tích hợp hoàn chỉnh:

- Ứng Dụng Desktop (Electron)
- Ứng Dụng Web (HTML/JS)
- Bảo Vệ Video Player
- Bảo Vệ Document Viewer

## Hướng Dẫn Chi Tiết - Từng Bước

### 1. Cài Đặt Dependencies

```bash
# Cài đặt tất cả dependencies
npm run install:all
```

### 2. Thiết Lập Môi Trường

```bash
# Copy file môi trường
cp .env.example .env

# Chỉnh sửa file .env với cài đặt của bạn:
# - Thông tin đăng nhập database
# - JWT secrets
# - Cấu hình Redis
```

### 3. Khởi Động Với Docker (Khuyến Nghị)

```bash
# Khởi động tất cả services với Docker
npm run docker:up

# Kiểm tra logs
npm run docker:logs
```

### 4. Thiết Lập Thủ Công (Thay Thế)

```bash
# Khởi động PostgreSQL và Redis thủ công
# Sau đó chạy:

# Build shared library
cd shared && npm run build

# Chạy database migrations
npm run migrate

# Khởi động server ở chế độ development
npm run dev
```

### 5. Kiểm Tra Hệ Thống

```bash
# Chạy tất cả tests
npm test

# Test các thành phần cụ thể
npm run test:server
npm run test:client
```

### 6. Thử Nghiệm Ví Dụ

```bash
# Mở ví dụ trong trình duyệt
cd examples/web-app
python -m http.server 8000
# Truy cập: http://localhost:8000

# Thử mã kích hoạt: DEMO-1234-5678-9ABC
```

## Xử Lý Sự Cố

Nếu bạn gặp vấn đề:

1. **Kiểm Tra Yêu Cầu**: Đảm bảo Node.js 16+, Docker và Docker Compose đã được cài đặt
2. **Biến Môi Trường**: Xác minh file `.env` được cấu hình đúng
3. **Xung Đột Port**: Đảm bảo các port 3000, 5432, 6379, 80 có sẵn
4. **Vấn Đề Docker**: Chạy `docker-compose down` và `docker-compose up -d` để khởi động lại
5. **Vấn Đề Database**: Kiểm tra PostgreSQL đang chạy và có thể truy cập

Để xử lý sự cố chi tiết, xem [TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md)

## Mã Kích Hoạt Demo

Để test hệ thống, sử dụng các mã kích hoạt demo sau:

- `DEMO-1234-5678-9ABC` - License demo chung
- `TEST-ABCD-EFGH-IJKL` - License test với tính năng mở rộng  
- `VIDEO-1234-5678-9ABC` - License cho video content
- `MEDIA-ABCD-EFGH-IJKL` - License cho media streaming

## Scripts Hữu Ích

```bash
# Deployment scripts
npm run deploy              # Linux/macOS
npm run deploy:windows      # Windows

# Docker commands
npm run docker:build        # Build images
npm run docker:up          # Start services  
npm run docker:down        # Stop services
npm run docker:logs        # View logs

# Database commands
npm run migrate            # Run migrations
npm run migrate:status     # Check migration status

# Development
npm run dev               # Start development server
npm run build            # Build all projects
npm test                 # Run all tests
```

## Kiểm Tra Hệ Thống Hoạt Động

1. **Server Health Check**: http://localhost:3000/health
2. **Dashboard**: http://localhost:80  
3. **Database**: Kết nối thành công
4. **Redis**: Ping thành công
5. **Examples**: Chạy được và activate license thành công

## Giấy Phép

Dự án này được cấp phép theo MIT License - xem file [LICENSE](LICENSE) để biết chi tiết.
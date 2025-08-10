# Tài liệu Thiết kế - Hệ thống Cấp phép Nội dung

## Tổng quan

Hệ thống cấp phép nội dung được thiết kế theo mô hình client-server với kiến trúc phân tán, cho phép bảo vệ nội dung số thông qua việc xác thực mã kích hoạt và quản lý giấy phép. Hệ thống sử dụng kết hợp mã hóa đối xứng và bất đối xứng để đảm bảo bảo mật cao.

## Kiến trúc

### Kiến trúc Tổng thể

```mermaid
graph TB
    A[Content Provider Dashboard] --> B[License Server]
    B --> C[Database]
    B --> D[Authentication Service]
    E[Protected Content] --> F[License Client]
    F --> B
    G[End User] --> E
    G --> A
```

### Các Thành phần Chính

1. **License Server**: Server trung tâm quản lý mã kích hoạt và xác thực giấy phép
2. **License Client**: Component được tích hợp vào nội dung để thực hiện xác thực
3. **Content Provider Dashboard**: Giao diện web để quản lý mã kích hoạt và giấy phép
4. **Protected Content Wrapper**: Lớp bảo vệ bọc quanh nội dung gốc
5. **Database**: Lưu trữ thông tin mã kích hoạt, giấy phép và người dùng

## Thành phần và Giao diện

### 1. License Server

**Chức năng chính:**
- Tạo và quản lý mã kích hoạt
- Xác thực giấy phép
- Theo dõi việc sử dụng
- Quản lý thu hồi giấy phép

**API Endpoints:**
```
POST /api/activation-codes - Tạo mã kích hoạt mới
GET /api/activation-codes - Lấy danh sách mã kích hoạt
POST /api/licenses/activate - Kích hoạt giấy phép
GET /api/licenses/validate - Xác thực giấy phép
DELETE /api/licenses/revoke - Thu hồi giấy phép
```

### 2. License Client

**Chức năng chính:**
- Tích hợp vào nội dung được bảo vệ
- Thực hiện xác thực giấy phép
- Quản lý cache giấy phép cục bộ
- Giao tiếp với License Server

**Interface:**
```typescript
interface LicenseClient {
  validateLicense(activationCode: string): Promise<boolean>
  checkLocalLicense(): boolean
  requestActivation(): Promise<string>
  cacheValidLicense(license: License): void
}
```

### 3. Content Protection Wrapper

**Chức năng chính:**
- Bọc nội dung gốc với lớp bảo vệ
- Mã hóa nội dung nhạy cảm
- Kiểm tra giấy phép trước khi cho phép truy cập
- Tích hợp với License Client

## Mô hình Dữ liệu

### 1. Activation Code
```typescript
interface ActivationCode {
  id: string
  code: string
  customerId: string
  productId: string
  status: 'active' | 'used' | 'revoked'
  createdAt: Date
  usedAt?: Date
  expiresAt?: Date
}
```

### 2. License
```typescript
interface License {
  id: string
  activationCodeId: string
  deviceFingerprint: string
  status: 'active' | 'expired' | 'revoked'
  activatedAt: Date
  lastValidatedAt: Date
  expiresAt?: Date
  permissions: string[]
}
```

### 3. Customer
```typescript
interface Customer {
  id: string
  email: string
  name: string
  createdAt: Date
  activationCodes: ActivationCode[]
}
```

### 4. Product
```typescript
interface Product {
  id: string
  name: string
  version: string
  contentType: 'application' | 'media' | 'document'
  protectionLevel: 'basic' | 'advanced'
  licenseTemplate: LicenseTemplate
}
```

## Xử lý Lỗi

### 1. Lỗi Mã kích hoạt
- **Invalid Code**: Mã không tồn tại hoặc không hợp lệ
- **Already Used**: Mã đã được sử dụng trước đó
- **Expired Code**: Mã đã hết hạn
- **Revoked Code**: Mã đã bị thu hồi

### 2. Lỗi Giấy phép
- **License Expired**: Giấy phép đã hết hạn
- **Device Mismatch**: Thiết bị không khớp với giấy phép
- **Network Error**: Không thể kết nối server xác thực
- **Invalid License**: Giấy phép không hợp lệ hoặc bị hỏng

### 3. Xử lý Offline
- Sử dụng cache giấy phép cục bộ khi không có mạng
- Giới hạn thời gian sử dụng offline (mặc định 7 ngày)
- Yêu cầu xác thực online định kỳ

## Chiến lược Kiểm thử

### 1. Unit Testing
- Test các function xác thực mã kích hoạt
- Test logic mã hóa/giải mã nội dung
- Test xử lý lỗi và edge cases

### 2. Integration Testing
- Test tích hợp giữa License Client và Server
- Test workflow kích hoạt end-to-end
- Test tích hợp với các loại nội dung khác nhau

### 3. Security Testing
- Penetration testing cho API endpoints
- Test khả năng chống reverse engineering
- Test bảo mật của cơ chế mã hóa

### 4. Performance Testing
- Load testing cho License Server
- Test hiệu suất xác thực giấy phép
- Test tác động đến hiệu suất nội dung được bảo vệ

### 5. User Acceptance Testing
- Test trải nghiệm người dùng khi kích hoạt
- Test giao diện quản lý cho nhà cung cấp
- Test các scenario sử dụng thực tế
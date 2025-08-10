# Contributing to Content Licensing System

Chúng tôi rất hoan nghênh các đóng góp cho dự án Content Licensing System! Dưới đây là hướng dẫn để bạn có thể đóng góp hiệu quả.

## Cách Đóng Góp

### 1. Báo Cáo Lỗi (Bug Reports)

Khi báo cáo lỗi, vui lòng bao gồm:

- **Mô tả chi tiết** về lỗi
- **Các bước tái tạo** lỗi
- **Kết quả mong đợi** vs **kết quả thực tế**
- **Thông tin môi trường** (OS, Node.js version, etc.)
- **Screenshots** nếu có thể

### 2. Đề Xuất Tính Năng (Feature Requests)

Khi đề xuất tính năng mới:

- **Mô tả rõ ràng** tính năng
- **Giải thích lý do** tại sao tính năng này hữu ích
- **Đưa ra ví dụ** sử dụng cụ thể
- **Thảo luận** về implementation nếu có thể

### 3. Pull Requests

#### Quy Trình

1. **Fork** repository
2. **Tạo branch** mới từ `main`:
   ```bash
   git checkout -b feature/your-feature-name
   ```
3. **Implement** changes
4. **Viết tests** cho code mới
5. **Chạy tests** để đảm bảo không có lỗi:
   ```bash
   npm test
   ```
6. **Commit** với message rõ ràng
7. **Push** branch và tạo Pull Request

#### Coding Standards

- **TypeScript**: Sử dụng TypeScript cho tất cả code mới
- **ESLint**: Tuân thủ ESLint rules
- **Prettier**: Format code với Prettier
- **Tests**: Viết unit tests cho functions mới
- **Documentation**: Cập nhật documentation khi cần

#### Commit Messages

Sử dụng format:

```
type(scope): description

[optional body]

[optional footer]
```

Ví dụ:
```
feat(server): add license validation endpoint

Add new endpoint to validate license codes with device fingerprinting.
Includes rate limiting and error handling.

Closes #123
```

Types:
- `feat`: Tính năng mới
- `fix`: Sửa lỗi
- `docs`: Cập nhật documentation
- `style`: Thay đổi formatting
- `refactor`: Refactor code
- `test`: Thêm/sửa tests
- `chore`: Maintenance tasks

## Development Setup

### 1. Clone Repository

```bash
git clone https://github.com/Xuan-Cuong/GiaiNen.git
cd GiaiNen
```

### 2. Install Dependencies

```bash
npm run install:all
```

### 3. Setup Environment

```bash
cp .env.example .env
# Edit .env with your configuration
```

### 4. Setup Database

```bash
# Option 1: Use Neon (recommended)
# Add your DATABASE_URL to .env

# Option 2: Local PostgreSQL
npm run setup:database
```

### 5. Run Migrations

```bash
npm run migrate
```

### 6. Start Development

```bash
npm run dev
```

## Project Structure

```
content-licensing-system/
├── server/                 # License server (Node.js/Express)
├── client/                 # Client library and dashboard
├── shared/                 # Shared types and utilities
├── integration-tests/      # End-to-end tests
├── examples/              # Integration examples
├── docs/                  # Documentation
├── scripts/               # Deployment and utility scripts
└── monitoring/            # Monitoring configuration
```

## Testing

### Running Tests

```bash
# All tests
npm test

# Specific component
npm run test:server
npm run test:client
npm run test:shared

# Integration tests
cd integration-tests && npm test
```

### Writing Tests

- **Unit Tests**: Test individual functions/classes
- **Integration Tests**: Test component interactions
- **E2E Tests**: Test complete workflows

Example:
```typescript
describe('LicenseValidator', () => {
  it('should validate correct license code', async () => {
    const validator = new LicenseValidator();
    const result = await validator.validate('DEMO-1234-5678-9ABC');
    expect(result.isValid).toBe(true);
  });
});
```

## Documentation

### Updating Documentation

- **README.md**: General project information
- **docs/**: Detailed documentation
- **Code Comments**: Inline documentation
- **API Documentation**: OpenAPI/Swagger specs

### Documentation Standards

- **Clear and concise** explanations
- **Code examples** for complex concepts
- **Screenshots** for UI components
- **Keep up-to-date** with code changes

## Code Review Process

### For Contributors

1. **Self-review** your code before submitting
2. **Write clear PR description** explaining changes
3. **Respond promptly** to review feedback
4. **Update PR** based on feedback

### For Reviewers

1. **Be constructive** and helpful
2. **Focus on code quality** and maintainability
3. **Check for security** issues
4. **Verify tests** are adequate

## Release Process

### Versioning

We use [Semantic Versioning](https://semver.org/):

- **MAJOR**: Breaking changes
- **MINOR**: New features (backward compatible)
- **PATCH**: Bug fixes (backward compatible)

### Release Checklist

- [ ] All tests passing
- [ ] Documentation updated
- [ ] CHANGELOG.md updated
- [ ] Version bumped in package.json
- [ ] Git tag created
- [ ] Release notes written

## Community Guidelines

### Code of Conduct

- **Be respectful** and inclusive
- **Help others** learn and grow
- **Give constructive feedback**
- **Focus on the code**, not the person

### Communication

- **GitHub Issues**: Bug reports and feature requests
- **Pull Requests**: Code discussions
- **Discussions**: General questions and ideas

## Getting Help

### Resources

- **Documentation**: Check docs/ directory
- **Examples**: See examples/ directory
- **Issues**: Search existing issues
- **Discussions**: Ask questions in GitHub Discussions

### Contact

- **GitHub Issues**: Technical problems
- **Email**: [your-email@example.com]
- **Discord**: [Discord invite link]

## Recognition

Contributors will be recognized in:

- **README.md**: Contributors section
- **CHANGELOG.md**: Release notes
- **GitHub**: Contributor graphs

Thank you for contributing to Content Licensing System! 🎉
# Content Licensing System - Deployment Guide

## Overview

This guide provides comprehensive instructions for deploying the Content Licensing System in production environments. The system uses Docker containers for easy deployment and scaling.

## Prerequisites

### System Requirements

- **Operating System**: Linux (Ubuntu 20.04+ recommended), Windows 10/11, or macOS
- **Memory**: Minimum 4GB RAM, 8GB+ recommended
- **Storage**: Minimum 20GB free space
- **CPU**: 2+ cores recommended

### Software Requirements

- Docker Engine 20.10+
- Docker Compose 2.0+
- Git (for cloning repository)

### Network Requirements

- Ports 80, 3000, 5432, 6379 available
- Internet access for pulling Docker images
- Optional: Domain name and SSL certificate for production

## Quick Start

### 1. Clone Repository

```bash
git clone <repository-url>
cd content-licensing-system
```

### 2. Configure Environment

```bash
# Copy environment template
cp .env.example .env

# Edit configuration (see Configuration section below)
nano .env
```

### 3. Deploy Services

**Linux/macOS:**
```bash
chmod +x scripts/deploy.sh
./scripts/deploy.sh
```

**Windows:**
```powershell
.\scripts\deploy.ps1
```

### 4. Verify Deployment

- License Server: http://localhost:3000/health
- Dashboard: http://localhost:80
- Database: Check with `docker-compose ps`

## Configuration

### Environment Variables

Edit the `.env` file with your specific configuration:

```bash
# Database Configuration
DB_NAME=license_system
DB_USER=license_user
DB_PASSWORD=your-secure-password-here

# Redis Configuration  
REDIS_PASSWORD=your-redis-password-here

# Security Configuration
JWT_SECRET=your-super-secret-jwt-key-at-least-32-characters-long
ENCRYPTION_KEY=your-32-char-encryption-key-here!!

# Application Ports
SERVER_PORT=3000
CLIENT_PORT=80

# License Configuration
DEFAULT_LICENSE_DURATION_DAYS=365
MAX_DEVICES_PER_LICENSE=3
OFFLINE_GRACE_PERIOD_DAYS=7
```

### Security Considerations

1. **Change Default Passwords**: Always change default database and Redis passwords
2. **Use Strong Secrets**: Generate cryptographically secure JWT secrets and encryption keys
3. **Enable HTTPS**: Configure SSL/TLS certificates for production
4. **Network Security**: Use firewalls and restrict access to necessary ports only
5. **Regular Updates**: Keep Docker images and dependencies updated

## Deployment Options

### Option 1: Basic Deployment

For development and testing environments:

```bash
docker-compose up -d
```

### Option 2: Production Deployment

For production environments with monitoring:

```bash
# Deploy main services
docker-compose up -d

# Deploy monitoring stack
docker-compose -f docker-compose.monitoring.yml up -d
```

### Option 3: Custom Deployment

For specific requirements, modify `docker-compose.yml`:

1. Adjust resource limits
2. Configure external databases
3. Set up load balancers
4. Configure backup strategies

## Monitoring and Logging

### Monitoring Stack

The system includes comprehensive monitoring:

- **Prometheus**: Metrics collection (http://localhost:9090)
- **Grafana**: Visualization dashboard (http://localhost:3001)
- **AlertManager**: Alert handling (http://localhost:9093)
- **Loki**: Log aggregation
- **Promtail**: Log collection

### Key Metrics

- License activation rate
- API response times
- Database connection status
- Memory and CPU usage
- Error rates

### Alerts

Configured alerts for:
- Service downtime
- High error rates
- Resource exhaustion
- Suspicious activity patterns

## Backup and Recovery

### Automated Backups

The deployment script automatically creates backups:

```bash
# Create manual backup
./scripts/deploy.sh backup
```

### Backup Contents

- Database dump (PostgreSQL)
- Application logs
- Configuration files
- Redis data (if persistent)

### Recovery Process

1. Stop services: `docker-compose down`
2. Restore database from backup
3. Restore configuration files
4. Restart services: `docker-compose up -d`

## Scaling

### Horizontal Scaling

Scale individual services:

```bash
# Scale license server
docker-compose up -d --scale license-server=3

# Scale with load balancer
docker-compose -f docker-compose.scale.yml up -d
```

### Vertical Scaling

Adjust resource limits in `docker-compose.yml`:

```yaml
services:
  license-server:
    deploy:
      resources:
        limits:
          cpus: '2.0'
          memory: 4G
        reservations:
          cpus: '1.0'
          memory: 2G
```

## Troubleshooting

### Common Issues

#### Services Won't Start

1. Check port conflicts: `netstat -tulpn | grep :3000`
2. Verify Docker daemon: `docker info`
3. Check logs: `docker-compose logs license-server`

#### Database Connection Errors

1. Verify database is running: `docker-compose ps postgres`
2. Check credentials in `.env` file
3. Test connection: `docker-compose exec postgres psql -U license_user -d license_system`

#### High Memory Usage

1. Monitor with: `docker stats`
2. Adjust memory limits in compose file
3. Check for memory leaks in application logs

#### SSL/TLS Issues

1. Verify certificate files exist and are readable
2. Check certificate expiration dates
3. Validate certificate chain

### Health Checks

Use built-in health checks:

```bash
# Check all services
./scripts/deploy.sh health

# Check individual service
curl http://localhost:3000/health
```

### Log Analysis

Access logs for debugging:

```bash
# View all logs
docker-compose logs

# Follow specific service logs
docker-compose logs -f license-server

# View logs with timestamps
docker-compose logs -t license-server
```

## Maintenance

### Regular Tasks

1. **Update Images**: `docker-compose pull && docker-compose up -d`
2. **Clean Up**: `docker system prune -f`
3. **Backup Data**: Run backup script weekly
4. **Monitor Logs**: Check for errors and warnings
5. **Security Updates**: Keep base images updated

### Performance Optimization

1. **Database Tuning**: Optimize PostgreSQL configuration
2. **Caching**: Configure Redis for optimal performance
3. **Resource Limits**: Set appropriate CPU and memory limits
4. **Network**: Use Docker networks for service communication

## Security Hardening

### Container Security

1. Run containers as non-root users
2. Use minimal base images
3. Scan images for vulnerabilities
4. Keep images updated

### Network Security

1. Use Docker networks for isolation
2. Configure firewalls appropriately
3. Enable TLS for all communications
4. Implement rate limiting

### Data Security

1. Encrypt data at rest
2. Use secure communication protocols
3. Implement proper access controls
4. Regular security audits

## Support

### Getting Help

1. Check logs for error messages
2. Review this documentation
3. Check GitHub issues
4. Contact support team

### Reporting Issues

When reporting issues, include:

1. System information (OS, Docker version)
2. Configuration files (sanitized)
3. Error logs
4. Steps to reproduce
5. Expected vs actual behavior

## Appendix

### Port Reference

| Service | Port | Description |
|---------|------|-------------|
| License Server | 3000 | Main API server |
| Dashboard | 80 | Web interface |
| PostgreSQL | 5432 | Database |
| Redis | 6379 | Cache |
| Prometheus | 9090 | Metrics |
| Grafana | 3001 | Monitoring dashboard |
| AlertManager | 9093 | Alert handling |

### File Structure

```
content-licensing-system/
├── client/                 # Dashboard application
├── server/                 # License server
├── shared/                 # Shared components
├── scripts/               # Deployment scripts
├── monitoring/            # Monitoring configuration
├── docker-compose.yml     # Main services
├── docker-compose.monitoring.yml  # Monitoring stack
├── .env.example          # Environment template
└── DEPLOYMENT.md         # This file
```
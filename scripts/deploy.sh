#!/bin/bash

# Content Licensing System Deployment Script
# This script automates the deployment process

set -e  # Exit on any error

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
ENV_FILE="${PROJECT_ROOT}/.env"
BACKUP_DIR="${PROJECT_ROOT}/backups"
LOG_FILE="${PROJECT_ROOT}/logs/deployment.log"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging function
log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1" | tee -a "$LOG_FILE"
}

error() {
    echo -e "${RED}[ERROR]${NC} $1" | tee -a "$LOG_FILE"
    exit 1
}

success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1" | tee -a "$LOG_FILE"
}

warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1" | tee -a "$LOG_FILE"
}

# Check prerequisites
check_prerequisites() {
    log "Checking prerequisites..."
    
    # Check if Docker is installed
    if ! command -v docker &> /dev/null; then
        error "Docker is not installed. Please install Docker first."
    fi
    
    # Check if Docker Compose is installed
    if ! command -v docker-compose &> /dev/null; then
        error "Docker Compose is not installed. Please install Docker Compose first."
    fi
    
    # Check if .env file exists
    if [ ! -f "$ENV_FILE" ]; then
        warning ".env file not found. Creating from .env.example..."
        cp "${PROJECT_ROOT}/.env.example" "$ENV_FILE"
        warning "Please edit .env file with your configuration before continuing."
        exit 1
    fi
    
    success "Prerequisites check passed"
}

# Create necessary directories
create_directories() {
    log "Creating necessary directories..."
    
    mkdir -p "$BACKUP_DIR"
    mkdir -p "${PROJECT_ROOT}/logs"
    
    success "Directories created"
}

# Backup existing data
backup_data() {
    log "Creating backup of existing data..."
    
    BACKUP_TIMESTAMP=$(date +%Y%m%d_%H%M%S)
    BACKUP_PATH="${BACKUP_DIR}/backup_${BACKUP_TIMESTAMP}"
    
    mkdir -p "$BACKUP_PATH"
    
    # Backup database if running
    if docker-compose ps | grep -q "license-db.*Up"; then
        log "Backing up database..."
        docker-compose exec -T postgres pg_dump -U "${DB_USER:-license_user}" "${DB_NAME:-license_system}" > "${BACKUP_PATH}/database.sql"
        success "Database backup created"
    fi
    
    # Backup logs
    if [ -d "${PROJECT_ROOT}/logs" ]; then
        cp -r "${PROJECT_ROOT}/logs" "${BACKUP_PATH}/"
        success "Logs backup created"
    fi
    
    success "Backup completed: $BACKUP_PATH"
}

# Build and deploy services
deploy_services() {
    log "Building and deploying services..."
    
    cd "$PROJECT_ROOT"
    
    # Pull latest images
    log "Pulling latest base images..."
    docker-compose pull
    
    # Build services
    log "Building services..."
    docker-compose build --no-cache
    
    # Stop existing services
    log "Stopping existing services..."
    docker-compose down
    
    # Start services
    log "Starting services..."
    docker-compose up -d
    
    success "Services deployed"
}

# Wait for services to be healthy
wait_for_health() {
    log "Waiting for services to be healthy..."
    
    local max_attempts=30
    local attempt=1
    
    while [ $attempt -le $max_attempts ]; do
        log "Health check attempt $attempt/$max_attempts"
        
        # Check database health
        if docker-compose exec -T postgres pg_isready -U "${DB_USER:-license_user}" -d "${DB_NAME:-license_system}" > /dev/null 2>&1; then
            log "Database is healthy"
        else
            log "Database not ready yet..."
            sleep 10
            ((attempt++))
            continue
        fi
        
        # Check server health
        if curl -f http://localhost:${SERVER_PORT:-3000}/health > /dev/null 2>&1; then
            log "License server is healthy"
        else
            log "License server not ready yet..."
            sleep 10
            ((attempt++))
            continue
        fi
        
        # Check dashboard health
        if curl -f http://localhost:${CLIENT_PORT:-80}/health > /dev/null 2>&1; then
            log "Dashboard is healthy"
            success "All services are healthy"
            return 0
        else
            log "Dashboard not ready yet..."
            sleep 10
            ((attempt++))
            continue
        fi
    done
    
    error "Services failed to become healthy within expected time"
}

# Run database migrations
run_migrations() {
    log "Running database migrations..."
    
    docker-compose exec license-server npm run migrate
    
    success "Database migrations completed"
}

# Verify deployment
verify_deployment() {
    log "Verifying deployment..."
    
    # Check if all containers are running
    local running_containers=$(docker-compose ps --services --filter "status=running" | wc -l)
    local total_containers=$(docker-compose ps --services | wc -l)
    
    if [ "$running_containers" -eq "$total_containers" ]; then
        success "All containers are running"
    else
        error "Some containers are not running. Check docker-compose ps"
    fi
    
    # Test API endpoints
    log "Testing API endpoints..."
    
    if curl -f http://localhost:${SERVER_PORT:-3000}/health > /dev/null 2>&1; then
        success "Server API is responding"
    else
        error "Server API is not responding"
    fi
    
    if curl -f http://localhost:${CLIENT_PORT:-80}/health > /dev/null 2>&1; then
        success "Dashboard is responding"
    else
        error "Dashboard is not responding"
    fi
    
    success "Deployment verification completed"
}

# Cleanup old images and containers
cleanup() {
    log "Cleaning up old images and containers..."
    
    # Remove unused images
    docker image prune -f
    
    # Remove unused containers
    docker container prune -f
    
    success "Cleanup completed"
}

# Main deployment function
main() {
    log "Starting Content Licensing System deployment..."
    
    check_prerequisites
    create_directories
    backup_data
    deploy_services
    wait_for_health
    run_migrations
    verify_deployment
    cleanup
    
    success "Deployment completed successfully!"
    log "Services are available at:"
    log "  - License Server: http://localhost:${SERVER_PORT:-3000}"
    log "  - Dashboard: http://localhost:${CLIENT_PORT:-80}"
    log "  - Health Check: http://localhost:${SERVER_PORT:-3000}/health"
}

# Handle script arguments
case "${1:-deploy}" in
    "deploy")
        main
        ;;
    "backup")
        backup_data
        ;;
    "health")
        wait_for_health
        ;;
    "cleanup")
        cleanup
        ;;
    *)
        echo "Usage: $0 {deploy|backup|health|cleanup}"
        echo "  deploy  - Full deployment (default)"
        echo "  backup  - Create backup only"
        echo "  health  - Check service health"
        echo "  cleanup - Clean up old images and containers"
        exit 1
        ;;
esac
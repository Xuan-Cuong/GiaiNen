# Content Licensing System Deployment Script (PowerShell)
# This script automates the deployment process on Windows

param(
    [Parameter(Position=0)]
    [ValidateSet("deploy", "backup", "health", "cleanup")]
    [string]$Action = "deploy"
)

# Configuration
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent $ScriptDir
$EnvFile = Join-Path $ProjectRoot ".env"
$BackupDir = Join-Path $ProjectRoot "backups"
$LogFile = Join-Path $ProjectRoot "logs\deployment.log"

# Ensure logs directory exists
$LogDir = Split-Path -Parent $LogFile
if (!(Test-Path $LogDir)) {
    New-Item -ItemType Directory -Path $LogDir -Force | Out-Null
}

# Logging functions
function Write-Log {
    param([string]$Message, [string]$Level = "INFO")
    
    $Timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $LogMessage = "[$Timestamp] [$Level] $Message"
    
    switch ($Level) {
        "ERROR" { Write-Host $LogMessage -ForegroundColor Red }
        "SUCCESS" { Write-Host $LogMessage -ForegroundColor Green }
        "WARNING" { Write-Host $LogMessage -ForegroundColor Yellow }
        default { Write-Host $LogMessage -ForegroundColor Blue }
    }
    
    Add-Content -Path $LogFile -Value $LogMessage
}

function Write-Error-Exit {
    param([string]$Message)
    Write-Log $Message "ERROR"
    exit 1
}

# Check prerequisites
function Test-Prerequisites {
    Write-Log "Checking prerequisites..."
    
    # Check if Docker is installed
    try {
        docker --version | Out-Null
    } catch {
        Write-Error-Exit "Docker is not installed. Please install Docker Desktop first."
    }
    
    # Check if Docker Compose is installed
    try {
        docker-compose --version | Out-Null
    } catch {
        Write-Error-Exit "Docker Compose is not installed. Please install Docker Compose first."
    }
    
    # Check if .env file exists
    if (!(Test-Path $EnvFile)) {
        Write-Log ".env file not found. Creating from .env.example..." "WARNING"
        $ExampleFile = Join-Path $ProjectRoot ".env.example"
        if (Test-Path $ExampleFile) {
            Copy-Item $ExampleFile $EnvFile
            Write-Log "Please edit .env file with your configuration before continuing." "WARNING"
            exit 1
        } else {
            Write-Error-Exit ".env.example file not found"
        }
    }
    
    Write-Log "Prerequisites check passed" "SUCCESS"
}

# Create necessary directories
function New-Directories {
    Write-Log "Creating necessary directories..."
    
    if (!(Test-Path $BackupDir)) {
        New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null
    }
    
    $LogsDir = Join-Path $ProjectRoot "logs"
    if (!(Test-Path $LogsDir)) {
        New-Item -ItemType Directory -Path $LogsDir -Force | Out-Null
    }
    
    Write-Log "Directories created" "SUCCESS"
}

# Backup existing data
function Backup-Data {
    Write-Log "Creating backup of existing data..."
    
    $BackupTimestamp = Get-Date -Format "yyyyMMdd_HHmmss"
    $BackupPath = Join-Path $BackupDir "backup_$BackupTimestamp"
    
    New-Item -ItemType Directory -Path $BackupPath -Force | Out-Null
    
    # Check if database container is running
    $DbStatus = docker-compose ps --services --filter "status=running" | Where-Object { $_ -eq "postgres" }
    
    if ($DbStatus) {
        Write-Log "Backing up database..."
        $DbBackupFile = Join-Path $BackupPath "database.sql"
        
        # Load environment variables
        Get-Content $EnvFile | ForEach-Object {
            if ($_ -match "^([^#][^=]+)=(.*)$") {
                [Environment]::SetEnvironmentVariable($matches[1], $matches[2], "Process")
            }
        }
        
        $DbUser = $env:DB_USER ?? "license_user"
        $DbName = $env:DB_NAME ?? "license_system"
        
        docker-compose exec -T postgres pg_dump -U $DbUser $DbName | Out-File -FilePath $DbBackupFile -Encoding UTF8
        Write-Log "Database backup created" "SUCCESS"
    }
    
    # Backup logs
    $LogsDir = Join-Path $ProjectRoot "logs"
    if (Test-Path $LogsDir) {
        $LogsBackupDir = Join-Path $BackupPath "logs"
        Copy-Item -Path $LogsDir -Destination $LogsBackupDir -Recurse -Force
        Write-Log "Logs backup created" "SUCCESS"
    }
    
    Write-Log "Backup completed: $BackupPath" "SUCCESS"
}

# Deploy services
function Deploy-Services {
    Write-Log "Building and deploying services..."
    
    Set-Location $ProjectRoot
    
    # Pull latest images
    Write-Log "Pulling latest base images..."
    docker-compose pull
    
    # Build services
    Write-Log "Building services..."
    docker-compose build --no-cache
    
    # Stop existing services
    Write-Log "Stopping existing services..."
    docker-compose down
    
    # Start services
    Write-Log "Starting services..."
    docker-compose up -d
    
    Write-Log "Services deployed" "SUCCESS"
}

# Wait for services to be healthy
function Wait-ForHealth {
    Write-Log "Waiting for services to be healthy..."
    
    $MaxAttempts = 30
    $Attempt = 1
    
    # Load environment variables
    Get-Content $EnvFile | ForEach-Object {
        if ($_ -match "^([^#][^=]+)=(.*)$") {
            [Environment]::SetEnvironmentVariable($matches[1], $matches[2], "Process")
        }
    }
    
    $ServerPort = $env:SERVER_PORT ?? "3000"
    $ClientPort = $env:CLIENT_PORT ?? "80"
    $DbUser = $env:DB_USER ?? "license_user"
    $DbName = $env:DB_NAME ?? "license_system"
    
    while ($Attempt -le $MaxAttempts) {
        Write-Log "Health check attempt $Attempt/$MaxAttempts"
        
        # Check database health
        try {
            docker-compose exec -T postgres pg_isready -U $DbUser -d $DbName | Out-Null
            Write-Log "Database is healthy"
        } catch {
            Write-Log "Database not ready yet..."
            Start-Sleep -Seconds 10
            $Attempt++
            continue
        }
        
        # Check server health
        try {
            $Response = Invoke-WebRequest -Uri "http://localhost:$ServerPort/health" -UseBasicParsing -TimeoutSec 5
            if ($Response.StatusCode -eq 200) {
                Write-Log "License server is healthy"
            } else {
                throw "Server returned status code $($Response.StatusCode)"
            }
        } catch {
            Write-Log "License server not ready yet..."
            Start-Sleep -Seconds 10
            $Attempt++
            continue
        }
        
        # Check dashboard health
        try {
            $Response = Invoke-WebRequest -Uri "http://localhost:$ClientPort/health" -UseBasicParsing -TimeoutSec 5
            if ($Response.StatusCode -eq 200) {
                Write-Log "Dashboard is healthy"
                Write-Log "All services are healthy" "SUCCESS"
                return
            } else {
                throw "Dashboard returned status code $($Response.StatusCode)"
            }
        } catch {
            Write-Log "Dashboard not ready yet..."
            Start-Sleep -Seconds 10
            $Attempt++
            continue
        }
    }
    
    Write-Error-Exit "Services failed to become healthy within expected time"
}

# Run database migrations
function Invoke-Migrations {
    Write-Log "Running database migrations..."
    
    docker-compose exec license-server npm run migrate
    
    Write-Log "Database migrations completed" "SUCCESS"
}

# Verify deployment
function Test-Deployment {
    Write-Log "Verifying deployment..."
    
    # Check if all containers are running
    $RunningContainers = (docker-compose ps --services --filter "status=running").Count
    $TotalContainers = (docker-compose ps --services).Count
    
    if ($RunningContainers -eq $TotalContainers) {
        Write-Log "All containers are running" "SUCCESS"
    } else {
        Write-Error-Exit "Some containers are not running. Check docker-compose ps"
    }
    
    # Load environment variables
    Get-Content $EnvFile | ForEach-Object {
        if ($_ -match "^([^#][^=]+)=(.*)$") {
            [Environment]::SetEnvironmentVariable($matches[1], $matches[2], "Process")
        }
    }
    
    $ServerPort = $env:SERVER_PORT ?? "3000"
    $ClientPort = $env:CLIENT_PORT ?? "80"
    
    # Test API endpoints
    Write-Log "Testing API endpoints..."
    
    try {
        $Response = Invoke-WebRequest -Uri "http://localhost:$ServerPort/health" -UseBasicParsing
        if ($Response.StatusCode -eq 200) {
            Write-Log "Server API is responding" "SUCCESS"
        }
    } catch {
        Write-Error-Exit "Server API is not responding"
    }
    
    try {
        $Response = Invoke-WebRequest -Uri "http://localhost:$ClientPort/health" -UseBasicParsing
        if ($Response.StatusCode -eq 200) {
            Write-Log "Dashboard is responding" "SUCCESS"
        }
    } catch {
        Write-Error-Exit "Dashboard is not responding"
    }
    
    Write-Log "Deployment verification completed" "SUCCESS"
}

# Cleanup old images and containers
function Remove-UnusedResources {
    Write-Log "Cleaning up old images and containers..."
    
    # Remove unused images
    docker image prune -f
    
    # Remove unused containers
    docker container prune -f
    
    Write-Log "Cleanup completed" "SUCCESS"
}

# Main deployment function
function Start-Deployment {
    Write-Log "Starting Content Licensing System deployment..."
    
    Test-Prerequisites
    New-Directories
    Backup-Data
    Deploy-Services
    Wait-ForHealth
    Invoke-Migrations
    Test-Deployment
    Remove-UnusedResources
    
    Write-Log "Deployment completed successfully!" "SUCCESS"
    
    # Load environment variables for final output
    Get-Content $EnvFile | ForEach-Object {
        if ($_ -match "^([^#][^=]+)=(.*)$") {
            [Environment]::SetEnvironmentVariable($matches[1], $matches[2], "Process")
        }
    }
    
    $ServerPort = $env:SERVER_PORT ?? "3000"
    $ClientPort = $env:CLIENT_PORT ?? "80"
    
    Write-Log "Services are available at:"
    Write-Log "  - License Server: http://localhost:$ServerPort"
    Write-Log "  - Dashboard: http://localhost:$ClientPort"
    Write-Log "  - Health Check: http://localhost:$ServerPort/health"
}

# Handle script actions
switch ($Action) {
    "deploy" { Start-Deployment }
    "backup" { Backup-Data }
    "health" { Wait-ForHealth }
    "cleanup" { Remove-UnusedResources }
    default {
        Write-Host "Usage: .\deploy.ps1 {deploy|backup|health|cleanup}"
        Write-Host "  deploy  - Full deployment (default)"
        Write-Host "  backup  - Create backup only"
        Write-Host "  health  - Check service health"
        Write-Host "  cleanup - Clean up old images and containers"
        exit 1
    }
}
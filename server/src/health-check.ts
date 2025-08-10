import http from 'http';
import { DatabaseService } from './services/database.service';

interface HealthStatus {
  status: 'healthy' | 'unhealthy';
  timestamp: string;
  services: {
    database: 'up' | 'down';
    redis: 'up' | 'down';
    server: 'up' | 'down';
  };
  uptime: number;
  memory: {
    used: number;
    total: number;
    percentage: number;
  };
}

class HealthChecker {
  private startTime: number;

  constructor() {
    this.startTime = Date.now();
  }

  async checkDatabase(): Promise<'up' | 'down'> {
    try {
      const db = DatabaseService.getInstance();
      await db.query('SELECT 1');
      return 'up';
    } catch (error) {
      console.error('Database health check failed:', error);
      return 'down';
    }
  }

  async checkRedis(): Promise<'up' | 'down'> {
    try {
      // Simple Redis ping check
      const redis = require('redis');
      const client = redis.createClient({
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379'),
        password: process.env.REDIS_PASSWORD
      });
      
      await client.connect();
      await client.ping();
      await client.disconnect();
      return 'up';
    } catch (error) {
      console.error('Redis health check failed:', error);
      return 'down';
    }
  }

  getMemoryUsage() {
    const memUsage = process.memoryUsage();
    const totalMem = memUsage.heapTotal;
    const usedMem = memUsage.heapUsed;
    
    return {
      used: Math.round(usedMem / 1024 / 1024), // MB
      total: Math.round(totalMem / 1024 / 1024), // MB
      percentage: Math.round((usedMem / totalMem) * 100)
    };
  }

  async getHealthStatus(): Promise<HealthStatus> {
    const [database, redis] = await Promise.all([
      this.checkDatabase(),
      this.checkRedis()
    ]);

    const memory = this.getMemoryUsage();
    const uptime = Math.floor((Date.now() - this.startTime) / 1000);

    const allServicesUp = database === 'up' && redis === 'up';

    return {
      status: allServicesUp ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
      services: {
        database,
        redis,
        server: 'up'
      },
      uptime,
      memory
    };
  }
}

// Health check endpoint for Docker
async function performHealthCheck(): Promise<void> {
  const checker = new HealthChecker();
  
  try {
    const health = await checker.getHealthStatus();
    
    if (health.status === 'healthy') {
      console.log('Health check passed');
      process.exit(0);
    } else {
      console.error('Health check failed:', health);
      process.exit(1);
    }
  } catch (error) {
    console.error('Health check error:', error);
    process.exit(1);
  }
}

// HTTP health endpoint
export function createHealthEndpoint() {
  const checker = new HealthChecker();
  
  return async (req: any, res: any) => {
    try {
      const health = await checker.getHealthStatus();
      
      res.status(health.status === 'healthy' ? 200 : 503);
      res.json(health);
    } catch (error) {
      res.status(503).json({
        status: 'unhealthy',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString()
      });
    }
  };
}

// Run health check if called directly
if (require.main === module) {
  performHealthCheck();
}
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { appConfig } from './config/app';
import { databaseService } from './services/database.service';
import { activationCodeRoutes } from './routes/activation-code.routes';
import { licenseRoutes } from './routes/license.routes';
import { analyticsRoutes } from './routes/analytics.routes';

export const createApp = (): express.Application => {
  const app = express();

  // Security middleware
  app.use(helmet());
  
  // CORS configuration
  app.use(cors({
    origin: appConfig.allowedOrigins,
    credentials: true
  }));

  // Body parsing middleware
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Health check endpoint
  app.get('/health', async (req, res) => {
    try {
      const dbHealth = await databaseService.healthCheck();
      
      const health = {
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        database: dbHealth
      };

      const statusCode = dbHealth.status === 'healthy' ? 200 : 503;
      res.status(statusCode).json(health);
    } catch (error) {
      res.status(503).json({
        status: 'error',
        timestamp: new Date().toISOString(),
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // API routes
  app.use('/api/activation-codes', activationCodeRoutes);
  app.use('/api/licenses', licenseRoutes);
  app.use('/api/analytics', analyticsRoutes);

  // Basic info endpoint
  app.get('/', (req, res) => {
    res.json({
      name: 'Content Licensing Server',
      version: '1.0.0',
      environment: appConfig.nodeEnv,
      timestamp: new Date().toISOString()
    });
  });

  // 404 handler
  app.use('*', (req, res) => {
    res.status(404).json({
      error: 'Not Found',
      message: `Route ${req.method} ${req.originalUrl} not found`
    });
  });

  // Error handler
  app.use((error: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('Unhandled error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: appConfig.nodeEnv === 'development' ? error.message : 'Something went wrong'
    });
  });

  return app;
};
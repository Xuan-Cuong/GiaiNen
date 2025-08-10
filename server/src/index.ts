// Main server entry point
import { appConfig } from './config/app';
import { databaseService } from './services/database.service';
import { createApp } from './app';

async function startServer() {
  try {
    console.log(`🚀 Content Licensing Server starting...`);
    console.log(`   Port: ${appConfig.port}`);
    console.log(`   Environment: ${appConfig.nodeEnv}`);
    
    // Initialize database
    console.log('📊 Initializing database...');
    await databaseService.initialize();
    
    // Create Express app
    console.log('🌐 Setting up Express server...');
    const app = createApp();
    
    // Start server
    const server = app.listen(appConfig.port, () => {
      console.log('✅ Server initialization completed');
      console.log(`🌐 Server ready on port ${appConfig.port}`);
      console.log(`📋 Health check available at: http://localhost:${appConfig.port}/health`);
    });

    // Handle server errors
    server.on('error', (error: any) => {
      if (error.code === 'EADDRINUSE') {
        console.error(`❌ Port ${appConfig.port} is already in use`);
      } else {
        console.error('❌ Server error:', error);
      }
      process.exit(1);
    });
    
  } catch (error) {
    console.error('❌ Server startup failed:', error);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Received SIGINT, shutting down gracefully...');
  await databaseService.close();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n🛑 Received SIGTERM, shutting down gracefully...');
  await databaseService.close();
  process.exit(0);
});

// Start the server
startServer();
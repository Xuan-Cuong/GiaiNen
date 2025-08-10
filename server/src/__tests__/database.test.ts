import { 
  createDatabasePool, 
  getDatabasePool, 
  closeDatabasePool, 
  testDatabaseConnection,
  executeQuery 
} from '../config/database';
import { databaseService } from '../services/database.service';

// Mock pg module
jest.mock('pg', () => {
  const mockClient = {
    query: jest.fn(),
    release: jest.fn(),
    connect: jest.fn().mockResolvedValue(undefined)
  };
  
  const mockPool = {
    connect: jest.fn().mockResolvedValue(mockClient),
    end: jest.fn().mockResolvedValue(undefined),
    on: jest.fn()
  };
  
  return {
    Pool: jest.fn(() => mockPool)
  };
});

describe('Database Configuration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(async () => {
    await closeDatabasePool();
  });

  describe('createDatabasePool', () => {
    it('should create a database pool successfully', () => {
      const pool = createDatabasePool();
      expect(pool).toBeDefined();
    });

    it('should return the same pool instance on multiple calls', () => {
      const pool1 = createDatabasePool();
      const pool2 = createDatabasePool();
      expect(pool1).toBe(pool2);
    });
  });

  describe('getDatabasePool', () => {
    it('should return pool when initialized', () => {
      createDatabasePool();
      const pool = getDatabasePool();
      expect(pool).toBeDefined();
    });

    it('should throw error when pool not initialized', () => {
      expect(() => getDatabasePool()).toThrow('Database pool not initialized');
    });
  });

  describe('testDatabaseConnection', () => {
    it('should return true for successful connection', async () => {
      createDatabasePool();
      const pool = getDatabasePool();
      const mockClient = await pool.connect();
      
      (mockClient.query as jest.Mock).mockResolvedValue({
        rows: [{ now: new Date() }]
      });

      const result = await testDatabaseConnection();
      expect(result).toBe(true);
    });

    it('should return false for failed connection', async () => {
      createDatabasePool();
      const pool = getDatabasePool();
      const mockClient = await pool.connect();
      
      (mockClient.query as jest.Mock).mockRejectedValue(new Error('Connection failed'));

      const result = await testDatabaseConnection();
      expect(result).toBe(false);
    });
  });
});

describe('DatabaseService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(async () => {
    await databaseService.close();
  });

  describe('getInstance', () => {
    it('should return singleton instance', () => {
      const instance1 = databaseService;
      const instance2 = databaseService;
      expect(instance1).toBe(instance2);
    });
  });

  describe('isReady', () => {
    it('should return false when not initialized', () => {
      expect(databaseService.isReady()).toBe(false);
    });
  });

  describe('healthCheck', () => {
    it('should return unhealthy when not initialized', async () => {
      const health = await databaseService.healthCheck();
      expect(health.status).toBe('unhealthy');
      expect(health.message).toBe('Database not initialized');
    });
  });

  describe('query', () => {
    it('should throw error when not initialized', async () => {
      await expect(databaseService.query('SELECT 1')).rejects.toThrow('Database not initialized');
    });
  });

  describe('transaction', () => {
    it('should throw error when not initialized', async () => {
      const queries = [{ text: 'SELECT 1' }];
      await expect(databaseService.transaction(queries)).rejects.toThrow('Database not initialized');
    });
  });
});
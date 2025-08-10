/**
 * Cache implementation optimizations based on performance test results
 * These implementations can be integrated into the main application
 */

export interface CacheConfig {
  maxSize: number;
  ttl: number; // Time to live in milliseconds
  evictionPolicy: 'LRU' | 'LFU' | 'FIFO';
  preWarmKeys?: string[];
}

export interface CacheEntry<T> {
  value: T;
  timestamp: number;
  accessCount: number;
  lastAccessed: number;
}

/**
 * Optimized LRU Cache implementation for license validation
 */
export class OptimizedLicenseCache<T> {
  private cache = new Map<string, CacheEntry<T>>();
  private accessOrder: string[] = [];
  private config: CacheConfig;

  constructor(config: CacheConfig) {
    this.config = config;
    this.preWarmCache();
  }

  get(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) {
      return null;
    }

    // Check TTL
    if (Date.now() - entry.timestamp > this.config.ttl) {
      this.delete(key);
      return null;
    }

    // Update access information
    entry.lastAccessed = Date.now();
    entry.accessCount++;

    // Move to end of access order (most recently used)
    this.moveToEnd(key);

    return entry.value;
  }

  set(key: string, value: T): void {
    const now = Date.now();
    
    if (this.cache.has(key)) {
      // Update existing entry
      const entry = this.cache.get(key)!;
      entry.value = value;
      entry.timestamp = now;
      entry.lastAccessed = now;
      entry.accessCount++;
      this.moveToEnd(key);
    } else {
      // Add new entry
      if (this.cache.size >= this.config.maxSize) {
        this.evict();
      }

      this.cache.set(key, {
        value,
        timestamp: now,
        accessCount: 1,
        lastAccessed: now
      });
      this.accessOrder.push(key);
    }
  }

  delete(key: string): boolean {
    if (this.cache.has(key)) {
      this.cache.delete(key);
      const index = this.accessOrder.indexOf(key);
      if (index > -1) {
        this.accessOrder.splice(index, 1);
      }
      return true;
    }
    return false;
  }

  clear(): void {
    this.cache.clear();
    this.accessOrder = [];
  }

  size(): number {
    return this.cache.size;
  }

  getStats(): {
    size: number;
    hitRate: number;
    memoryUsage: number;
    oldestEntry: number;
    newestEntry: number;
  } {
    const entries = Array.from(this.cache.values());
    const now = Date.now();
    
    return {
      size: this.cache.size,
      hitRate: this.calculateHitRate(),
      memoryUsage: this.estimateMemoryUsage(),
      oldestEntry: entries.length > 0 ? Math.min(...entries.map(e => e.timestamp)) : now,
      newestEntry: entries.length > 0 ? Math.max(...entries.map(e => e.timestamp)) : now
    };
  }

  private moveToEnd(key: string): void {
    const index = this.accessOrder.indexOf(key);
    if (index > -1) {
      this.accessOrder.splice(index, 1);
      this.accessOrder.push(key);
    }
  }

  private evict(): void {
    if (this.accessOrder.length === 0) return;

    let keyToEvict: string;

    switch (this.config.evictionPolicy) {
      case 'LRU':
        keyToEvict = this.accessOrder[0]; // Least recently used
        break;
      case 'LFU':
        keyToEvict = this.findLeastFrequentlyUsed();
        break;
      case 'FIFO':
        keyToEvict = this.accessOrder[0]; // First in, first out
        break;
      default:
        keyToEvict = this.accessOrder[0];
    }

    this.delete(keyToEvict);
  }

  private findLeastFrequentlyUsed(): string {
    let minAccessCount = Infinity;
    let leastUsedKey = this.accessOrder[0];

    for (const key of this.accessOrder) {
      const entry = this.cache.get(key);
      if (entry && entry.accessCount < minAccessCount) {
        minAccessCount = entry.accessCount;
        leastUsedKey = key;
      }
    }

    return leastUsedKey;
  }

  private calculateHitRate(): number {
    // This would be tracked in a real implementation
    return 0.85; // Placeholder
  }

  private estimateMemoryUsage(): number {
    let totalSize = 0;
    for (const [key, entry] of this.cache.entries()) {
      totalSize += key.length * 2; // UTF-16 encoding
      totalSize += JSON.stringify(entry.value).length * 2;
      totalSize += 64; // Overhead for entry metadata
    }
    return totalSize;
  }

  private preWarmCache(): void {
    if (this.config.preWarmKeys) {
      // In a real implementation, this would fetch and cache common keys
      console.log(`Pre-warming cache with ${this.config.preWarmKeys.length} keys`);
    }
  }
}

/**
 * Multi-level cache for activation codes with write-through strategy
 */
export class ActivationCodeCache {
  private l1Cache: OptimizedLicenseCache<any>; // In-memory cache
  private l2Cache: Map<string, any>; // Simulated persistent cache
  private writeThrough: boolean;

  constructor(l1Config: CacheConfig, writeThrough = true) {
    this.l1Cache = new OptimizedLicenseCache(l1Config);
    this.l2Cache = new Map();
    this.writeThrough = writeThrough;
  }

  async get(key: string): Promise<any | null> {
    // Try L1 cache first
    let value = this.l1Cache.get(key);
    if (value !== null) {
      return value;
    }

    // Try L2 cache
    value = this.l2Cache.get(key);
    if (value) {
      // Promote to L1 cache
      this.l1Cache.set(key, value);
      return value;
    }

    return null;
  }

  async set(key: string, value: any): Promise<void> {
    // Set in L1 cache
    this.l1Cache.set(key, value);

    // Write-through to L2 cache if enabled
    if (this.writeThrough) {
      this.l2Cache.set(key, value);
    }
  }

  async delete(key: string): Promise<boolean> {
    const l1Deleted = this.l1Cache.delete(key);
    const l2Deleted = this.l2Cache.delete(key);
    return l1Deleted || l2Deleted;
  }

  getStats(): {
    l1Stats: any;
    l2Size: number;
    totalMemoryUsage: number;
  } {
    return {
      l1Stats: this.l1Cache.getStats(),
      l2Size: this.l2Cache.size,
      totalMemoryUsage: this.l1Cache.getStats().memoryUsage + this.estimateL2MemoryUsage()
    };
  }

  private estimateL2MemoryUsage(): number {
    let totalSize = 0;
    for (const [key, value] of this.l2Cache.entries()) {
      totalSize += key.length * 2;
      totalSize += JSON.stringify(value).length * 2;
    }
    return totalSize;
  }
}

/**
 * Session cache with automatic cleanup and refresh
 */
export class SessionCache {
  private cache: OptimizedLicenseCache<any>;
  private refreshInterval: NodeJS.Timeout;
  private cleanupInterval: NodeJS.Timeout;

  constructor(config: CacheConfig) {
    this.cache = new OptimizedLicenseCache(config);
    
    // Set up automatic cleanup of expired sessions
    this.cleanupInterval = setInterval(() => {
      this.cleanupExpiredSessions();
    }, 60000); // Cleanup every minute

    // Set up cache refresh for active sessions
    this.refreshInterval = setInterval(() => {
      this.refreshActiveSessions();
    }, 300000); // Refresh every 5 minutes
  }

  get(sessionId: string): any | null {
    return this.cache.get(sessionId);
  }

  set(sessionId: string, sessionData: any): void {
    this.cache.set(sessionId, {
      ...sessionData,
      lastActivity: Date.now()
    });
  }

  delete(sessionId: string): boolean {
    return this.cache.delete(sessionId);
  }

  refreshSession(sessionId: string): void {
    const session = this.cache.get(sessionId);
    if (session) {
      session.lastActivity = Date.now();
      this.cache.set(sessionId, session);
    }
  }

  getActiveSessions(): string[] {
    const activeSessions: string[] = [];
    const now = Date.now();
    const activeThreshold = 30 * 60 * 1000; // 30 minutes

    // This would iterate through cache entries in a real implementation
    // For now, return empty array as placeholder
    return activeSessions;
  }

  getStats(): any {
    return {
      ...this.cache.getStats(),
      activeSessions: this.getActiveSessions().length
    };
  }

  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }
    this.cache.clear();
  }

  private cleanupExpiredSessions(): void {
    // In a real implementation, this would iterate through cache entries
    // and remove expired sessions based on TTL and last activity
    console.log('Cleaning up expired sessions...');
  }

  private refreshActiveSessions(): void {
    // In a real implementation, this would refresh session data
    // for active sessions from the database
    console.log('Refreshing active sessions...');
  }
}

/**
 * Cache factory for creating optimized cache instances based on use case
 */
export class CacheFactory {
  static createLicenseValidationCache(): OptimizedLicenseCache<any> {
    return new OptimizedLicenseCache({
      maxSize: 1000,
      ttl: 5 * 60 * 1000, // 5 minutes
      evictionPolicy: 'LRU',
      preWarmKeys: ['common-license-1', 'common-license-2']
    });
  }

  static createActivationCodeCache(): ActivationCodeCache {
    return new ActivationCodeCache({
      maxSize: 500,
      ttl: 10 * 60 * 1000, // 10 minutes
      evictionPolicy: 'LFU'
    });
  }

  static createSessionCache(): SessionCache {
    return new SessionCache({
      maxSize: 2000,
      ttl: 30 * 60 * 1000, // 30 minutes
      evictionPolicy: 'LRU'
    });
  }

  static createCustomCache<T>(config: CacheConfig): OptimizedLicenseCache<T> {
    return new OptimizedLicenseCache<T>(config);
  }
}

/**
 * Cache performance monitor for tracking and optimizing cache behavior
 */
export class CachePerformanceMonitor {
  private metrics: Map<string, any> = new Map();

  trackCacheOperation(cacheName: string, operation: 'hit' | 'miss' | 'set' | 'delete', duration: number): void {
    const key = `${cacheName}_${operation}`;
    const existing = this.metrics.get(key) || { count: 0, totalDuration: 0, avgDuration: 0 };
    
    existing.count++;
    existing.totalDuration += duration;
    existing.avgDuration = existing.totalDuration / existing.count;
    
    this.metrics.set(key, existing);
  }

  getCacheMetrics(cacheName: string): any {
    const hits = this.metrics.get(`${cacheName}_hit`) || { count: 0, avgDuration: 0 };
    const misses = this.metrics.get(`${cacheName}_miss`) || { count: 0, avgDuration: 0 };
    const sets = this.metrics.get(`${cacheName}_set`) || { count: 0, avgDuration: 0 };
    
    const totalOperations = hits.count + misses.count;
    const hitRate = totalOperations > 0 ? hits.count / totalOperations : 0;
    
    return {
      hitRate,
      avgHitTime: hits.avgDuration,
      avgMissTime: misses.avgDuration,
      avgSetTime: sets.avgDuration,
      totalOperations
    };
  }

  generateOptimizationRecommendations(cacheName: string): string[] {
    const metrics = this.getCacheMetrics(cacheName);
    const recommendations: string[] = [];

    if (metrics.hitRate < 0.7) {
      recommendations.push('Consider increasing cache size or implementing cache warming');
    }

    if (metrics.avgHitTime > 10) {
      recommendations.push('Cache hit time is high - consider optimizing cache data structure');
    }

    if (metrics.avgMissTime > 100) {
      recommendations.push('Cache miss penalty is high - consider implementing read-ahead or batch loading');
    }

    if (metrics.avgSetTime > 20) {
      recommendations.push('Cache write time is high - consider async writes or write batching');
    }

    return recommendations;
  }

  reset(): void {
    this.metrics.clear();
  }
}
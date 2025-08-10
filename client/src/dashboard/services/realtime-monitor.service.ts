export interface RealtimeEvent {
  type: 'activation' | 'validation' | 'suspicious_activity';
  timestamp: Date;
  data: any;
}

export interface RealtimeMonitorConfig {
  reconnectInterval?: number;
  maxReconnectAttempts?: number;
  heartbeatInterval?: number;
}

export class RealtimeMonitorService {
  private config: RealtimeMonitorConfig;
  private eventListeners: Map<string, Function[]> = new Map();
  private isConnected: boolean = false;
  private reconnectAttempts: number = 0;
  private reconnectTimer?: number;
  private heartbeatTimer?: number;

  constructor(config: RealtimeMonitorConfig = {}) {
    this.config = {
      reconnectInterval: 5000, // 5 seconds
      maxReconnectAttempts: 10,
      heartbeatInterval: 30000, // 30 seconds
      ...config
    };
  }

  /**
   * Start monitoring (simulated real-time updates)
   */
  start(): void {
    this.isConnected = true;
    this.reconnectAttempts = 0;
    
    // Simulate real-time events for demo purposes
    this.startSimulatedEvents();
    
    // Start heartbeat
    this.startHeartbeat();
    
    this.emit('connected', { timestamp: new Date() });
  }

  /**
   * Stop monitoring
   */
  stop(): void {
    this.isConnected = false;
    
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = undefined;
    }
    
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = undefined;
    }
    
    this.emit('disconnected', { timestamp: new Date() });
  }

  /**
   * Add event listener
   */
  on(event: string, callback: Function): void {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, []);
    }
    this.eventListeners.get(event)!.push(callback);
  }

  /**
   * Remove event listener
   */
  off(event: string, callback: Function): void {
    const listeners = this.eventListeners.get(event);
    if (listeners) {
      const index = listeners.indexOf(callback);
      if (index > -1) {
        listeners.splice(index, 1);
      }
    }
  }

  /**
   * Emit event to listeners
   */
  private emit(event: string, data: any): void {
    const listeners = this.eventListeners.get(event);
    if (listeners) {
      listeners.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error('Error in event listener:', error);
        }
      });
    }
  }

  /**
   * Start simulated real-time events (for demo purposes)
   */
  private startSimulatedEvents(): void {
    // Simulate random activation events
    const simulateActivation = () => {
      if (!this.isConnected) return;
      
      // Random chance of generating an event
      if (Math.random() < 0.3) {
        const event: RealtimeEvent = {
          type: 'activation',
          timestamp: new Date(),
          data: {
            id: this.generateId(),
            productName: this.getRandomProduct(),
            deviceFingerprint: this.generateDeviceFingerprint(),
            status: 'active'
          }
        };
        
        this.emit('activation', event);
      }
      
      // Schedule next check
      setTimeout(simulateActivation, 10000 + Math.random() * 20000); // 10-30 seconds
    };

    // Simulate validation events
    const simulateValidation = () => {
      if (!this.isConnected) return;
      
      if (Math.random() < 0.5) {
        const event: RealtimeEvent = {
          type: 'validation',
          timestamp: new Date(),
          data: {
            licenseId: this.generateId(),
            deviceFingerprint: this.generateDeviceFingerprint(),
            success: Math.random() > 0.1 // 90% success rate
          }
        };
        
        this.emit('validation', event);
      }
      
      setTimeout(simulateValidation, 5000 + Math.random() * 15000); // 5-20 seconds
    };

    // Simulate suspicious activity detection
    const simulateSuspiciousActivity = () => {
      if (!this.isConnected) return;
      
      if (Math.random() < 0.1) { // 10% chance
        const activities = [
          {
            type: 'multiple_devices',
            description: 'Activation code used on multiple devices',
            severity: 'medium'
          },
          {
            type: 'rapid_activations',
            description: 'Rapid activations detected from same device',
            severity: 'high'
          },
          {
            type: 'expired_code_usage',
            description: 'Attempt to use expired activation code',
            severity: 'low'
          }
        ];
        
        const activity = activities[Math.floor(Math.random() * activities.length)];
        
        const event: RealtimeEvent = {
          type: 'suspicious_activity',
          timestamp: new Date(),
          data: {
            ...activity,
            details: {
              deviceFingerprint: this.generateDeviceFingerprint(),
              activationCode: this.generateActivationCode()
            }
          }
        };
        
        this.emit('suspicious_activity', event);
      }
      
      setTimeout(simulateSuspiciousActivity, 30000 + Math.random() * 60000); // 30-90 seconds
    };

    // Start simulations
    setTimeout(simulateActivation, 5000);
    setTimeout(simulateValidation, 3000);
    setTimeout(simulateSuspiciousActivity, 15000);
  }

  /**
   * Start heartbeat to maintain connection
   */
  private startHeartbeat(): void {
    this.heartbeatTimer = window.setInterval(() => {
      if (this.isConnected) {
        this.emit('heartbeat', { timestamp: new Date() });
      }
    }, this.config.heartbeatInterval);
  }

  /**
   * Generate random ID
   */
  private generateId(): string {
    return Math.random().toString(36).substring(2, 15);
  }

  /**
   * Generate random device fingerprint
   */
  private generateDeviceFingerprint(): string {
    const chars = '0123456789abcdef';
    let result = '';
    for (let i = 0; i < 32; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  /**
   * Generate random activation code
   */
  private generateActivationCode(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 16; i++) {
      if (i > 0 && i % 4 === 0) result += '-';
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  /**
   * Get random product name
   */
  private getRandomProduct(): string {
    const products = [
      'Premium Document Suite',
      'Media Player Pro',
      'Business Application',
      'Creative Tools',
      'Security Software'
    ];
    return products[Math.floor(Math.random() * products.length)];
  }

  /**
   * Check if service is connected
   */
  isServiceConnected(): boolean {
    return this.isConnected;
  }
}
// Device-related types for Content Licensing System

export interface DeviceFingerprint {
  hardwareId: string;
  osInfo: string;
  browserInfo?: string;
  timestamp: number;
}

export interface DeviceInfo {
  hardwareId: string;
  osInfo: string;
  browserInfo?: string;
  screenResolution?: string;
  timezone?: string;
  language?: string;
}

export interface DeviceValidationResult {
  isValid: boolean;
  reason?: string;
  confidence: number;
}
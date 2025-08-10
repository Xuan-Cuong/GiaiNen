// Test setup file for Jest
import 'jest';
import '@testing-library/jest-dom';

// Mock localStorage for tests
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
  key: jest.fn(),
  length: 0
};

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock
});

// Mock fetch globally
global.fetch = jest.fn();

// Mock canvas for device fingerprinting tests
HTMLCanvasElement.prototype.getContext = jest.fn(() => ({
  textBaseline: '',
  font: '',
  fillText: jest.fn(),
  toDataURL: jest.fn(() => 'data:image/png;base64,mock-canvas-data')
})) as any;

HTMLCanvasElement.prototype.toDataURL = jest.fn(() => 'data:image/png;base64,mock-canvas-data');

// Mock navigator
Object.defineProperty(window, 'navigator', {
  value: {
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    platform: 'Win32'
  },
  writable: true
});

// Reset all mocks before each test
beforeEach(() => {
  jest.clearAllMocks();
});
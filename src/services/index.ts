/**
 * Services Layer
 * 
 * Central export point for all services.
 * Services handle external concerns like API calls, storage, analytics, etc.
 * 
 * Usage:
 * import { apiClient, storage } from '@/services';
 */

// API Client
export { apiClient, ApiClient, ApiError } from './api/client';
export type { ApiResponse } from './api/client';

// Storage Service
export { storage, StorageService, StorageError } from './storage/asyncStorage';

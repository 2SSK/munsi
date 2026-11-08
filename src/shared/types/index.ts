/**
 * Shared Types
 * 
 * Global type definitions shared across the application.
 * Feature-specific types should remain in their respective feature directories.
 */

/**
 * Standard API response wrapper
 */
export interface ApiResponse<T = any> {
  data: T;
  success: boolean;
  message?: string;
  error?: string;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    [key: string]: unknown;
  };
}

/**
 * Theme mode type
 */
export type Theme = 'light' | 'dark' | 'system';

/**
 * Application configuration
 */
export interface AppConfig {
  env: string;
  api: {
    baseUrl: string;
    timeout: number;
  };
  storage: {
    prefix: string;
  };
  features: {
    enableAnalytics: boolean;
    enableCrashReporting: boolean;
  };
}

/**
 * Pagination parameters
 */
export interface PaginationParams {
  page?: number;
  limit?: number;
  offset?: number;
}

/**
 * Sort parameters
 */
export interface SortParams {
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

/**
 * Filter parameters (generic)
 */
export interface FilterParams {
  [key: string]: unknown;
}

/**
 * Query parameters combining pagination, sort, and filter
 */
export interface QueryParams extends PaginationParams, SortParams, FilterParams {}

/**
 * Loading states
 */
export type LoadingState = 'idle' | 'loading' | 'success' | 'error';

/**
 * Async data state
 */
export interface AsyncDataState<T> {
  data: T | null;
  loading: boolean;
  error: Error | null;
}

/**
 * User role types
 */
export type UserRole = 'admin' | 'user' | 'guest';

/**
 * Generic ID types
 */
export type ID = string | number;

/**
 * Nullable type helper
 */
export type Nullable<T> = T | null;

/**
 * Optional type helper
 */
export type Optional<T> = T | undefined;

/**
 * Timestamp types
 */
export interface Timestamps {
  createdAt: string;
  updatedAt: string;
}

/**
 * Soft delete support
 */
export interface SoftDeletable {
  deletedAt: string | null;
}

/**
 * Base entity with timestamps
 */
export interface BaseEntity extends Timestamps {
  id: ID;
}

/**
 * Error types
 */
export interface AppError {
  message: string;
  code?: string;
  statusCode?: number;
  details?: unknown;
}

/**
 * Validation error
 */
export interface ValidationError {
  field: string;
  message: string;
}

/**
 * Form field value types
 */
export type FormFieldValue = string | number | boolean | null | undefined;

/**
 * Form values (generic)
 */
export interface FormValues {
  [key: string]: FormFieldValue;
}

/**
 * Select option type
 */
export interface SelectOption<T = any> {
  label: string;
  value: T;
  disabled?: boolean;
}

/**
 * Key-value pair
 */
export interface KeyValuePair<K = string, V = any> {
  key: K;
  value: V;
}

/**
 * Coordinates
 */
export interface Coordinates {
  latitude: number;
  longitude: number;
}

/**
 * Address type
 */
export interface Address {
  street?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
}

/**
 * File upload type
 */
export interface FileUpload {
  uri: string;
  name: string;
  type: string;
  size?: number;
}

/**
 * Navigation param types helper
 */
export type NavigationParams = Record<string, any>;

/**
 * Generic callback type
 */
export type Callback<T = void> = (value: T) => void;

/**
 * Async callback type
 */
export type AsyncCallback<T = void> = (value: T) => Promise<void>;

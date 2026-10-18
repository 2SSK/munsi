/**
 * Jest Configuration for Munsi
 * 
 * React Native/Expo/NativeWind/Supabase Testing Configuration
 * 
 * Configuration Notes:
 * - Uses jest-expo preset for React Native compatibility
 * - NativeWind v4 components require cssInterop mocking
 * - Path aliases match tsconfig.json for consistency
 * - Coverage thresholds set for production quality
 */

// Dates bucket by the device's local day (shared/utils/occurredAt); pin the
// zone so fixtures stored as UTC instants land on the same day everywhere.
// Set here (not per test) so the workers inherit it before any Date is made.
process.env.TZ = 'Asia/Kolkata';

module.exports = {
  // Expo preset for React Native
  preset: 'jest-expo',

  // Transform node_modules that ship untranspiled code
  transformIgnorePatterns: [
    'node_modules/(?!' +
      // React Native core
      '((jest-)?react-native|@react-native(-community)?)|' +
      // Expo ecosystem
      'expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|' +
      // Navigation
      'react-navigation|@react-navigation/.*|' +
      // Native modules
      '@unimodules/.*|unimodules|' +
      // Additional native packages
      'sentry-expo|native-base|react-native-svg|' +
      // Primitives and UI
      '@rn-primitives/.*|' +
      // Styling
      'nativewind|' +
      // Icons
      'lucide-react-native|' +
      // Animation
      'react-native-reanimated|' +
      // Gestures
      'react-native-gesture-handler' +
    ')',
  ],

  // Runs before test files are imported — sets the Supabase env vars that
  // src/services/supabase/client.ts reads at module scope, so the client is
  // constructible in tests (no global @supabase/supabase-js mock).
  setupFiles: ['<rootDir>/jest-setup.ts'],

  // Setup files run after test framework
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],

  // Test file patterns
  testMatch: [
    '**/__tests__/**/*.(test|spec).[jt]s?(x)',
    '**/?(*.)+(spec|test).[jt]s?(x)',
  ],

  // Directories and patterns to ignore
  testPathIgnorePatterns: [
    '/node_modules/',
    '/android/',
    '/ios/',
    '/dist/',
    '\\.examples\\.tsx$',
    // TEMPORARY: skip *rendering* UI tests — NativeWind v4's cssInterop does not
    // survive this Jest setup. Scoped to the known-broken test BY NAME, not to the
    // whole directory: a blanket '/src/shared/ui/' prefix is a path-prefix match,
    // so it silently swallowed every non-rendering test placed under those dirs
    // too (src/shared/ui/__tests__/touchTargets.test.ts parses class strings and
    // renders nothing, yet never ran). Add new rendering tests here by name.
    'floating-button.test.tsx',
  ],

  // Coverage collection configuration
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    // Exclusions
    '!src/**/*.d.ts',
    '!src/**/*.test.{ts,tsx}',
    '!src/**/*.spec.{ts,tsx}',
    '!src/**/*.examples.{ts,tsx}',
    '!src/app/**/*',           // Expo Router files
    '!src/assets/**/*',        // Static assets
    '!src/data/mockData.ts',   // Legacy mock data
    '!src/shared/ui/**/*',     // UI primitives (NativeWind blocker)
    '!src/test-utils/**/*',    // Test utilities
  ],

  // Coverage thresholds - progressive targets
  // Increase these as test coverage improves
  coverageThreshold: {
    global: {
      statements: 25,
      branches: 10,
      functions: 25,
      lines: 25,
    },
    // Higher thresholds for critical paths
    './src/services/': {
      statements: 45,
      branches: 35,
      functions: 35,
      lines: 45,
    },
    './src/features/personal/hooks/': {
      statements: 60,
      branches: 50,
      functions: 50,
      lines: 60,
    },
    './src/providers/': {
      statements: 65,
      branches: 50,
      functions: 60,
      lines: 65,
    },
  },

  // Path aliases matching tsconfig.json
  moduleNameMapper: {
    // Core aliases
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@/features/(.*)$': '<rootDir>/src/features/$1',
    '^@/shared/(.*)$': '<rootDir>/src/shared/$1',
    '^@/services/(.*)$': '<rootDir>/src/services/$1',
    '^@/providers/(.*)$': '<rootDir>/src/providers/$1',
    '^@/config/(.*)$': '<rootDir>/src/config/$1',
    
    // NativeWind mock - avoid cssInterop Babel issues
    '^nativewind$': '<rootDir>/__mocks__/nativewind.js',
    
    // Style and asset mocks
    '\\.(css|less|sass|scss)$': '<rootDir>/__mocks__/styleMock.js',
    '\\.(jpg|jpeg|png|gif|svg|webp)$': '<rootDir>/__mocks__/fileMock.js',
  },

  // Recognized file extensions
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],

  // Test environment
  testEnvironment: 'node',

  // Global variables
  globals: {
    __DEV__: true,
  },

  // Root directory
  rootDir: '.',

  // Clear mocks between tests
  clearMocks: true,

  // Restore mocks after each test
  restoreMocks: true,

  // Verbose output
  verbose: true,

  // Timeout for async operations
  testTimeout: 10000,
};

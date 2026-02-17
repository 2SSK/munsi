module.exports = {
  preset: 'jest-expo',
  
  // Transform node_modules that need to be transpiled
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg|@rn-primitives/.*|nativewind|lucide-react-native)'
  ],

  // Setup files
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],

  // Test match patterns
  testMatch: [
    '**/__tests__/**/*.(test|spec).[jt]s?(x)',
    '**/?(*.)+(spec|test).[jt]s?(x)'
  ],

  // Ignore patterns
  testPathIgnorePatterns: [
    '/node_modules/',
    '/android/',
    '/ios/',
    '/dist/',
    '\\.examples\\.tsx$', // Ignore example files
    
    // TEMPORARY: Skip UI component tests due to NativeWind v4 + Jest compatibility issue
    // Issue: cssInterop from nativewind causes module factory errors in Jest
    // Revisit: When NativeWind v5 releases or jest-expo provides better support
    '/src/components/ui/', // Skip shadcn/ui components using cssInterop
    '/src/shared/ui/', // Skip shared UI components
    'floating-button.test.tsx', // Skip tests importing UI components with NativeWind
  ],

  // Coverage configuration
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/*.test.{ts,tsx}',
    '!src/**/*.spec.{ts,tsx}',
    '!src/**/*.examples.{ts,tsx}',
    '!src/app/**/*', // Exclude Expo Router files
    '!src/assets/**/*',
    '!src/data/mockData.ts', // Exclude mock data
    '!src/components/ui/**/*', // Exclude UI components (NativeWind blocker)
    '!src/shared/ui/**/*', // Exclude shared UI components
  ],

  // Coverage thresholds (start low, increase over time)
  coverageThreshold: {
    global: {
      statements: 30,
      branches: 20,
      functions: 30,
      lines: 30,
    },
  },

  // Module name mapping for path aliases
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@/features/(.*)$': '<rootDir>/src/features/$1',
    '^@/shared/(.*)$': '<rootDir>/src/shared/$1',
    '^@/services/(.*)$': '<rootDir>/src/services/$1',
    '^@/providers/(.*)$': '<rootDir>/src/providers/$1',
    '^@/config/(.*)$': '<rootDir>/src/config/$1',
    
    // Mock nativewind to avoid cssInterop issues
    '^nativewind$': '<rootDir>/__mocks__/nativewind.js',
    
    // Mock style imports
    '\\.(css)$': '<rootDir>/__mocks__/styleMock.js',
  },

  // Module file extensions
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx'],

  // Test environment
  testEnvironment: 'node',

  // Globals
  globals: {
    __DEV__: true,
  },
};

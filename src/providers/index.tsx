/**
 * Application Providers
 * 
 * Centralized provider composition for the entire app.
 * All global providers should be added here.
 * 
 * Usage in _layout.tsx:
 * import { Providers } from '@/providers';
 * 
 * <Providers>
 *   <App />
 * </Providers>
 */

import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary, FallbackProps } from 'react-error-boundary';
import { View, Text } from 'react-native';
import { PortalHost } from '@rn-primitives/portal';
import { ThemeProvider } from './ThemeProvider';
import { MockDataProvider } from './MockDataProvider';
import { AuthProvider } from './AuthProvider';

interface ProvidersProps {
  children: React.ReactNode;
}

/**
 * Error Fallback Component
 * Displayed when an error boundary catches an error
 */
function ErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
      <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 10, color: '#ef4444' }}>
        Something went wrong
      </Text>
      <Text style={{ fontSize: 14, color: '#6b7280', textAlign: 'center', marginBottom: 20 }}>
        {error instanceof Error && error.message
          ? error.message
          : 'An unexpected error occurred'}
      </Text>
      <Text
        style={{ fontSize: 16, color: '#3b82f6', textDecorationLine: 'underline' }}
        onPress={resetErrorBoundary}
      >
        Try again
      </Text>
    </View>
  );
}

/**
 * Main Providers Component
 * Wraps the app with all necessary providers in the correct order
 * 
 * Provider order (inside-out):
 * 1. SafeAreaProvider - Safe area insets
 * 2. ErrorBoundary - Error handling
 * 3. MockDataProvider - Mock user context (dev mode)
 * 4. ThemeProvider - Theme context
 * 5. PortalHost - Modal/sheet portal
 */
export function Providers({ children }: ProvidersProps) {
  return (
    <SafeAreaProvider>
      <ErrorBoundary FallbackComponent={ErrorFallback}>
        {/* Use mock provider in dev by default; switch to real AuthProvider when
            EXPO_PUBLIC_USE_MOCKS is explicitly set to 'false' in env for staging/prod */}
        {process.env.EXPO_PUBLIC_USE_MOCKS === 'false' ? (
          <AuthProvider>
            <ThemeProvider>
              {children}
              <PortalHost />
            </ThemeProvider>
          </AuthProvider>
        ) : (
          <MockDataProvider>
            <ThemeProvider>
              {children}
              <PortalHost />
            </ThemeProvider>
          </MockDataProvider>
        )}
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

// ==========================================
// Re-exports
// ==========================================

// Theme Provider
export { ThemeProvider, useTheme, useToggleTheme } from './ThemeProvider';
export type { ThemeMode } from './ThemeProvider';

// Mock Data Provider
export { 
  MockDataProvider, 
  useMockUser, 
  useUserId, 
  useIsAuthenticated,
  useIsAuthLoading,
} from './MockDataProvider';

// Real Auth Provider
export { AuthProvider, useAuth } from './AuthProvider';

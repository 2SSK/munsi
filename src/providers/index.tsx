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
import { ErrorBoundary } from 'react-error-boundary';
import { View, Text } from 'react-native';
import { PortalHost } from '@rn-primitives/portal';
import { ThemeProvider } from './ThemeProvider';

interface ProvidersProps {
  children: React.ReactNode;
}

/**
 * Error Fallback Component
 * Displayed when an error boundary catches an error
 */
function ErrorFallback({ error, resetErrorBoundary }: any) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
      <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 10, color: '#ef4444' }}>
        Something went wrong
      </Text>
      <Text style={{ fontSize: 14, color: '#6b7280', textAlign: 'center', marginBottom: 20 }}>
        {error?.message || 'An unexpected error occurred'}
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
 */
export function Providers({ children }: ProvidersProps) {
  return (
    <SafeAreaProvider>
      <ErrorBoundary FallbackComponent={ErrorFallback}>
        <ThemeProvider>
          {children}
          <PortalHost />
        </ThemeProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

// Re-export individual providers and hooks for selective use
export { ThemeProvider, useTheme, useToggleTheme } from './ThemeProvider';
export type { ThemeMode } from './ThemeProvider';

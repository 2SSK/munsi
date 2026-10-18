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
import { useTranslation } from 'react-i18next';
import { ThemeProvider } from './ThemeProvider';
import { AuthProvider } from './AuthProvider';

interface ProvidersProps {
  children: React.ReactNode;
}

/**
 * Error Fallback Component
 * Displayed when an error boundary catches an error
 */
function ErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  const { t } = useTranslation();
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
      <Text className="font-sans-bold" style={{ fontSize: 18, marginBottom: 10, color: '#ef4444' }}>
        {t('errors.somethingWentWrong')}
      </Text>
      <Text className="font-sans" style={{ fontSize: 14, color: '#6b7280', textAlign: 'center', marginBottom: 20 }}>
        {error instanceof Error && error.message
          ? error.message
          : t('errors.unexpectedShort')}
      </Text>
      <Text className="font-sans"
        style={{ fontSize: 16, color: '#3b82f6', textDecorationLine: 'underline' }}
        onPress={resetErrorBoundary}
      >
        {t('common.tryAgain')}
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
 * 3. AuthProvider - Supabase session (Google OAuth)
 * 4. ThemeProvider - Theme context
 * 5. PortalHost - Modal/sheet portal
 */
export function Providers({ children }: ProvidersProps) {
  return (
    <SafeAreaProvider>
      <ErrorBoundary FallbackComponent={ErrorFallback}>
        <AuthProvider>
          <ThemeProvider>
            {children}
            <PortalHost />
          </ThemeProvider>
        </AuthProvider>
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

// Auth Provider
export { AuthProvider, useAuth, useUserId } from './AuthProvider';

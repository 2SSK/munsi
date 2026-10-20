import { ScrollView, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface ConfigErrorScreenProps {
  message: string;
}

/**
 * Full-screen fatal error for a build made without its required env vars.
 * Rendered by the root layout *instead of* the providers, so nothing touches
 * the unconfigured Supabase client. Plain RN styles on purpose: it must not
 * depend on the theme provider, NativeWind or i18n, which are not mounted.
 */
export function ConfigErrorScreen({ message }: ConfigErrorScreenProps): React.JSX.Element {
  const dark = useColorScheme() === 'dark';
  const fg = dark ? '#c0caf5' : '#1a1b26';
  return (
    <SafeAreaView style={[styles.root, { backgroundColor: dark ? '#1a1b26' : '#ffffff' }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View accessibilityRole="alert">
          <Text style={[styles.title, { color: fg }]}>Munsi can't start</Text>
          <Text style={[styles.message, { color: fg }]} testID="config-error-message">
            {message}
          </Text>
          <Text style={[styles.hint, { color: dark ? '#9aa5ce' : '#565f89' }]}>
            This build is missing its environment configuration. Set the EXPO_PUBLIC_ variables
            (for EAS builds: `eas env:create`) and rebuild the app.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  // Weight is never set on styles (see src/shared/theme/__tests__/fonts.test.ts).
  title: { fontSize: 24, marginBottom: 12 },
  message: { fontSize: 16, marginBottom: 12 },
  hint: { fontSize: 14, lineHeight: 20 },
});

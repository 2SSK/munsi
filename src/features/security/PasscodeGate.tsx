import { useCallback, useEffect, useReducer, type ReactNode } from 'react';
import { Alert, AppState, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/providers/AuthProvider';
import { INITIAL_GATE_STATE, gateReducer } from './gateMachine';
import { passcodeService } from './passcodeService';
import { VerifyPasscode } from './components/VerifyPasscode';

interface PasscodeGateProps {
  children: ReactNode;
}

/**
 * App lock. When a passcode is set (and the user is signed in), covers the
 * app with a lock screen on cold start and after more than 60 s in the
 * background (gateMachine.LOCK_AFTER_MS).
 *
 * Children stay mounted under the lock (a full-screen Modal) so navigation
 * state survives a background lock; on cold start nothing of the app is visible until the
 * stored setting has been read (an opaque cover renders instead).
 */
export function PasscodeGate({ children }: PasscodeGateProps) {
  const { t } = useTranslation();
  const { isAuthenticated, signOut } = useAuth();
  const [state, dispatch] = useReducer(gateReducer, INITIAL_GATE_STATE);

  useEffect(() => {
    let alive = true;
    passcodeService
      .isPasscodeEnabled()
      .then((enabled) => {
        if (alive) dispatch({ type: 'resolved', enabled });
      })
      .catch((err) => {
        // Unreadable storage: fail open rather than lock the user out for good.
        console.error('[Security] Read passcode setting failed:', err);
        if (alive) dispatch({ type: 'resolved', enabled: false });
      });
    const unsubscribe = passcodeService.subscribe((enabled) => dispatch({ type: 'enabledChanged', enabled }));
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'background') dispatch({ type: 'background', at: Date.now() });
      else if (next === 'active') dispatch({ type: 'foreground', at: Date.now() });
    });
    return () => subscription.remove();
  }, []);

  const handleUnlocked = useCallback(() => dispatch({ type: 'unlocked' }), []);

  const handleForgot = useCallback(() => {
    Alert.alert(t('passcode.forgotTitle'), t('passcode.forgotBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('passcode.signOut'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await passcodeService.clearPasscode();
              await signOut();
            } catch (err) {
              console.error('[Security] Sign out from lock screen failed:', err);
            }
          })();
        },
      },
    ]);
  }, [signOut, t]);

  // Signed out (login screen): never lock.
  const showLock = isAuthenticated && state.status === 'locked';
  const showCover = isAuthenticated && state.status === 'checking';

  return (
    <View style={styles.fill}>
      {children}
      {showCover ? <View style={StyleSheet.absoluteFill} className="bg-background" /> : null}
      {/* A Modal, not an overlay View, so it also covers any sheet (Modal)
          that was open when the app went to the background. */}
      <Modal
        visible={showLock}
        animationType="none"
        statusBarTranslucent
        // Android back must not dismiss the lock.
        onRequestClose={() => undefined}
      >
        <View className="flex-1 bg-background">
          <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
            <VerifyPasscode
              title={t('passcode.unlockTitle')}
              body={t('passcode.unlockBody')}
              onVerified={handleUnlocked}
              showLogo
              footer={
                <Pressable
                  onPress={handleForgot}
                  accessibilityRole="button"
                  className="h-11 items-center justify-center active:opacity-60"
                >
                  <Text className="font-sans text-[14px] text-muted-foreground">{t('passcode.forgot')}</Text>
                </Pressable>
              }
            />
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });

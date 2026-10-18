import { useState, type ReactNode } from 'react';
import { Pressable, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/utils';
import { PASSCODE_MAX_LENGTH, PASSCODE_MIN_LENGTH, isValidPasscode } from '../passcodeService';
import { PasscodePanel } from './PasscodePanel';

interface CreatePasscodeProps {
  /** Title for the first step ("Set a passcode" / "Enter new passcode"). */
  title: string;
  /** Called with the confirmed code. */
  onCreated: (code: string) => void | Promise<void>;
  busy?: boolean;
  footer?: ReactNode;
}

/**
 * Two steps: pick 4–6 digits (Continue, or auto-advance at 6), then enter
 * them again. A mismatch starts over with a message.
 */
export function CreatePasscode({ title, onCreated, busy, footer }: CreatePasscodeProps) {
  const { t } = useTranslation();
  const [first, setFirst] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState(false);

  const toConfirm = (value: string): void => {
    setFirst(value);
    setCode('');
    setMessage(null);
    setError(false);
  };

  const handleChange = (value: string): void => {
    setCode(value);
    if (error) setError(false);
    if (first === null) {
      if (value.length === PASSCODE_MAX_LENGTH) toConfirm(value);
      return;
    }
    if (value.length < first.length) return;
    if (value === first) {
      void onCreated(value);
    } else {
      setFirst(null);
      setCode('');
      setError(true);
      setMessage(t('passcode.mismatch'));
    }
  };

  const canContinue = first === null && isValidPasscode(code);

  return (
    <PasscodePanel
      title={first === null ? title : t('passcode.confirmTitle')}
      body={first === null ? t('passcode.setBody') : t('passcode.confirmBody')}
      code={code}
      onChange={handleChange}
      dots={first === null ? Math.max(PASSCODE_MIN_LENGTH, code.length) : first.length}
      maxLength={first === null ? PASSCODE_MAX_LENGTH : first.length}
      message={message}
      error={error}
      disabled={busy}
      footer={
        <>
          {first === null ? (
            <Pressable
              onPress={() => (canContinue ? toConfirm(code) : setMessage(t('passcode.tooShort')))}
              disabled={busy}
              accessibilityRole="button"
              accessibilityState={{ disabled: !canContinue }}
              className={cn(
                'bg-primary rounded-full h-12 items-center justify-center active:opacity-60',
                !canContinue && 'opacity-50',
              )}
            >
              <Text className="text-[15px] font-sans-semibold text-primary-foreground">{t('passcode.continue')}</Text>
            </Pressable>
          ) : null}
          {footer}
        </>
      }
    />
  );
}

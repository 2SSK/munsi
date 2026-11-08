import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { PASSCODE_MAX_LENGTH, passcodeService } from '../passcodeService';
import { PasscodePanel } from './PasscodePanel';

interface VerifyPasscodeProps {
  title: string;
  body?: string;
  onVerified: () => void;
  showLogo?: boolean;
  footer?: ReactNode;
}

/**
 * Enter the stored passcode. Submits on the last digit, shows attempts left,
 * and counts down the persisted cooldown after too many wrong codes.
 */
export function VerifyPasscode({ title, body, onVerified, showLogo, footer }: VerifyPasscodeProps) {
  const { t } = useTranslation();
  const [length, setLength] = useState<number>(4);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState<number | null>(null);
  const [, setTick] = useState(0);
  const checking = useRef(false);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const [len, wait] = await Promise.all([
        passcodeService.getPasscodeLength(),
        passcodeService.getCooldownRemaining(),
      ]);
      if (!alive) return;
      if (len) setLength(len);
      if (wait > 0) setCooldownUntil(Date.now() + wait);
    })().catch((err) => console.error('[Security] Load passcode state failed:', err));
    return () => {
      alive = false;
    };
  }, []);

  // Re-render every second while a cooldown runs; clear it when it ends.
  useEffect(() => {
    if (cooldownUntil === null) return undefined;
    const id = setInterval(() => {
      if (Date.now() >= cooldownUntil) {
        setCooldownUntil(null);
        setMessage(null);
        setError(false);
      } else {
        setTick((n) => n + 1);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [cooldownUntil]);

  const submit = useCallback(
    async (value: string) => {
      if (checking.current) return;
      checking.current = true;
      try {
        const result = await passcodeService.verifyPasscode(value);
        if (result.ok || result.reason === 'not-set') {
          setMessage(null);
          setError(false);
          onVerified();
          return;
        }
        setCode('');
        setError(true);
        if (result.reason === 'cooldown') {
          setCooldownUntil(Date.now() + result.retryInMs);
          setMessage(null);
        } else {
          setMessage(t('passcode.wrong', { count: result.attemptsLeft }));
        }
      } catch (err) {
        console.error('[Security] Verify passcode failed:', err);
        setCode('');
        setError(true);
        setMessage(t('common.pleaseTryAgain'));
      } finally {
        checking.current = false;
      }
    },
    [onVerified, t],
  );

  const handleChange = (value: string): void => {
    setCode(value);
    if (error) setError(false);
    if (value.length === length) void submit(value);
  };

  const waitingSeconds =
    cooldownUntil !== null ? Math.max(1, Math.ceil((cooldownUntil - Date.now()) / 1000)) : 0;

  return (
    <PasscodePanel
      title={title}
      body={body}
      code={code}
      onChange={handleChange}
      dots={length}
      maxLength={Math.min(length, PASSCODE_MAX_LENGTH)}
      message={cooldownUntil !== null ? t('passcode.cooldown', { seconds: waitingSeconds }) : message}
      error={error || cooldownUntil !== null}
      disabled={cooldownUntil !== null}
      showLogo={showLogo}
      footer={footer}
    />
  );
}

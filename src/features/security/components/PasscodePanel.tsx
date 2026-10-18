import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { MunsiLogo } from '@/components/brand/MunsiLogo';
import { CONTENT_COLUMN_CLASS } from '@/shared/components/layout/ContentColumn';
import { cn } from '@/shared/utils';
import { PinDots } from './PinDots';
import { PinPad } from './PinPad';

interface PasscodePanelProps {
  title: string;
  body?: string;
  code: string;
  onChange: (code: string) => void;
  /** Dots shown (the stored length when verifying). */
  dots: number;
  maxLength: number;
  message?: string | null;
  error?: boolean;
  disabled?: boolean;
  showLogo?: boolean;
  /** Buttons under the keypad (Continue / Cancel / Forgot). */
  footer?: ReactNode;
}

/** Shared layout for every passcode step: logo, title, dots, message, keypad. */
export function PasscodePanel({
  title,
  body,
  code,
  onChange,
  dots,
  maxLength,
  message,
  error,
  disabled,
  showLogo,
  footer,
}: PasscodePanelProps) {
  return (
    <View className={cn('flex-1 justify-between px-5 pb-4', CONTENT_COLUMN_CLASS)}>
      <View className="items-center pt-10 gap-3">
        {showLogo ? <MunsiLogo size={72} /> : null}
        <Text className="text-[22px] font-sans-semibold tracking-tight text-foreground text-center">{title}</Text>
        {body ? <Text className="font-sans text-[14px] text-muted-foreground text-center">{body}</Text> : null}
        <View className="mt-5">
          <PinDots filled={code.length} total={dots} error={error} />
        </View>
        <Text
          className={cn('font-sans min-h-[20px] text-[13px] text-center', error ? 'text-expense' : 'text-muted-foreground')}
          accessibilityLiveRegion="polite"
        >
          {message ?? ''}
        </Text>
      </View>
      <View className="gap-3">
        <PinPad value={code} onChange={onChange} maxLength={maxLength} disabled={disabled} />
        {footer}
      </View>
    </View>
  );
}

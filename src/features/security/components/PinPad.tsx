import { Pressable, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Delete } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/shared/utils';

interface PinPadProps {
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  disabled?: boolean;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'delete'] as const;

/**
 * Digits-only keypad for passcodes (src/components/NumericKeypad has a
 * decimal key and 2-dp limit for amounts, so it doesn't fit). Same tile
 * styling as NumericKeypad.
 */
export function PinPad({ value, onChange, maxLength, disabled }: PinPadProps) {
  const { t } = useTranslation();

  const press = (key: (typeof KEYS)[number]): void => {
    if (disabled || key === '') return;
    if (key === 'delete') {
      if (value) onChange(value.slice(0, -1));
      return;
    }
    if (value.length >= maxLength) return;
    Haptics.selectionAsync().catch(() => undefined);
    onChange(value + key);
  };

  return (
    <View className="flex-row flex-wrap gap-2 w-full max-w-[360px] self-center">
      {KEYS.map((key, index) =>
        key === '' ? (
          <View key={`blank-${index}`} className="w-[31%] h-14 flex-grow" />
        ) : (
          <Pressable
            key={key}
            onPress={() => press(key)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={key === 'delete' ? t('passcode.deleteA11y') : key}
            className={cn(
              'w-[31%] h-14 rounded-xl items-center justify-center flex-grow active:opacity-80',
              key === 'delete' ? 'bg-muted' : 'bg-secondary',
              disabled && 'opacity-50',
            )}
          >
            {key === 'delete' ? (
              <Icon as={Delete} size={22} className="text-muted-foreground" />
            ) : (
              <Text className="font-mono text-2xl text-foreground">{key}</Text>
            )}
          </Pressable>
        ),
      )}
    </View>
  );
}

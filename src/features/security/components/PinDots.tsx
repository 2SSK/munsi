import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/utils';

interface PinDotsProps {
  filled: number;
  total: number;
  error?: boolean;
}

/** Row of passcode dots: filled ones in the accent (or red on error). */
export function PinDots({ filled, total, error }: PinDotsProps) {
  const { t } = useTranslation();
  return (
    <View
      className="flex-row gap-4 justify-center"
      accessible
      accessibilityLabel={t('passcode.dotsA11y', { filled, total })}
    >
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          className={cn(
            'w-3.5 h-3.5 rounded-full border',
            error
              ? 'border-expense bg-expense'
              : i < filled
                ? 'border-primary bg-primary'
                : 'border-border bg-transparent',
          )}
        />
      ))}
    </View>
  );
}

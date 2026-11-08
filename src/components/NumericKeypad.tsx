import { View, Text, Pressable } from 'react-native';
import { Delete } from 'lucide-react-native';
import { Icon } from '@/shared/ui/icon';
import { CONTENT_COLUMN_CLASS } from '@/shared/components/layout/ContentColumn';

interface NumericKeypadProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  /** Shorter keys and no outer padding, for keypads inside a sheet. */
  compact?: boolean;
}

export function NumericKeypad({ value, onChange, onSubmit, compact }: NumericKeypadProps) {
  const handlePress = (key: string) => {
    if (key === 'delete') {
      onChange(value.slice(0, -1));
    } else if (key === '.') {
      if (!value.includes('.')) {
        onChange(value + key);
      }
    } else {
      // Limit decimal places to 2
      const parts = value.split('.');
      if (parts.length === 2 && parts[1].length >= 2) return;
      onChange(value + key);
    }
  };

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'delete'];

  return (
    <View className={`flex-row flex-wrap ${compact ? 'gap-1.5 py-2' : 'gap-2 p-4'} ${CONTENT_COLUMN_CLASS}`}>
      {keys.map((key) => (
        <Pressable
          key={key}
          onPress={() => handlePress(key)}
          className={`
            w-[30%] ${compact ? 'h-12' : 'h-14 md:h-20'} rounded-xl items-center justify-center flex-grow
            active:opacity-80
            ${key === 'delete'
              ? 'bg-muted'
              : 'bg-secondary'
            }
          `}
        >
          {key === 'delete' ? (
            <Icon as={Delete} size={22} className="text-muted-foreground" />
          ) : (
            <Text className="font-sans-semibold text-xl md:text-2xl text-foreground">{key}</Text>
          )}
        </Pressable>
      ))}
    </View>
  );
}

import { Button, ButtonProps } from '@/components/ui/button';
import { ActivityIndicator, ActivityIndicatorProps, View, Text } from 'react-native';
import { cn } from '@/lib/utils';

// Extending ButtonProps but overriding some or adding new ones
interface PrimaryButtonProps extends ButtonProps {
  loading?: boolean;
  fullWidth?: boolean;
  children: React.ReactNode;
}

export function PrimaryButton({
  children,
  loading = false,
  fullWidth = false,
  className,
  disabled,
  ...props
}: PrimaryButtonProps) {
  
  return (
    <Button
      disabled={disabled || loading}
      className={cn(
        fullWidth && 'w-full',
        className
      )}
      {...props}
    >
      {loading ? (
        <ActivityIndicator size="small" className="mr-2" color="currentColor" />
      ) : null}
      {typeof children === 'string' ? (
        <Text className={cn(props.variant === 'outline' || props.variant === 'ghost' ? 'text-foreground' : 'text-primary-foreground')}>{children}</Text>
      ) : children}
    </Button>
  );
}

import { Button, ButtonProps } from '@/shared/ui/button';
import { ActivityIndicator, View, Text } from 'react-native';
import { cn } from '@/shared/utils';

/**
 * PrimaryButton Component
 * 
 * An enhanced button component with loading state and full-width support.
 * Extends the base Button component from shadcn/ui with additional features:
 * - Loading spinner support
 * - Full-width option
 * - Automatic text color based on variant
 * 
 * @example
 * ```tsx
 * <PrimaryButton loading={isLoading} fullWidth onPress={handleSubmit}>
 *   Submit Form
 * </PrimaryButton>
 * ```
 */

// Extending ButtonProps but overriding some or adding new ones
interface PrimaryButtonProps extends ButtonProps {
  /** Show loading spinner and disable button */
  loading?: boolean;
  /** Make button full width */
  fullWidth?: boolean;
  /** Button content */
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
        <Text className={cn('font-sans', props.variant === 'outline' || props.variant === 'ghost' ? 'text-foreground' : 'text-primary-foreground')}>{children}</Text>
      ) : children}
    </Button>
  );
}

# Component Template

This directory contains templates for creating new React Native components.

## UI Component Template

Use this for creating new primitive UI components.

### File: `ComponentName.tsx`

```typescript
import { forwardRef } from 'react';
import { View, type ViewProps } from 'react-native';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/core/utils';

const componentVariants = cva(
  // Base styles
  'base-styles-here',
  {
    variants: {
      variant: {
        default: 'variant-default-styles',
        secondary: 'variant-secondary-styles',
      },
      size: {
        default: 'size-default-styles',
        sm: 'size-sm-styles',
        lg: 'size-lg-styles',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ComponentNameProps
  extends ViewProps,
    VariantProps<typeof componentVariants> {
  // Add custom props here
  isLoading?: boolean;
}

export const ComponentName = forwardRef<View, ComponentNameProps>(
  ({ className, variant, size, isLoading, children, ...props }, ref) => {
    return (
      <View
        ref={ref}
        className={cn(componentVariants({ variant, size, className }))}
        {...props}
      >
        {children}
      </View>
    );
  }
);

ComponentName.displayName = 'ComponentName';
```

### File: `ComponentName.test.tsx`

```typescript
import { render } from '@testing-library/react-native';
import { ComponentName } from './ComponentName';

describe('ComponentName', () => {
  it('renders correctly', () => {
    const { getByTestId } = render(
      <ComponentName testID="component">Content</ComponentName>
    );
    expect(getByTestId('component')).toBeTruthy();
  });

  it('applies variant styles', () => {
    const { getByTestId } = render(
      <ComponentName testID="component" variant="secondary">
        Content
      </ComponentName>
    );
    expect(getByTestId('component')).toBeTruthy();
  });

  it('applies size styles', () => {
    const { getByTestId } = render(
      <ComponentName testID="component" size="lg">
        Content
      </ComponentName>
    );
    expect(getByTestId('component')).toBeTruthy();
  });
});
```

### File: `index.ts`

```typescript
export { ComponentName, type ComponentNameProps } from './ComponentName';
```

## Feature Component Template

Use this for creating components within a feature module.

### File: `FeatureComponent.tsx`

```typescript
import { memo } from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { Card } from '@/components/ui/card';
import type { FeatureType } from '../types/feature.types';

interface FeatureComponentProps {
  item: FeatureType;
  onPress?: (id: string) => void;
  isSelected?: boolean;
}

export const FeatureComponent = memo(function FeatureComponent({
  item,
  onPress,
  isSelected,
}: FeatureComponentProps) {
  return (
    <Pressable onPress={() => onPress?.(item.id)}>
      <Card className={`p-4 ${isSelected ? 'border-primary' : ''}`}>
        <View>
          <Text className="text-lg font-semibold">{item.name}</Text>
          <Text className="text-sm text-muted-foreground">
            {item.description}
          </Text>
        </View>
      </Card>
    </Pressable>
  );
});
```

## Component Checklist

When creating a new component:

- [ ] Component file created
- [ ] Props interface defined
- [ ] forwardRef used (if needed)
- [ ] displayName set
- [ ] Variants defined (if needed)
- [ ] className prop supported
- [ ] Accessibility props included
- [ ] Test file created
- [ ] Stories created (if using Storybook)
- [ ] Exported from index.ts
- [ ] Documentation added

## Component Patterns

### Loading State

```typescript
interface ComponentProps {
  isLoading?: boolean;
}

export function Component({ isLoading, children }: ComponentProps) {
  if (isLoading) {
    return <Skeleton />;
  }
  return <View>{children}</View>;
}
```

### Error State

```typescript
interface ComponentProps {
  error?: Error | null;
}

export function Component({ error, children }: ComponentProps) {
  if (error) {
    return <ErrorMessage error={error} />;
  }
  return <View>{children}</View>;
}
```

### Empty State

```typescript
interface ComponentProps {
  data: unknown[];
}

export function Component({ data }: ComponentProps) {
  if (data.length === 0) {
    return <EmptyState />;
  }
  return <View>{/* Render data */}</View>;
}
```

## Accessibility Guidelines

Always include:

```typescript
// Screen reader label
<Pressable accessibilityLabel="Delete item" accessibilityRole="button">

// State description
<Switch accessibilityState={{ checked: isEnabled }} />

// Hints
<Button accessibilityHint="Double tap to submit form">

// Labels for inputs
<Input accessibilityLabel="Email address" />
```

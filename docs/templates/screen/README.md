# Screen Template

This directory contains templates for creating new screens in the Munsi application.

## Screen Types

### 1. List Screen

For displaying a list of items.

```typescript
// screens/ItemListScreen.tsx
import { FlatList } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '@/components/Screen';
import { FAB } from '@/components/ui/fab';
import { EmptyState } from '@/components/EmptyState';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { ErrorMessage } from '@/components/ErrorMessage';
import { useItemList } from '../hooks/useItem';
import { ItemCard } from '../components/ItemCard';

export function ItemListScreen() {
  const router = useRouter();
  const { items, isLoading, error, refresh } = useItemList();

  if (isLoading && items.length === 0) {
    return (
      <Screen>
        <LoadingSpinner />
      </Screen>
    );
  }

  if (error) {
    return (
      <Screen>
        <ErrorMessage error={error} onRetry={refresh} />
      </Screen>
    );
  }

  if (items.length === 0) {
    return (
      <Screen>
        <EmptyState
          title="No Items"
          description="Create your first item to get started"
          action={{
            label: 'Add Item',
            onPress: () => router.push('/item/new'),
          }}
        />
        <FAB onPress={() => router.push('/item/new')} />
      </Screen>
    );
  }

  return (
    <Screen>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ItemCard
            item={item}
            onPress={(id) => router.push(`/item/${id}`)}
          />
        )}
        onRefresh={refresh}
        refreshing={isLoading}
        contentContainerStyle={{ paddingBottom: 80 }}
      />
      <FAB onPress={() => router.push('/item/new')} />
    </Screen>
  );
}
```

### 2. Detail Screen

For viewing a single item.

```typescript
// screens/ItemDetailScreen.tsx
import { useState } from 'react';
import { View, ScrollView, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { ErrorMessage } from '@/components/ErrorMessage';
import { useItem } from '../hooks/useItem';
import { useDeleteItem } from '../hooks/useDeleteItem';

interface ItemDetailScreenProps {
  id: string;
}

export function ItemDetailScreen({ id }: ItemDetailScreenProps) {
  const router = useRouter();
  const { item, isLoading, error, refresh } = useItem(id);
  const { deleteItem, isLoading: isDeleting } = useDeleteItem();

  const handleEdit = () => {
    router.push(`/item/${id}/edit`);
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Item',
      'Are you sure you want to delete this item?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteItem(id);
              router.back();
            } catch (err) {
              // Error handled by hook
            }
          },
        },
      ]
    );
  };

  if (isLoading) {
    return (
      <Screen>
        <LoadingSpinner />
      </Screen>
    );
  }

  if (error || !item) {
    return (
      <Screen>
        <ErrorMessage
          error={error || new Error('Item not found')}
          onRetry={refresh}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView className="flex-1">
        <Card className="m-4 p-4">
          <Text className="text-2xl font-bold">{item.name}</Text>
          {item.description && (
            <Text className="text-muted-foreground mt-2">
              {item.description}
            </Text>
          )}
          <Text className="text-sm text-muted-foreground mt-4">
            Created: {new Date(item.createdAt).toLocaleDateString()}
          </Text>
        </Card>
      </ScrollView>

      <View className="p-4 flex-row gap-2">
        <Button variant="outline" onPress={handleEdit} className="flex-1">
          Edit
        </Button>
        <Button
          variant="destructive"
          onPress={handleDelete}
          disabled={isDeleting}
          className="flex-1"
        >
          {isDeleting ? 'Deleting...' : 'Delete'}
        </Button>
      </View>
    </Screen>
  );
}
```

### 3. Create/Edit Screen

For creating or editing an item.

```typescript
// screens/ItemEditScreen.tsx
import { useRouter } from 'expo-router';
import { View, ScrollView } from 'react-native';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/ui/text';
import { ItemForm } from '../components/ItemForm';
import { useCreateItem } from '../hooks/useCreateItem';
import { useUpdateItem } from '../hooks/useUpdateItem';
import { useItem } from '../hooks/useItem';
import type { CreateItemDTO, UpdateItemDTO } from '../types/item.types';

interface ItemEditScreenProps {
  id?: string; // If provided, editing; otherwise, creating
}

export function ItemEditScreen({ id }: ItemEditScreenProps) {
  const router = useRouter();
  const isEditing = !!id;

  const { item, isLoading: isLoadingItem } = useItem(id || '');
  const { create, isLoading: isCreating, error: createError } = useCreateItem();
  const { update, isLoading: isUpdating, error: updateError } = useUpdateItem();

  const isLoading = isCreating || isUpdating;
  const error = createError || updateError;

  const handleSubmit = async (data: CreateItemDTO | UpdateItemDTO) => {
    try {
      if (isEditing && id) {
        await update(id, data as UpdateItemDTO);
      } else {
        await create(data as CreateItemDTO);
      }
      router.back();
    } catch (err) {
      // Error is handled by the hook and displayed in the form
    }
  };

  const handleCancel = () => {
    router.back();
  };

  if (isEditing && isLoadingItem) {
    return (
      <Screen>
        <LoadingSpinner />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView className="flex-1">
        <View className="p-4">
          <Text className="text-2xl font-bold mb-6">
            {isEditing ? 'Edit Item' : 'Create Item'}
          </Text>

          <ItemForm
            initialData={item || undefined}
            onSubmit={handleSubmit}
            onCancel={handleCancel}
            isLoading={isLoading}
            error={error}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}
```

### 4. Settings Screen

For settings and configuration.

```typescript
// screens/SettingsScreen.tsx
import { ScrollView, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/ui/text';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { useThemeStore } from '@/core/theme/themeStore';

export function SettingsScreen() {
  const { theme, setTheme } = useThemeStore();
  const isDark = theme === 'dark';

  const toggleTheme = () => {
    setTheme(isDark ? 'light' : 'dark');
  };

  return (
    <Screen>
      <ScrollView className="flex-1">
        <View className="p-4">
          <Text className="text-lg font-semibold mb-4">Appearance</Text>

          <View className="flex-row items-center justify-between py-3">
            <Text>Dark Mode</Text>
            <Switch checked={isDark} onCheckedChange={toggleTheme} />
          </View>

          <Separator className="my-4" />

          <Text className="text-lg font-semibold mb-4">Data</Text>

          <SettingsButton
            title="Backup Data"
            onPress={() => router.push('/settings/backup')}
          />

          <SettingsButton
            title="Restore Data"
            onPress={() => router.push('/settings/restore')}
          />

          <Separator className="my-4" />

          <Text className="text-sm text-muted-foreground text-center">
            Version 1.0.0
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
}
```

## Screen Checklist

When creating a new screen:

- [ ] Screen component created
- [ ] Props interface defined
- [ ] Loading state handled
- [ ] Error state handled
- [ ] Empty state handled (for lists)
- [ ] Data fetching implemented
- [ ] Navigation configured
- [ ] Back button handled
- [ ] Screen tested on iOS
- [ ] Screen tested on Android
- [ ] Screen exported from feature index
- [ ] Navigation route created

## Screen Patterns

### Pull to Refresh

```typescript
<FlatList
  data={items}
  onRefresh={refresh}
  refreshing={isLoading}
  // ... other props
/>
```

### Infinite Scroll

```typescript
import { FlashList } from '@shopify/flash-list';

<FlashList
  data={items}
  onEndReached={loadMore}
  onEndReachedThreshold={0.5}
  ListFooterComponent={hasMore ? <LoadingSpinner /> : null}
/>
```

### Search Integration

```typescript
const [searchQuery, setSearchQuery] = useState('');
const { items, search } = useItemList();

const handleSearch = useCallback(
  debounce((query: string) => {
    search(query);
  }, 300),
  []
);
```

### Modal Presentation

```typescript
// For modal screens
import { Stack } from 'expo-router';

export default function ModalScreen() {
  return (
    <>
      <Stack.Screen
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <ModalContent />
    </>
  );
}
```

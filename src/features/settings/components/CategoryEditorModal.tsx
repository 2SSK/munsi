import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
} from 'react-native';
import { usePersonalStore } from '@/features/personal/stores/personalStore';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/shared/utils/cn';
import {
  CATEGORY_ICON_OPTIONS,
  DEFAULT_CATEGORY_ICON,
} from '@/features/personal/constants/categoryIcons';
import {
  CATEGORY_COLORS,
  DEFAULT_CATEGORY_COLOR,
} from '@/features/personal/constants/categoryColors';

interface EditingCategory {
  id: string;
  name: string;
  type?: 'expense' | 'income';
  color?: string;
  iconName?: string;
  parentId?: string | null;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  /** When null, creates a new category */
  editing?: EditingCategory | null;
  /** Parent to pre-select when creating a subcategory */
  initialParentId?: string | null;
}

export default function CategoryEditorModal({
  visible,
  onClose,
  editing,
  initialParentId,
}: Props) {
  const categories = usePersonalStore((s) => s.categories);
  const createCategory = usePersonalStore((s) => s.createCategory);
  const updateCategory = usePersonalStore((s) => s.updateCategory);

  const [name, setName] = useState(editing?.name ?? '');
  const [type, setType] = useState<'expense' | 'income'>(
    editing?.type ?? 'expense'
  );
  const [color, setColor] = useState(editing?.color ?? DEFAULT_CATEGORY_COLOR);
  const [iconName, setIconName] = useState(
    editing?.iconName ?? DEFAULT_CATEGORY_ICON
  );
  const [parentId, setParentId] = useState<string | null | undefined>(
    editing?.parentId ?? initialParentId ?? null
  );

  useEffect(() => {
    setName(editing?.name ?? '');
    setType(editing?.type ?? 'expense');
    setColor(editing?.color ?? DEFAULT_CATEGORY_COLOR);
    setIconName(editing?.iconName ?? DEFAULT_CATEGORY_ICON);
    setParentId(editing?.parentId ?? initialParentId ?? null);
  }, [editing, initialParentId, visible]);

  // Parent options: top-level categories of the same type; never self.
  const parentOptions = useMemo(
    () =>
      categories.filter(
        (c) =>
          !c.parentId &&
          c.id !== editing?.id &&
          (c.type === 'expense' || c.type === 'income') &&
          c.type === type
      ),
    [categories, editing, type]
  );

  const handleSave = useCallback(async () => {
    if (!name.trim()) return;

    if (editing) {
      await updateCategory(editing.id, {
        name: name.trim(),
        type,
        color,
        iconName,
        parentId: parentId ?? null,
      });
    } else {
      await createCategory({
        name: name.trim(),
        type,
        color,
        iconName,
        parentId: parentId ?? null,
      });
    }
    onClose();
  }, [color, createCategory, editing, iconName, name, onClose, parentId, type, updateCategory]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View className="flex-1 justify-end">
        <View className="p-4 bg-card rounded-t-2xl border-t border-muted-foreground/10 max-h-[85%]">
          <Text className="text-lg font-semibold mb-2">
            {editing ? 'Edit Category' : 'New Category'}
          </Text>

          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Name */}
            <Text className="text-xs text-muted-foreground mb-1">Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              className="bg-card/90 rounded-md px-3 py-2 mb-3"
              placeholder="e.g. Groceries"
            />

            {/* Type toggle */}
            <Text className="text-xs text-muted-foreground mb-1">Type</Text>
            <View className="flex-row gap-2 mb-3">
              {(['expense', 'income'] as const).map((t) => (
                <Pressable
                  key={t}
                  onPress={() => setType(t)}
                  className={cn(
                    'flex-1 px-3 py-2 rounded-md',
                    type === t ? 'bg-primary' : 'bg-secondary'
                  )}
                >
                  <Text
                    className={cn(
                      'text-center capitalize',
                      type === t
                        ? 'text-primary-foreground font-semibold'
                        : 'text-foreground'
                    )}
                  >
                    {t}
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* Icon palette */}
            <Text className="text-xs text-muted-foreground mb-1">Icon</Text>
            <View className="flex-row flex-wrap gap-1.5 mb-3">
              {CATEGORY_ICON_OPTIONS.map(({ name: iconId, icon: IconComponent }) => {
                const selected = iconName === iconId;
                return (
                  <Pressable
                    key={iconId}
                    onPress={() => setIconName(iconId)}
                    className={cn(
                      'p-2 rounded-lg border',
                      selected
                        ? 'bg-primary/15 border-primary'
                        : 'bg-secondary/40 border-transparent'
                    )}
                    accessibilityRole="button"
                    accessibilityLabel={`${iconId} icon`}
                  >
                    <Icon
                      as={IconComponent}
                      size={18}
                      className={selected ? 'text-primary' : 'text-muted-foreground'}
                    />
                  </Pressable>
                );
              })}
            </View>

            {/* Color palette */}
            <Text className="text-xs text-muted-foreground mb-1">Color</Text>
            <View className="flex-row flex-wrap gap-2 mb-3">
              {CATEGORY_COLORS.map((c) => {
                const selected = color.toUpperCase() === c.toUpperCase();
                return (
                  <Pressable
                    key={c}
                    onPress={() => setColor(c)}
                    className={cn(
                      'w-8 h-8 rounded-full items-center justify-center border border-border/40',
                      selected && 'border-primary border-2'
                    )}
                    style={{ backgroundColor: c }}
                    accessibilityRole="button"
                    accessibilityLabel={`color ${c}`}
                  />
                );
              })}
            </View>

            {/* Parent selector (only when options exist) */}
            {parentOptions.length > 0 && (
              <>
                <Text className="text-xs text-muted-foreground mb-1">Parent</Text>
                <View className="flex-row flex-wrap gap-2 mb-4">
                  <Pressable
                    onPress={() => setParentId(null)}
                    className={cn(
                      'px-3 py-2 rounded-md',
                      parentId == null ? 'bg-primary' : 'bg-secondary'
                    )}
                  >
                    <Text
                      className={cn(
                        parentId == null
                          ? 'text-primary-foreground'
                          : 'text-foreground'
                      )}
                    >
                      None
                    </Text>
                  </Pressable>
                  {parentOptions.map((p) => (
                    <Pressable
                      key={p.id}
                      onPress={() => setParentId(p.id)}
                      className={cn(
                        'px-3 py-2 rounded-md',
                        parentId === p.id ? 'bg-primary' : 'bg-secondary'
                      )}
                    >
                      <Text
                        className={cn(
                          parentId === p.id
                            ? 'text-primary-foreground'
                            : 'text-foreground'
                        )}
                      >
                        {p.name}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </>
            )}
          </ScrollView>

          <View className="flex-row justify-end gap-2 pt-2">
            <Button variant="ghost" onPress={onClose}>
              Cancel
            </Button>
            <Button onPress={handleSave}>
              {editing ? 'Save' : 'Create'}
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}
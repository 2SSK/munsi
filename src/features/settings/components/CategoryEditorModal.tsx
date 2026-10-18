import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { contentColumnStyle } from '@/shared/components/layout/ContentColumn';
import {
  Modal,
  View,
  Text,
  TextInput,
  Pressable,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePersonalStore } from '@/features/personal/stores/personalStore';
import { Icon } from '@/shared/ui/icon';
import { cn } from '@/shared/utils/cn';
import { getColors } from '@/shared/theme';
import { DURATION, EASE_OUT_WORKLET } from '@/shared/theme/motion';
import { useTheme } from '@/providers';
import { useTranslation } from 'react-i18next';
import {
  CATEGORY_ICON_OPTIONS,
  DEFAULT_CATEGORY_ICON,
} from '@/features/personal/constants/categoryIcons';
import {
  CATEGORY_COLORS,
  DEFAULT_CATEGORY_COLOR,
} from '@/features/personal/constants/categoryColors';

const LABEL_CLASS =
  'px-1 text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground';

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
}

/** Selectable pill: secondary at rest, primary only when selected. */
function Chip({ label, selected, onPress }: ChipProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.6}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={cn(
        'h-9 md:h-11 px-4 rounded-full items-center justify-center',
        selected ? 'bg-primary' : 'bg-secondary',
      )}
    >
      <Text
        className={cn(
          'text-[14px] font-sans-medium',
          selected ? 'text-primary-foreground' : 'text-foreground',
        )}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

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
  const insets = useSafeAreaInsets();
  const { isDark } = useTheme();
  const colors = getColors(isDark);
  const { t } = useTranslation();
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
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView
        className="flex-1 justify-end"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          className="absolute inset-0"
          style={{ backgroundColor: colors.overlay }}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        />
        <Animated.View
          entering={SlideInDown.duration(DURATION.normal).easing(EASE_OUT_WORKLET)}
          className="bg-card rounded-t-3xl md:rounded-3xl border-t border-border md:border max-h-[90%]"
          style={[contentColumnStyle, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}
        >
          <View className="items-center pt-2.5 pb-1">
            <View className="w-9 h-1 rounded-full bg-border" />
          </View>
          <Text className="px-5 pt-1 pb-3 text-[17px] font-sans-semibold text-foreground">
            {editing ? t('settings.categories.editor.editTitle') : t('settings.categories.editor.newTitle')}
          </Text>

          <ScrollView
            className="shrink"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="px-5 gap-5 pb-2"
          >
            {/* Name */}
            <View className="gap-2">
              <Text className={LABEL_CLASS}>{t('settings.categories.editor.name')}</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                className="font-sans bg-secondary rounded-xl h-11 px-4 text-[15px] text-foreground"
                placeholder={t('settings.categories.editor.namePlaceholder')}
                placeholderClassName="text-muted-foreground"
              />
            </View>

            {/* Type */}
            <View className="gap-2">
              <Text className={LABEL_CLASS}>{t('settings.categories.editor.type')}</Text>
              <View className="flex-row gap-2">
                {(['expense', 'income'] as const).map((option) => (
                  <Chip key={option} label={t(`transactionTypes.${option}`)} selected={type === option} onPress={() => setType(option)} />
                ))}
              </View>
            </View>

            {/* Icon palette: calm grid of tiles, selected = primary border */}
            <View className="gap-2">
              <Text className={LABEL_CLASS}>{t('settings.categories.editor.icon')}</Text>
              <View className="flex-row flex-wrap gap-2">
                {CATEGORY_ICON_OPTIONS.map(({ name: iconId, icon: IconComponent }) => {
                  const selected = iconName === iconId;
                  return (
                    <TouchableOpacity
                      key={iconId}
                      onPress={() => setIconName(iconId)}
                      activeOpacity={0.6}
                      className={cn(
                        'w-11 h-11 rounded-xl bg-secondary items-center justify-center border',
                        selected ? 'border-primary' : 'border-transparent'
                      )}
                      accessibilityRole="button"
                      accessibilityLabel={t('settings.categories.editor.iconA11y', { name: iconId })}
                      accessibilityState={{ selected }}
                    >
                      <Icon
                        as={IconComponent}
                        size={18}
                        className={selected ? 'text-primary' : 'text-secondary-foreground'}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Colour palette: category colours are data, applied via style */}
            <View className="gap-2">
              <Text className={LABEL_CLASS}>{t('settings.categories.editor.color')}</Text>
              <View className="flex-row flex-wrap gap-2">
                {CATEGORY_COLORS.map((c) => {
                  const selected = color.toUpperCase() === c.toUpperCase();
                  return (
                    <TouchableOpacity
                      key={c}
                      onPress={() => setColor(c)}
                      activeOpacity={0.6}
                      className={cn(
                        'w-11 h-11 rounded-full items-center justify-center border-2',
                        selected ? 'border-primary' : 'border-transparent'
                      )}
                      accessibilityRole="button"
                      accessibilityLabel={t('settings.categories.editor.colorA11y', { color: c })}
                      accessibilityState={{ selected }}
                    >
                      <View className="w-8 h-8 rounded-full" style={{ backgroundColor: c }} />
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Parent selector (only when options exist) */}
            {parentOptions.length > 0 && (
              <View className="gap-2">
                <Text className={LABEL_CLASS}>{t('settings.categories.editor.parent')}</Text>
                <View className="flex-row flex-wrap gap-2">
                  <Chip label={t('settings.categories.editor.none')} selected={parentId == null} onPress={() => setParentId(null)} />
                  {parentOptions.map((p) => (
                    <Chip
                      key={p.id}
                      label={p.name}
                      selected={parentId === p.id}
                      onPress={() => setParentId(p.id)}
                    />
                  ))}
                </View>
              </View>
            )}
          </ScrollView>

          <View className="flex-row gap-3 px-5 pt-4">
            <TouchableOpacity
              onPress={onClose}
              activeOpacity={0.8}
              accessibilityRole="button"
              className="flex-1 bg-secondary rounded-full h-12 items-center justify-center"
            >
              <Text className="text-[15px] font-sans-semibold text-foreground">{t('common.cancel')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleSave}
              activeOpacity={0.8}
              accessibilityRole="button"
              className="flex-1 bg-primary rounded-full h-12 items-center justify-center"
            >
              <Text className="text-[15px] font-sans-semibold text-primary-foreground">
                {editing ? t('common.save') : t('settings.categories.editor.create')}
              </Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

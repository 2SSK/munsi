import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { Sheet } from '@/shared/ui/sheet';
import { cn } from '@/shared/utils';
import { getDateLocale } from '@/i18n';
import { BACKUP_TABLES } from '../types';
import type { RestorePreview } from '../hooks/useBackup';

interface RestorePreviewSheetProps {
  preview: RestorePreview | null;
  isRestoring: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * Staged restore preview: file, per-table counts (new vs replaced) and what
 * the merge does. Nothing is written until "Restore" is pressed.
 */
export function RestorePreviewSheet({ preview, isRestoring, onConfirm, onClose }: RestorePreviewSheetProps) {
  const { t } = useTranslation();
  const exportedAt =
    preview && !Number.isNaN(Date.parse(preview.payload.exportedAt))
      ? format(new Date(preview.payload.exportedAt), `${t('common.longDateFormat')}, HH:mm`, {
          locale: getDateLocale(),
        })
      : null;
  const total = preview ? BACKUP_TABLES.reduce((sum, table) => sum + preview.plan[table].total, 0) : 0;
  const tables = preview ? BACKUP_TABLES.filter((table) => preview.plan[table].total > 0) : [];

  return (
    <Sheet
      visible={preview !== null}
      title={t('backup.restorePreview.title')}
      onClose={isRestoring ? () => undefined : onClose}
      heightClassName="max-h-[85%]"
    >
      {preview && (
        <ScrollView contentContainerClassName="px-4 pb-2 gap-3">
          <View className="bg-background rounded-2xl border border-border overflow-hidden">
            <View className="px-4 py-3.5 flex-row items-center gap-3">
              <Text className="font-sans text-[13px] text-muted-foreground">{t('backup.restorePreview.file')}</Text>
              <Text className="flex-1 text-right text-[15px] font-sans-medium text-foreground" numberOfLines={1}>
                {preview.fileName}
              </Text>
            </View>
            {exportedAt && (
              <View className="px-4 py-3.5 flex-row items-center gap-3 border-t border-border">
                <Text className="font-sans text-[13px] text-muted-foreground">
                  {t('backup.restorePreview.exportedAt')}
                </Text>
                <Text className="flex-1 text-right font-mono text-[14px] tabular-nums text-foreground" numberOfLines={1}>
                  {exportedAt}
                </Text>
              </View>
            )}
          </View>

          <Text className="px-1 text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground">
            {t('backup.restorePreview.what')}
          </Text>
          {total === 0 ? (
            <Text className="font-sans px-1 text-[13px] text-muted-foreground">{t('backup.restorePreview.empty')}</Text>
          ) : (
            <View className="bg-background rounded-2xl border border-border overflow-hidden">
              {tables.map((table, index) => {
                const plan = preview.plan[table];
                return (
                  <View
                    key={table}
                    className={cn('px-4 py-3.5 flex-row items-center gap-3', index > 0 && 'border-t border-border')}
                  >
                    <View className="flex-1">
                      <Text className="text-[15px] font-sans-medium text-foreground">{t(`backup.tables.${table}`)}</Text>
                      <Text className="font-sans text-[13px] text-muted-foreground">
                        {[
                          plan.create > 0 ? t('backup.restorePreview.tableCreate', { count: plan.create }) : null,
                          plan.update > 0 ? t('backup.restorePreview.tableUpdate', { count: plan.update }) : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </View>
                    <Text className="font-mono text-[14px] tabular-nums text-foreground">{plan.total}</Text>
                  </View>
                );
              })}
            </View>
          )}

          <Text className="font-sans px-1 text-[13px] text-muted-foreground">{t('backup.restorePreview.explainer')}</Text>
          {preview.payload.data.settings.currency ||
          preview.payload.data.settings.theme ||
          preview.payload.data.settings.language ? (
            <Text className="font-sans px-1 text-[13px] text-muted-foreground">{t('backup.restorePreview.settingsLine')}</Text>
          ) : null}

          <Pressable
            onPress={onConfirm}
            disabled={isRestoring || total === 0}
            accessibilityRole="button"
            accessibilityState={{ disabled: isRestoring || total === 0, busy: isRestoring }}
            className={cn(
              'bg-primary rounded-full h-12 items-center justify-center active:opacity-60',
              (isRestoring || total === 0) && 'opacity-50',
            )}
          >
            {isRestoring ? (
              <ActivityIndicator size="small" />
            ) : (
              <Text className="text-[15px] text-primary-foreground font-sans-semibold">
                {t('backup.restorePreview.confirm')}
              </Text>
            )}
          </Pressable>
          <Pressable
            onPress={onClose}
            disabled={isRestoring}
            accessibilityRole="button"
            className="bg-secondary rounded-full h-12 items-center justify-center active:opacity-60"
          >
            <Text className="text-[15px] text-foreground font-sans-semibold">{t('common.cancel')}</Text>
          </Pressable>
        </ScrollView>
      )}
    </Sheet>
  );
}

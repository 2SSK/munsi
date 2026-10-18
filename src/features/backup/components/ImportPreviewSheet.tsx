import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Sheet } from '@/shared/ui/sheet';
import { cn } from '@/shared/utils';
import type { ImportPreview } from '../hooks/useBackup';

/** Row errors listed before "+N more". */
const MAX_LISTED_ERRORS = 50;

interface ImportPreviewSheetProps {
  preview: ImportPreview | null;
  progress: { done: number; total: number } | null;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * Excel import preview: how many rows are ready, which rows have problems
 * (row number + reason), then confirm. Only valid rows are written.
 */
export function ImportPreviewSheet({ preview, progress, onConfirm, onClose }: ImportPreviewSheetProps) {
  const { t } = useTranslation();
  const importing = progress !== null;
  const canImport = !!preview && preview.validRows > 0 && !importing;
  const listed = preview ? preview.errors.slice(0, MAX_LISTED_ERRORS) : [];
  const hidden = preview ? preview.errors.length - listed.length : 0;

  return (
    <Sheet
      visible={preview !== null}
      title={t('backup.importPreview.title')}
      onClose={importing ? () => undefined : onClose}
      heightClassName="max-h-[85%]"
    >
      {preview && (
        <ScrollView contentContainerClassName="px-4 pb-2 gap-3">
          <View className="bg-background rounded-2xl border border-border overflow-hidden">
            <View className="px-4 py-3.5 flex-row items-center gap-3">
              <Text className="font-sans text-[13px] text-muted-foreground">{t('backup.importPreview.file')}</Text>
              <Text className="flex-1 text-right text-[15px] font-sans-medium text-foreground" numberOfLines={1}>
                {preview.fileName}
              </Text>
            </View>
            <View className="px-4 py-3.5 flex-row items-center gap-3 border-t border-border">
              <Text className="flex-1 text-[15px] font-sans-medium text-foreground">{t('backup.importPreview.valid')}</Text>
              <Text className="font-mono text-[14px] tabular-nums text-foreground">{preview.validRows}</Text>
            </View>
            <View className="px-4 py-3.5 flex-row items-center gap-3 border-t border-border">
              <Text className="flex-1 text-[15px] font-sans-medium text-foreground">{t('backup.importPreview.invalid')}</Text>
              <Text
                className={cn(
                  'font-mono text-[14px] tabular-nums',
                  preview.errors.length > 0 ? 'text-destructive' : 'text-foreground',
                )}
              >
                {preview.errors.length}
              </Text>
            </View>
          </View>

          {listed.length > 0 && (
            <>
              <Text className="px-1 text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground">
                {t('backup.importPreview.errorsTitle')}
              </Text>
              <View className="bg-background rounded-2xl border border-border overflow-hidden">
                {listed.map((error, index) => (
                  <View
                    key={`${error.row}-${error.code}`}
                    className={cn('px-4 py-3 flex-row items-start gap-3', index > 0 && 'border-t border-border')}
                  >
                    <Text className="w-16 font-mono text-[13px] tabular-nums text-muted-foreground">
                      {t('backup.importPreview.rowError', { row: error.row })}
                    </Text>
                    <Text className="font-sans flex-1 text-[13px] text-destructive">
                      {t(`backup.rowErrors.${error.code}`, { value: error.value })}
                    </Text>
                  </View>
                ))}
                {hidden > 0 && (
                  <View className="px-4 py-3 border-t border-border">
                    <Text className="font-sans text-[13px] text-muted-foreground">
                      {t('backup.importPreview.moreErrors', { count: hidden })}
                    </Text>
                  </View>
                )}
              </View>
            </>
          )}

          <Text className="font-sans px-1 text-[13px] text-muted-foreground">{t('backup.importPreview.onlyTransactions')}</Text>
          {preview.validRows === 0 && (
            <Text className="font-sans px-1 text-[13px] text-destructive">{t('backup.importPreview.nothing')}</Text>
          )}

          <Pressable
            onPress={onConfirm}
            disabled={!canImport}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canImport, busy: importing }}
            className={cn(
              'bg-primary rounded-full h-12 flex-row gap-2 items-center justify-center active:opacity-60',
              !canImport && 'opacity-50',
            )}
          >
            {importing && <ActivityIndicator size="small" />}
            <Text className="text-[15px] text-primary-foreground font-sans-semibold">
              {importing
                ? t('backup.importPreview.importing', { done: progress.done, total: progress.total })
                : t('backup.importPreview.confirm', { count: preview.validRows })}
            </Text>
          </Pressable>
          <Pressable
            onPress={onClose}
            disabled={importing}
            accessibilityRole="button"
            className={cn(
              'bg-secondary rounded-full h-12 items-center justify-center active:opacity-60',
              importing && 'opacity-50',
            )}
          >
            <Text className="text-[15px] text-foreground font-sans-semibold">{t('common.cancel')}</Text>
          </Pressable>
        </ScrollView>
      )}
    </Sheet>
  );
}

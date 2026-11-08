import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { format } from "date-fns";
import {
  CheckCircle,
  Clock,
  FileJson,
  FileSpreadsheet,
  FileUp,
  RotateCcw,
} from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { SettingsHeader, SettingsSection, SettingsRow } from "@/shared/components/settings";
import { CONTENT_COLUMN_CLASS } from "@/shared/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { getColors } from "@/shared/theme";
import { useTheme, type ThemeMode } from "@/providers";
import { getDateLocale, getLanguage, isSupportedLanguage, setLanguage } from "@/i18n";
import { useSettingsStore } from "@/features/settings";
import { usePersonalStore } from "@/features/personal";
import { usePeopleStore } from "@/features/people";
import { useBusinessStore } from "@/features/business";
import { StatementPeriodSheet } from "@/features/business/components/StatementPeriodSheet";
import type { StatementPeriod } from "@/shared/utils/periods";
import { VerifyPasscode, isPasscodeEnabled } from "@/features/security";
import {
  ImportPreviewSheet,
  RestorePreviewSheet,
  useBackup,
  type BackupSettings,
  type ImportCreateInput,
} from "@/features/backup";

const THEME_MODES: readonly ThemeMode[] = ["light", "dark", "system"];

/** Let the period sheet finish dismissing before the share sheet opens (iOS). */
const AFTER_SHEET_CLOSE_MS = 350;

export default function BackupScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { theme, setTheme, isDark } = useTheme();
  const colors = getColors(isDark);
  const currency = useSettingsStore((s) => s.currency);
  const setCurrency = useSettingsStore((s) => s.setCurrency);
  const accounts = usePersonalStore((s) => s.accounts);
  const createTransaction = usePersonalStore((s) => s.createTransaction);
  const createTransfer = usePersonalStore((s) => s.createTransfer);
  const [periodSheetOpen, setPeriodSheetOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  const importAccounts = useMemo(
    () => accounts.map((a) => ({ id: a.id, name: a.name, isActive: a.isActive })),
    [accounts]
  );

  const getSettings = useCallback(
    (): BackupSettings => ({ currency, theme, language: getLanguage() }),
    [currency, theme]
  );

  const applySettings = useCallback(
    async (settings: BackupSettings) => {
      if (settings.currency) setCurrency(settings.currency);
      if (settings.theme && (THEME_MODES as readonly string[]).includes(settings.theme)) {
        setTheme(settings.theme as ThemeMode);
      }
      if (settings.language && isSupportedLanguage(settings.language)) {
        await setLanguage(settings.language);
      }
    },
    [setCurrency, setTheme]
  );

  const refreshAll = useCallback(async () => {
    await Promise.all([
      usePersonalStore.getState().fetchAll(),
      usePeopleStore.getState().fetchPeople(),
      useBusinessStore.getState().fetchAll(),
    ]);
  }, []);

  const createFromImport = useCallback(
    // One refetch at the end (refreshAll), not one per imported row.
    (input: ImportCreateInput) =>
      input.type === 'transfer'
        ? createTransfer(input, { refetch: false })
        : createTransaction(input, { refetch: false }),
    [createTransaction, createTransfer]
  );

  const backup = useBackup({
    getSettings,
    applySettings,
    refreshAll,
    createTransaction: createFromImport,
    accounts: importAccounts,
    currency,
  });

  // A restore rewrites data: when an app passcode is set, ask for it first.
  const [verifyRestoreOpen, setVerifyRestoreOpen] = useState(false);
  const handleConfirmRestore = useCallback(async () => {
    if (await isPasscodeEnabled()) {
      setVerifyRestoreOpen(true);
      return;
    }
    void backup.confirmRestore();
  }, [backup]);

  const handlePeriod = useCallback(
    (period: StatementPeriod) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        timer.current = null;
        backup.exportExcel({ from: period.from, to: period.to });
      }, AFTER_SHEET_CLOSE_MS);
    },
    [backup.exportExcel]
  );

  const lastBackupLabel = backup.lastBackupAt
    ? format(new Date(backup.lastBackupAt), `${t("common.longDateFormat")}, HH:mm`, {
        locale: getDateLocale(),
      })
    : t("backup.never");

  const isBusy = backup.busy !== null;
  const spinner = <ActivityIndicator size="small" color={colors["muted-foreground"]} />;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <SettingsHeader title={t("backup.title")} className={CONTENT_COLUMN_CLASS} />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <SettingsSection title={t("backup.sections.status")}>
          <SettingsRow
            icon={backup.lastBackupAt ? CheckCircle : Clock}
            iconColor={backup.lastBackupAt ? "text-success" : "text-secondary-foreground"}
            title={t("backup.lastBackup")}
            isLast
            rightElement={
              <Text className="font-mono text-[13px] tabular-nums text-muted-foreground">
                {lastBackupLabel}
              </Text>
            }
          />
        </SettingsSection>

        <SettingsSection title={t("backup.sections.backup")}>
          <SettingsRow
            icon={FileJson}
            iconColor="text-primary"
            title={t("backup.backUpNow")}
            description={t("backup.backUpNowDescription")}
            onPress={backup.backUpNow}
            disabled={isBusy}
            rightElement={backup.busy === "backup" ? spinner : undefined}
          />
          <SettingsRow
            icon={RotateCcw}
            title={t("backup.restore")}
            description={t("backup.restoreDescription")}
            onPress={backup.pickRestoreFile}
            disabled={isBusy}
            rightElement={backup.busy === "restore" && !backup.restorePreview ? spinner : undefined}
            isLast
          />
        </SettingsSection>

        <SettingsSection title={t("backup.sections.spreadsheet")}>
          <SettingsRow
            icon={FileSpreadsheet}
            title={t("backup.exportExcel")}
            description={t("backup.exportExcelDescription")}
            onPress={() => setPeriodSheetOpen(true)}
            disabled={isBusy}
            rightElement={backup.busy === "export" ? spinner : undefined}
          />
          <SettingsRow
            icon={FileUp}
            title={t("backup.importExcel")}
            description={t("backup.importExcelDescription")}
            onPress={backup.pickImportFile}
            disabled={isBusy}
            rightElement={backup.busy === "import" && !backup.importPreview ? spinner : undefined}
            isLast
          />
        </SettingsSection>

        <Text className="font-sans px-1 text-[13px] text-muted-foreground">{t("backup.footnote")}</Text>
      </ScrollView>

      <StatementPeriodSheet
        title={t('backup.exportExcel')}
        visible={periodSheetOpen}
        onClose={() => setPeriodSheetOpen(false)}
        onSelect={handlePeriod}
      />

      <Modal
        visible={verifyRestoreOpen}
        animationType="fade"
        onRequestClose={() => setVerifyRestoreOpen(false)}
      >
        <View className="flex-1 bg-background">
          <VerifyPasscode
            title={t("backup.verifyRestoreTitle")}
            body={t("backup.verifyRestoreBody")}
            onVerified={() => {
              setVerifyRestoreOpen(false);
              void backup.confirmRestore();
            }}
            footer={
              <Pressable
                onPress={() => setVerifyRestoreOpen(false)}
                accessibilityRole="button"
                className="h-11 px-5 items-center justify-center"
              >
                <Text className="text-[15px] font-sans-medium text-primary">{t("common.cancel")}</Text>
              </Pressable>
            }
          />
        </View>
      </Modal>

      <RestorePreviewSheet
        preview={backup.restorePreview}
        isRestoring={backup.busy === "restore"}
        onConfirm={handleConfirmRestore}
        onClose={backup.cancelRestore}
      />

      <ImportPreviewSheet
        preview={backup.importPreview}
        progress={backup.importProgress}
        onConfirm={backup.confirmImport}
        onClose={backup.cancelImport}
      />
    </SafeAreaView>
  );
}

import { useState } from "react";
import { ScrollView, Text } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  CheckCircle,
  Cloud,
  Download,
  FileJson,
  FileSpreadsheet,
  RotateCcw,
  Upload,
} from "lucide-react-native";
import {
  SettingsHeader,
  SettingsSection,
  SettingsRow,
  SettingsToggle,
} from "@/shared/components/settings";
import { Icon } from "@/components/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { useTranslation } from "react-i18next";

export default function BackupScreen() {
  const insets = useSafeAreaInsets();
  const [autoBackup, setAutoBackup] = useState(true);
  const { t } = useTranslation();

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <SettingsHeader title={t("settings.backup.title")} className={CONTENT_COLUMN_CLASS} />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <SettingsSection title={t("settings.backup.status")}>
          <SettingsRow
            icon={CheckCircle}
            iconColor="text-success"
            title={t("settings.backup.lastBackup")}
            isLast
            rightElement={
              <Text className="font-mono text-[13px] tabular-nums text-muted-foreground">
                {t("settings.backup.lastBackupValue")}
              </Text>
            }
          />
        </SettingsSection>

        <SettingsSection title={t("settings.backup.cloudBackup")}>
          <SettingsToggle
            icon={Cloud}
            title={t("settings.backup.autoBackup")}
            description={t("settings.backup.autoBackupDescription")}
            value={autoBackup}
            onValueChange={setAutoBackup}
          />
          <SettingsRow
            icon={Upload}
            iconColor="text-primary"
            title={t("settings.backup.backUpNow")}
            showChevron={false}
            onPress={() => console.log("Backup now")}
            isLast
          />
        </SettingsSection>

        <SettingsSection title={t("settings.backup.export")}>
          <SettingsRow
            icon={FileSpreadsheet}
            title={t("settings.backup.exportCsv")}
            onPress={() => console.log("Export CSV")}
            rightElement={<Icon as={Download} size={18} className="text-muted-foreground" />}
          />
          <SettingsRow
            icon={FileJson}
            title={t("settings.backup.exportJson")}
            onPress={() => console.log("Export JSON")}
            rightElement={<Icon as={Download} size={18} className="text-muted-foreground" />}
            isLast
          />
        </SettingsSection>

        <SettingsSection title={t("settings.backup.restore")}>
          <SettingsRow
            icon={RotateCcw}
            title={t("settings.backup.restoreFromBackup")}
            showChevron={false}
            onPress={() => console.log("Restore from backup")}
            isLast
          />
        </SettingsSection>
      </ScrollView>
    </SafeAreaView>
  );
}

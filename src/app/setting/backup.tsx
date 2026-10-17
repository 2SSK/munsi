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

export default function BackupScreen() {
  const insets = useSafeAreaInsets();
  const [autoBackup, setAutoBackup] = useState(true);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <SettingsHeader title="Backup & Restore" className={CONTENT_COLUMN_CLASS} />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <SettingsSection title="Status">
          <SettingsRow
            icon={CheckCircle}
            iconColor="text-success"
            title="Last backup"
            isLast
            rightElement={
              <Text className="font-mono text-[13px] tabular-nums text-muted-foreground">
                Today, 10:30
              </Text>
            }
          />
        </SettingsSection>

        <SettingsSection title="Cloud backup">
          <SettingsToggle
            icon={Cloud}
            title="Auto backup"
            description="Back up daily to cloud"
            value={autoBackup}
            onValueChange={setAutoBackup}
          />
          <SettingsRow
            icon={Upload}
            iconColor="text-primary"
            title="Back up now"
            showChevron={false}
            onPress={() => console.log("Backup now")}
            isLast
          />
        </SettingsSection>

        <SettingsSection title="Export">
          <SettingsRow
            icon={FileSpreadsheet}
            title="Export as CSV"
            onPress={() => console.log("Export CSV")}
            rightElement={<Icon as={Download} size={18} className="text-muted-foreground" />}
          />
          <SettingsRow
            icon={FileJson}
            title="Export as JSON"
            onPress={() => console.log("Export JSON")}
            rightElement={<Icon as={Download} size={18} className="text-muted-foreground" />}
            isLast
          />
        </SettingsSection>

        <SettingsSection title="Restore">
          <SettingsRow
            icon={RotateCcw}
            title="Restore from backup"
            showChevron={false}
            onPress={() => console.log("Restore from backup")}
            isLast
          />
        </SettingsSection>
      </ScrollView>
    </SafeAreaView>
  );
}

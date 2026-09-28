import { View, ScrollView, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Cloud, Download, Upload, Database, CheckCircle } from "lucide-react-native";
import {
  SettingsHeader,
  SettingsSection,
  SettingsButton,
  SettingsRow,
  SettingsToggle,
} from "@/components/settings";
import { Icon } from "@/components/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { cn } from "@/shared/utils";
import { useState } from "react";

export default function BackupScreen() {
  const [autoBackup, setAutoBackup] = useState(true);

  return (
    <SafeAreaView className="flex-1 bg-card" edges={["top"]}>
      <View className="flex-1 bg-background">
        <SettingsHeader title="Backup & Restore" className={CONTENT_COLUMN_CLASS} />

        <ScrollView
          className={cn("flex-1", CONTENT_COLUMN_CLASS)}
          contentContainerClassName="p-5 gap-6"
        >
        {/* Last Backup Status */}
        <View className="bg-card rounded-2xl border border-border/50 overflow-hidden p-4">
          <View className="flex-row items-center gap-3">
            <View className="w-12 h-12 rounded-xl bg-success/10 flex items-center justify-center">
              <Icon as={CheckCircle} size={24} className="text-success" />
            </View>
            <View>
              <Text className="font-medium text-card-foreground">Last Backup</Text>
              <Text className="text-sm text-muted-foreground">Today, 10:30 AM</Text>
            </View>
          </View>
        </View>

        {/* Cloud Backup */}
        <SettingsSection title="Cloud Backup" icon={Cloud}>
          <SettingsToggle
            title="Auto Backup"
            description="Back up daily to cloud"
            value={autoBackup}
            onValueChange={setAutoBackup}
          />

          <View className="px-4 pb-4">
            <SettingsButton
              title="Backup Now"
              icon={Upload}
              onPress={() => console.log("Backup now")}
            />
          </View>
        </SettingsSection>

        {/* Export Data */}
        <SettingsSection title="Export Data" icon={Database}>
          <SettingsRow
            icon={Download}
            iconColor="text-muted-foreground"
            iconBgColor="bg-secondary"
            title="Export as CSV"
            showChevron={false}
            onPress={() => console.log("Export CSV")}
          />
          <SettingsRow
            icon={Download}
            iconColor="text-muted-foreground"
            iconBgColor="bg-secondary"
            title="Export as JSON"
            showChevron={false}
            isLast
            onPress={() => console.log("Export JSON")}
          />
        </SettingsSection>

        {/* Restore */}
        <SettingsSection title="Restore Data" icon={Download}>
          <View className="p-4">
            <SettingsButton
              title="Restore from Backup"
              variant="outline"
              onPress={() => console.log("Restore from backup")}
            />
          </View>
        </SettingsSection>
      </ScrollView>
      </View>
    </SafeAreaView>
  );
}

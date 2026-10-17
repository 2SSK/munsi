import { useState } from "react";
import type { ReactNode } from "react";
import { View, ScrollView, Text, TouchableOpacity } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import {
  CheckCircle,
  ChevronLeft,
  Cloud,
  Download,
  FileJson,
  FileSpreadsheet,
  RotateCcw,
  Upload,
} from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import { Switch } from "@/components/ui/switch";
import { Icon } from "@/components/ui/icon";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { cn } from "@/shared/utils";

function ScreenHeader({ title }: { title: string }) {
  const router = useRouter();
  return (
    <View className={cn("px-3 h-14 flex-row items-center gap-1 bg-background", CONTENT_COLUMN_CLASS)}>
      <TouchableOpacity
        onPress={() => router.back()}
        activeOpacity={0.6}
        className="w-10 h-10 md:w-11 md:h-11 rounded-full items-center justify-center"
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <Icon as={ChevronLeft} size={22} className="text-foreground" />
      </TouchableOpacity>
      <Text className="flex-1 text-[17px] font-semibold text-foreground" numberOfLines={1}>
        {title}
      </Text>
    </View>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text className="px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </Text>
      <View className="bg-card rounded-2xl border border-border overflow-hidden">
        {children}
      </View>
    </View>
  );
}

interface RowProps {
  icon: LucideIcon;
  iconClassName?: string;
  title: string;
  description?: string;
  isFirst?: boolean;
  onPress?: () => void;
  trailing?: ReactNode;
}

function Row({ icon, iconClassName, title, description, isFirst, onPress, trailing }: RowProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.6}
      className={cn(
        "w-full px-4 py-3.5 flex-row items-center gap-3",
        !isFirst && "border-t border-border",
      )}
    >
      <View className="w-10 h-10 rounded-xl bg-secondary items-center justify-center">
        <Icon as={icon} size={18} className={iconClassName ?? "text-secondary-foreground"} />
      </View>
      <View className="flex-1">
        <Text className="text-[15px] font-medium text-foreground" numberOfLines={1}>
          {title}
        </Text>
        {description ? (
          <Text className="text-[13px] text-muted-foreground mt-0.5" numberOfLines={1}>
            {description}
          </Text>
        ) : null}
      </View>
      {trailing}
    </TouchableOpacity>
  );
}

export default function BackupScreen() {
  const insets = useSafeAreaInsets();
  const [autoBackup, setAutoBackup] = useState(true);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <ScreenHeader title="Backup & Restore" />

      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerClassName="px-5 pt-2 gap-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <Group label="Status">
          <Row
            icon={CheckCircle}
            iconClassName="text-success"
            title="Last backup"
            isFirst
            trailing={
              <Text className="font-mono text-[13px] tabular-nums text-muted-foreground">
                Today, 10:30
              </Text>
            }
          />
        </Group>

        <Group label="Cloud backup">
          <Row
            icon={Cloud}
            title="Auto backup"
            description="Back up daily to cloud"
            isFirst
            onPress={() => setAutoBackup(!autoBackup)}
            trailing={
              <Switch
                checked={autoBackup}
                onCheckedChange={setAutoBackup}
                nativeID="toggle-auto-backup"
              />
            }
          />
          <Row
            icon={Upload}
            iconClassName="text-primary"
            title="Back up now"
            onPress={() => console.log("Backup now")}
          />
        </Group>

        <Group label="Export">
          <Row
            icon={FileSpreadsheet}
            title="Export as CSV"
            isFirst
            onPress={() => console.log("Export CSV")}
            trailing={<Icon as={Download} size={18} className="text-muted-foreground" />}
          />
          <Row
            icon={FileJson}
            title="Export as JSON"
            onPress={() => console.log("Export JSON")}
            trailing={<Icon as={Download} size={18} className="text-muted-foreground" />}
          />
        </Group>

        <Group label="Restore">
          <Row
            icon={RotateCcw}
            title="Restore from backup"
            isFirst
            onPress={() => console.log("Restore from backup")}
          />
        </Group>
      </ScrollView>
    </SafeAreaView>
  );
}

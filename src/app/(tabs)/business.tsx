import { useState, useCallback, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { Plus, ChevronRight, Briefcase, TrendingUp } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AddTransactionSheet } from "@/components/AddTransactionSheet";
import { CONTENT_COLUMN_CLASS } from "@/components/layout/ContentColumn";
import { Button } from "@/components/ui/button";
import { FloatingButton } from "@/shared/ui/floating-button";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { Icon } from "@/components/ui/icon";
import {
  useBusinessStore,
  useBusinessesWithStats,
  getTypeLabel,
  formatLastActivity,
  IncomeSourceType,
} from "@/features/business";
import { useCurrency } from "@/features/settings";
import { cn } from "@/lib/utils";

export default function BusinessScreen() {
  const router = useRouter();
  const tabBarHeight = useBottomTabBarHeight();
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [newSourceName, setNewSourceName] = useState("");
  const [newSourceType, setNewSourceType] =
    useState<IncomeSourceType>("salary");
  const [isSaving, setIsSaving] = useState(false);

  const businesses = useBusinessesWithStats();
  const isLoading = useBusinessStore((state) => state.isLoading);
  const error = useBusinessStore((state) => state.error);
  const fetchAll = useBusinessStore((state) => state.fetchAll);
  const createBusiness = useBusinessStore((state) => state.createBusiness);

  const { format } = useCurrency();
  const formatCurrency = (value: number) => format(Math.abs(value));

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleAddSource = useCallback(() => {
    const name = newSourceName.trim();
    if (!name) {
      setShowAddSheet(false);
      setNewSourceName("");
      return;
    }

    setIsSaving(true);
    createBusiness({ name, type: newSourceType })
      .then(() => {
        setShowAddSheet(false);
        setNewSourceName("");
      })
      .catch((error) => {
        console.error("[Business] Add source failed:", error);
      })
      .finally(() => setIsSaving(false));
  }, [createBusiness, newSourceName, newSourceType]);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["bottom"]}>
      <ScrollView
        className={cn("flex-1", CONTENT_COLUMN_CLASS)}
        contentContainerStyle={{ paddingBottom: tabBarHeight + 88 }}
        contentInsetAdjustmentBehavior="never"
      >
        {/* Total Monthly Income Card */}
        <View className="px-5 pb-4 mt-4">
          <View className="bg-card rounded-2xl p-5 border border-border">
            <View className="flex-row items-center gap-2 mb-2">
              <Icon as={TrendingUp} size={14} className="text-success" />
              <Text className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                Monthly income
              </Text>
            </View>
            <Text className="font-mono text-[30px] tabular-nums text-foreground">
              {formatCurrency(
                businesses.reduce((sum, s) => sum + s.monthlyIncome, 0),
              )}
            </Text>
            <Text className="text-[13px] text-muted-foreground mt-1">
              from {businesses.length} sources
            </Text>
          </View>
        </View>

        {/* Income Sources List */}
        <View className="px-5">
          <View className="flex-row items-center justify-between mb-2 px-1">
            <Text className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              Income sources
            </Text>
            <TouchableOpacity
              onPress={() => setShowAddSheet(true)}
              activeOpacity={0.7}
            >
              <Text className="text-sm text-primary font-medium">
                Add
              </Text>
            </TouchableOpacity>
          </View>

          {isLoading ? (
            <View className="py-20 items-center">
              <ActivityIndicator size="small" className="text-muted-foreground" />
              <Text className="text-sm text-muted-foreground mt-3">
                Loading sources...
              </Text>
            </View>
          ) : error ? (
            <View className="items-center justify-center py-20 px-5">
              <View className="w-16 h-16 bg-muted rounded-full items-center justify-center mb-4">
                <Icon
                  as={Briefcase}
                  size={28}
                  className="text-muted-foreground"
                />
              </View>
              <Text className="font-medium text-foreground mb-1">
                Couldn't load income sources
              </Text>
              <Text className="text-sm text-muted-foreground text-center px-10 mb-4">
                {error}
              </Text>
              <TouchableOpacity
                onPress={() => fetchAll()}
                activeOpacity={0.8}
                className="px-4 py-2 bg-primary rounded-full"
              >
                <Text className="text-sm font-medium text-primary-foreground">
                  Try again
                </Text>
              </TouchableOpacity>
            </View>
          ) : businesses.length > 0 ? (
            <View className="bg-card rounded-2xl border border-border overflow-hidden">
              {businesses.map((source, index) => (
                <TouchableOpacity
                  key={source.id}
                  onPress={() => router.push(`/business/${source.id}`)}
                  activeOpacity={0.6}
                  className={cn(
                    "w-full px-4 py-3.5 flex-row items-center gap-3",
                    index > 0 && "border-t border-border",
                  )}
                >
                  {/* Icon */}
                  <View className="w-10 h-10 rounded-xl bg-secondary items-center justify-center">
                    <Icon as={Briefcase} size={18} className="text-secondary-foreground" />
                  </View>

                  {/* Info */}
                  <View className="flex-1">
                    <Text
                      className="text-[15px] font-medium text-foreground"
                      numberOfLines={1}
                    >
                      {source.name}
                    </Text>
                    <Text className="text-[13px] text-muted-foreground mt-0.5" numberOfLines={1}>
                      {getTypeLabel(source.type)} •{" "}
                      {formatLastActivity(source.lastActivity)}
                    </Text>
                  </View>

                  {/* Amount */}
                  <View className="items-end">
                    <Text
                      className={cn(
                        "font-mono text-[14px] tabular-nums",
                        source.monthlyIncome > 0 ? "text-success" : "text-muted-foreground",
                      )}
                    >
                      {source.monthlyIncome > 0 ? "+" : ""}
                      {formatCurrency(source.monthlyIncome)}
                    </Text>
                    <Text className="text-[12px] text-muted-foreground mt-0.5">
                      this month
                    </Text>
                  </View>

                  <Icon
                    as={ChevronRight}
                    size={16}
                    className="text-muted-foreground"
                  />
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <View className="items-center justify-center py-20">
              <View className="w-16 h-16 bg-muted rounded-full items-center justify-center mb-4">
                <Icon
                  as={Briefcase}
                  size={28}
                  className="text-muted-foreground"
                />
              </View>
              <Text className="font-medium text-foreground mb-1">
                No income sources yet
              </Text>
              <Text className="text-sm text-muted-foreground text-center px-10">
                Add your salary, business, or freelance income
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* FAB */}
      <FloatingButton
        bottomOffset={tabBarHeight + 16}
        icon={Plus}
        onPress={() => setShowAddSheet(true)}
        accessibilityLabel="Add income source"
        className="z-50"
      />

      {/* Add Source Sheet */}
      <AddTransactionSheet
        isOpen={showAddSheet}
        onClose={() => setShowAddSheet(false)}
        title="Add Income Source"
      >
        <View className="px-5 gap-4">
          <View>
            <Text className="text-sm text-muted-foreground mb-2 font-medium">
              Name
            </Text>
            <TextInput
              value={newSourceName}
              onChangeText={setNewSourceName}
              placeholder="e.g., Primary Salary"
              placeholderClassName="text-muted-foreground"
              className="w-full bg-secondary text-foreground rounded-xl px-4 py-3.5 border-0 font-medium"
            />
          </View>

          <View>
            <Text className="text-sm text-muted-foreground mb-2 font-medium">
              Type
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {(
                ["salary", "business", "freelance", "investment", "rental", "other"] as IncomeSourceType[]
              ).map((type) => (
                <TouchableOpacity
                  key={type}
                  onPress={() => setNewSourceType(type)}
                  activeOpacity={0.7}
                  className={cn(
                    "px-4 py-2.5 rounded-xl border",
                    newSourceType === type
                      ? "bg-primary border-primary"
                      : "bg-secondary border-transparent",
                  )}
                >
                  <Text
                    className={cn(
                      "font-medium text-sm",
                      newSourceType === type
                        ? "text-primary-foreground"
                        : "text-foreground",
                    )}
                  >
                    {getTypeLabel(type)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View className="mt-2">
            <Button size="lg" onPress={handleAddSource} disabled={isSaving}>
              <Text className="text-primary-foreground font-medium">
                {isSaving ? "Adding..." : "Add Source"}
              </Text>
            </Button>
          </View>
        </View>
      </AddTransactionSheet>
    </SafeAreaView>
  );
}
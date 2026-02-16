import { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
} from "react-native";
import { useRouter } from "expo-router";
import { Plus, ChevronRight, Briefcase, TrendingUp } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AddTransactionSheet } from "@/components/AddTransactionSheet";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { mockIncomeSources, IncomeSource } from "@/data/mockData";
import { cn } from "@/lib/utils";

export default function BusinessScreen() {
  const router = useRouter();
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [newSourceName, setNewSourceName] = useState("");
  const [newSourceType, setNewSourceType] =
    useState<IncomeSource["type"]>("salary");

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(value);

  const totalMonthlyIncome = mockIncomeSources.reduce(
    (sum, s) => sum + s.monthlyIncome,
    0,
  );

  const sourceTypeLabels: Record<IncomeSource["type"], string> = {
    salary: "Salary",
    business: "Business",
    freelance: "Freelance",
    investment: "Investment",
    other: "Other",
  };

  const handleAddSource = () => {
    setShowAddSheet(false);
    setNewSourceName("");
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["bottom"]}>
      <ScrollView
        className="flex-1"
        contentContainerClassName="pb-24"
        contentInsetAdjustmentBehavior="never"
      >
        {/* Total Income Card */}
        <View className="px-5 pb-4 mt-4">
          <View className="bg-card rounded-2xl p-5 border border-border/50">
            <View className="flex-row items-center gap-2 mb-2">
              <Icon as={TrendingUp} size={16} className="text-green-500" />
              <Text className="text-sm font-medium text-green-500">
                Monthly Income
              </Text>
            </View>
            <Text className="text-3xl font-bold tabular-nums text-green-500">
              {formatCurrency(totalMonthlyIncome)}
            </Text>
            <Text className="text-sm text-muted-foreground mt-1">
              From {mockIncomeSources.length} sources
            </Text>
          </View>
        </View>

        {/* Income Sources List */}
        <View className="px-5">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="font-semibold text-foreground text-base">
              Income Sources
            </Text>
            <TouchableOpacity
              onPress={() => setShowAddSheet(true)}
              activeOpacity={0.7}
            >
              <Text className="text-sm text-primary font-medium">
                Add Source
              </Text>
            </TouchableOpacity>
          </View>

          {mockIncomeSources.length > 0 ? (
            <View className="gap-3">
              {mockIncomeSources.map((source) => (
                <TouchableOpacity
                  key={source.id}
                  onPress={() => router.push(`/business/${source.id}`)}
                  activeOpacity={0.7}
                  className="w-full bg-card rounded-xl p-4 border border-border/50 flex-row items-center gap-4"
                >
                  {/* Icon */}
                  <View className="w-12 h-12 rounded-full bg-green-500/15 flex items-center justify-center">
                    <Icon as={Briefcase} size={20} className="text-green-500" />
                  </View>

                  {/* Info */}
                  <View className="flex-1">
                    <Text
                      className="font-semibold text-foreground text-base"
                      numberOfLines={1}
                    >
                      {source.name}
                    </Text>
                    <Text className="text-sm text-muted-foreground mt-0.5">
                      {sourceTypeLabels[source.type]} • {source.lastActivity}
                    </Text>
                  </View>

                  {/* Amount */}
                  <View className="items-end">
                    <Text className="font-semibold text-green-500 text-sm tabular-nums">
                      +{formatCurrency(source.monthlyIncome)}
                    </Text>
                    <Text className="text-xs text-muted-foreground mt-0.5">
                      this month
                    </Text>
                  </View>

                  <Icon
                    as={ChevronRight}
                    size={18}
                    className="text-muted-foreground ml-1"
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
      <TouchableOpacity
        onPress={() => setShowAddSheet(true)}
        activeOpacity={0.8}
        className="absolute bottom-24 right-5 w-14 h-14 bg-primary rounded-full items-center justify-center z-50"
        style={{
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.3,
          shadowRadius: 4.65,
          elevation: 8,
        }}
      >
        <Icon as={Plus} size={24} className="text-primary-foreground" />
      </TouchableOpacity>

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
              placeholderTextColor="#94a3b8"
              className="w-full bg-secondary text-foreground rounded-xl px-4 py-3.5 border-0 font-medium"
            />
          </View>

          <View>
            <Text className="text-sm text-muted-foreground mb-2 font-medium">
              Type
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {(
                Object.entries(sourceTypeLabels) as [
                  IncomeSource["type"],
                  string,
                ][]
              ).map(([type, label]) => (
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
                    {label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View className="mt-2">
            <Button size="lg" onPress={handleAddSource}>
              <Text className="text-primary-foreground font-medium">
                Add Source
              </Text>
            </Button>
          </View>
        </View>
      </AddTransactionSheet>
    </SafeAreaView>
  );
}

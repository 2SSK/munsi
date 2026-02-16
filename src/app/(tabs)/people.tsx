import { useState, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { useRouter } from "expo-router";
import {
  Plus,
  ChevronRight,
  User,
  Search,
  Phone,
  Users,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AddTransactionSheet } from "@/components/AddTransactionSheet";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { mockPeople } from "@/data/mockData";
import { cn } from "@/lib/utils"; // Assuming cn utility exists

export default function PeopleScreen() {
  const router = useRouter();
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [newPersonName, setNewPersonName] = useState("");
  const [newPersonPhone, setNewPersonPhone] = useState("");
  const [newPersonNote, setNewPersonNote] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(Math.abs(value));

  // Filter people based on search
  const filteredPeople = useMemo(() => {
    if (!searchQuery.trim()) return mockPeople;
    const query = searchQuery.toLowerCase();
    return mockPeople.filter(
      (person) =>
        person.name.toLowerCase().includes(query) ||
        person.note?.toLowerCase().includes(query),
    );
  }, [searchQuery]);

  const handleAddPerson = () => {
    // In a real app, this would add the person
    setShowAddSheet(false);
    setNewPersonName("");
    setNewPersonPhone("");
    setNewPersonNote("");
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      {/* Header with Search */}
      <View className="px-5 py-4 bg-background border-b border-border/50 sticky top-0 z-10">
        <View className="relative">
          <View className="absolute left-3 top-3 z-10">
            <Icon as={Search} size={18} className="text-muted-foreground" />
          </View>
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search people..."
            placeholderTextColor="#94a3b8"
            className="w-full bg-secondary text-foreground rounded-xl pl-10 pr-4 py-3 border-0 font-medium"
          />
        </View>
      </View>

      <ScrollView
        className="flex-1 px-5"
        contentContainerClassName="py-4 pb-24"
      >
        {filteredPeople.length > 0 ? (
          <View className="gap-3">
            {filteredPeople.map((person) => (
              <TouchableOpacity
                key={person.id}
                onPress={() => router.push(`/people/${person.id}`)}
                activeOpacity={0.7}
                className="w-full bg-card rounded-xl p-4 border border-border/50 flex-row items-center gap-4"
              >
                {/* Avatar */}
                <View className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center">
                  <Icon as={User} size={20} className="text-muted-foreground" />
                </View>

                {/* Info */}
                <View className="flex-1">
                  <Text
                    className="font-semibold text-foreground text-base"
                    numberOfLines={1}
                  >
                    {person.name}
                  </Text>
                  <Text className="text-sm text-muted-foreground mt-0.5">
                    {person.transactionCount} transactions
                  </Text>
                </View>

                {/* Balance */}
                <View className="items-end">
                  <Text
                    className={cn(
                      "font-semibold text-sm",
                      person.balance > 0
                        ? "text-green-500"
                        : person.balance < 0
                          ? "text-red-500"
                          : "text-muted-foreground",
                    )}
                  >
                    {person.balance > 0
                      ? "They owe"
                      : person.balance < 0
                        ? "You owe"
                        : "Settled"}
                  </Text>
                  {person.balance !== 0 && (
                    <Text
                      className={cn(
                        "text-sm font-medium mt-0.5 tabular-nums",
                        person.balance > 0 ? "text-green-500" : "text-red-500",
                      )}
                    >
                      {formatCurrency(person.balance)}
                    </Text>
                  )}
                </View>

                <Icon
                  as={ChevronRight}
                  size={18}
                  className="text-muted-foreground ml-1"
                />
              </TouchableOpacity>
            ))}
          </View>
        ) : searchQuery ? (
          <View className="items-center justify-center py-20">
            <View className="w-16 h-16 bg-muted rounded-full items-center justify-center mb-4">
              <Icon as={Search} size={28} className="text-muted-foreground" />
            </View>
            <Text className="font-medium text-foreground mb-1">No results</Text>
            <Text className="text-sm text-muted-foreground text-center">
              No people found matching "{searchQuery}"
            </Text>
          </View>
        ) : (
          <View className="items-center justify-center py-20">
            <View className="w-16 h-16 bg-muted rounded-full items-center justify-center mb-4">
              <Icon as={User} size={28} className="text-muted-foreground" />
            </View>
            <Text className="font-medium text-foreground mb-1">
              No people yet
            </Text>
            <Text className="text-sm text-muted-foreground text-center px-10">
              Add people to track shared expenses and balances
            </Text>
          </View>
        )}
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

      {/* Add Person Sheet */}
      <AddTransactionSheet
        isOpen={showAddSheet}
        onClose={() => setShowAddSheet(false)}
        title="Add Person"
      >
        <View className="px-5 gap-4">
          <View>
            <Text className="text-sm text-muted-foreground mb-2 font-medium">
              Name
            </Text>
            <TextInput
              value={newPersonName}
              onChangeText={setNewPersonName}
              placeholder="Enter name"
              placeholderTextColor="#94a3b8"
              className="w-full bg-secondary text-foreground rounded-xl px-4 py-3.5 border-0 font-medium"
            />
          </View>

          <View>
            <Text className="text-sm text-muted-foreground mb-2 font-medium">
              Phone Number
            </Text>
            <View className="flex-row gap-2">
              <View className="flex-1 relative">
                <View className="absolute left-3 top-3.5 z-10">
                  <Icon
                    as={Phone}
                    size={16}
                    className="text-muted-foreground"
                  />
                </View>
                <TextInput
                  value={newPersonPhone}
                  onChangeText={setNewPersonPhone}
                  placeholder="Enter phone number"
                  keyboardType="phone-pad"
                  placeholderTextColor="#94a3b8"
                  className="w-full bg-secondary text-foreground rounded-xl pl-10 pr-4 py-3.5 border-0 font-medium"
                />
              </View>
              <TouchableOpacity
                className="w-12 h-12 bg-secondary rounded-xl items-center justify-center"
                activeOpacity={0.7}
              >
                <Icon as={Users} size={20} className="text-muted-foreground" />
              </TouchableOpacity>
            </View>
          </View>

          <View>
            <Text className="text-sm text-muted-foreground mb-2 font-medium">
              Note (optional)
            </Text>
            <TextInput
              value={newPersonNote}
              onChangeText={setNewPersonNote}
              placeholder="e.g., Roommate, Friend"
              placeholderTextColor="#94a3b8"
              className="w-full bg-secondary text-foreground rounded-xl px-4 py-3.5 border-0 font-medium"
            />
          </View>

          <View className="mt-2">
            <Button size="lg" onPress={handleAddPerson}>
              <Text className="text-primary-foreground font-medium">
                Add Person
              </Text>
            </Button>
          </View>
        </View>
      </AddTransactionSheet>
    </SafeAreaView>
  );
}

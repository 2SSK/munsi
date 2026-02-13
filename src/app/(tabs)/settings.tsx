import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { View, Text } from "react-native";
import { useRouter } from "expo-router";
import { Moon, Sun, Monitor } from "lucide-react-native";
import { useTheme } from "@/lib/theme";

export default function Settings() {
  const router = useRouter();
  const { isDark, themeMode, setThemeMode } = useTheme();

  return (
    <View className="flex-1 bg-background">
      <View className="px-4 pt-8 pb-4">
        <Text className="text-foreground text-3xl font-heading mb-6">
          Settings
        </Text>
        
        {/* Appearance Section */}
        <View className="bg-card rounded-2xl p-4 border border-border">
          <View className="flex-row items-center gap-3 mb-4">
            <View className="w-10 h-10 rounded-full bg-primary/10 items-center justify-center">
              <Icon 
                as={isDark ? Moon : Sun} 
                className="text-primary" 
                size={20} 
              />
            </View>
            <View>
              <Text className="text-card-foreground font-medium text-base">
                Appearance
              </Text>
              <Text className="text-muted-foreground text-sm">
                Customize your interface theme
              </Text>
            </View>
          </View>

          <View className="flex-row gap-2">
            {(['light', 'dark', 'system'] as const).map((mode) => {
              const isActive = themeMode === mode;
              return (
                <Button
                  key={mode}
                  variant={isActive ? "default" : "outline"}
                  size="sm"
                  onPress={() => setThemeMode(mode)}
                  className="flex-1"
                >
                  <View className="flex-row items-center gap-2">
                    {mode === 'light' && <Icon as={Sun} size={16} className={isActive ? "text-primary-foreground" : "text-foreground"} />}
                    {mode === 'dark' && <Icon as={Moon} size={16} className={isActive ? "text-primary-foreground" : "text-foreground"} />}
                    {mode === 'system' && <Icon as={Monitor} size={16} className={isActive ? "text-primary-foreground" : "text-foreground"} />}
                    <Text className={isActive ? "text-primary-foreground" : "text-foreground"}>
                      {mode.charAt(0).toUpperCase() + mode.slice(1)}
                    </Text>
                  </View>
                </Button>
              );
            })}
          </View>
        </View>
      </View>

      {/* Navigation */}
      <View className="flex-1 justify-center items-center px-4">
        <Button
          variant="outline"
          onPress={() => router.push("/")}
        >
          <Text className="text-foreground">Go to Home</Text>
        </Button>
      </View>
    </View>
  );
}

import { View, Text, TouchableOpacity } from "react-native";
import { Delete } from "lucide-react-native";
import { useCallback } from "react";

interface NumericKeypadProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
}

const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "delete"];

export function NumericKeypad({ value, onChange, onSubmit }: NumericKeypadProps) {
  const handlePress = useCallback(
    (key: string) => {
      if (key === "delete") {
        onChange(value.slice(0, -1));
      } else if (key === ".") {
        if (!value.includes(".")) {
          onChange(value + key);
        }
      } else {
        // Limit decimal places to 2
        const parts = value.split(".");
        if (parts.length === 2 && parts[1].length >= 2) return;

        // Limit total length
        if (value.replace(".", "").length >= 9) return;

        onChange(value + key);
      }
    },
    [value, onChange]
  );

  return (
    <View className="px-4 mb-4">
      <View className="flex-row flex-wrap justify-between">
        {keys.map((key) => (
          <TouchableOpacity
            key={key}
            onPress={() => handlePress(key)}
            className={`w-[31%] h-16 rounded-2xl mb-3 items-center justify-center active:scale-95 active:opacity-80 ${
              key === "delete" ? "bg-muted" : "bg-secondary"
            }`}
            activeOpacity={0.7}
          >
            {key === "delete" ? (
              <Delete size={24} className="text-muted-foreground" />
            ) : (
              <Text
                className={`font-semibold text-2xl text-foreground ${
                  key === "." ? "text-3xl pb-2" : ""
                }`}
              >
                {key}
              </Text>
            )}
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

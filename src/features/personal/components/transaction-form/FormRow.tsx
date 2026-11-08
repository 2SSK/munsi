import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { ChevronRight, type LucideIcon } from "lucide-react-native";

import { Icon } from "@/shared/ui/icon";
import { cn } from "@/shared/utils/cn";

interface FormRowProps {
  icon: LucideIcon;
  /** Tile tint for a category's own colour; defaults to the neutral tile. */
  tint?: string;
  label: string;
  /** Rendered value; `placeholder` shows instead when absent. */
  value?: ReactNode;
  placeholder?: string;
  /** Right-aligned secondary text (e.g. an account balance). */
  meta?: string;
  onPress?: () => void;
  first?: boolean;
  /** Replaces the value/chevron area (inputs, thumbnails). */
  children?: ReactNode;
}

/**
 * One row of the grouped details card: icon tile, small label above the
 * value, optional meta and chevron. Rows after the first draw a hairline.
 */
export function FormRow({
  icon,
  tint,
  label,
  value,
  placeholder,
  meta,
  onPress,
  first,
  children,
}: FormRowProps) {
  const body = (
    <>
      <View
        className="w-10 h-10 rounded-xl items-center justify-center bg-secondary"
        style={tint ? { backgroundColor: `${tint}26` } : undefined}
      >
        <Icon
          as={icon}
          size={18}
          className={tint ? undefined : "text-secondary-foreground"}
          color={tint}
        />
      </View>
      <View className="flex-1">
        <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.08em] text-muted-foreground">
          {label}
        </Text>
        {children ?? (
          <Text
            className={cn(
              "font-sans text-[15px] mt-0.5",
              value ? "text-foreground font-sans-medium" : "text-muted-foreground",
            )}
            numberOfLines={1}
          >
            {value ?? placeholder}
          </Text>
        )}
      </View>
      {meta ? (
        <Text className="font-mono text-[13px] tabular-nums text-muted-foreground">
          {meta}
        </Text>
      ) : null}
      {onPress && !children ? (
        <Icon as={ChevronRight} size={16} className="text-muted-foreground" />
      ) : null}
    </>
  );

  const className = cn(
    "flex-row items-center gap-3 px-4 py-3",
    !first && "border-t border-border",
  );

  return onPress ? (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={cn(className, "active:bg-foreground/[0.03]")}
    >
      {body}
    </Pressable>
  ) : (
    <View className={className}>{body}</View>
  );
}

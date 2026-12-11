import { colors } from "@/constants/Colors";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import {
  BottomTabBarHeightCallbackContext,
  type BottomTabBarProps,
} from "expo-router/tabs";
import { use, useEffect } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

const theme = colors.light;

/** Height of the row of tab items, not counting the bottom safe-area inset. */
export const TAB_BAR_CONTENT_HEIGHT = 64;

const ACTIVE_COLOR = theme.text.primary;
const INACTIVE_COLOR = theme.text.secondary;
const PILL_COLOR = "rgba(91, 159, 232, 0.16)"; // accent.primary, softened
const ICON_SIZE = 22;

// Android: without a BlurTargetView, expo-blur only draws a translucent layer,
// so skip the blur there and use a near-solid gradient for legibility.
const USE_BLUR = Platform.OS === "ios";

// White frosted glass that firms up toward the bottom edge.
const GRADIENT_COLORS = USE_BLUR
  ? ([
      "rgba(255, 255, 255, 0.55)",
      "rgba(255, 255, 255, 0.78)",
      "rgba(255, 255, 255, 0.94)",
    ] as const)
  : ([
      "rgba(255, 255, 255, 0.94)",
      "rgba(255, 255, 255, 0.98)",
      "#FFFFFF",
    ] as const);
const GRADIENT_LOCATIONS = [0, 0.5, 1] as const;

function triggerHaptic() {
  if (Platform.OS === "ios") {
    void Haptics.selectionAsync();
  } else if (Platform.OS === "android") {
    void Haptics.performAndroidHapticsAsync(
      Haptics.AndroidHaptics.Segment_Tick,
    );
  }
}

type TabItemProps = {
  label: string;
  focused: boolean;
  icon: BottomTabBarProps["descriptors"][string]["options"]["tabBarIcon"];
  accessibilityLabel?: string;
  testID?: string;
  onPress: () => void;
  onLongPress: () => void;
};

function TabItem({
  label,
  focused,
  icon,
  accessibilityLabel,
  testID,
  onPress,
  onLongPress,
}: TabItemProps) {
  const progress = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    progress.value = withSpring(focused ? 1 : 0, {
      damping: 18,
      stiffness: 260,
    });
  }, [focused, progress]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [0, -1]) },
      { scale: interpolate(progress.value, [0, 1], [1, 1.06]) },
    ],
  }));
  const pillStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scaleX: interpolate(progress.value, [0, 1], [0.6, 1]) }],
  }));

  const color = focused ? ACTIVE_COLOR : INACTIVE_COLOR;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
      style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
      hitSlop={{ top: 6, bottom: 6 }}
    >
      <Animated.View style={[styles.pill, pillStyle]} />
      <Animated.View style={iconStyle}>
        {icon?.({ focused, color, size: ICON_SIZE })}
      </Animated.View>
      <Text
        numberOfLines={1}
        style={[styles.label, { color }, focused && styles.labelFocused]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export default function BlurTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  // Lets screens read the bar's height via useBottomTabBarHeight().
  const onHeightChange = use(BottomTabBarHeightCallbackContext);

  const handleLayout = (e: LayoutChangeEvent) => {
    onHeightChange?.(e.nativeEvent.layout.height);
  };

  return (
    <View style={styles.shadow} onLayout={handleLayout}>
      <View style={[styles.container, { paddingBottom: insets.bottom }]}>
        {USE_BLUR && (
          <BlurView
            intensity={60}
            tint="systemUltraThinMaterialLight"
            style={StyleSheet.absoluteFill}
          />
        )}
        <LinearGradient
          colors={GRADIENT_COLORS}
          locations={GRADIENT_LOCATIONS}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <View style={styles.hairline} pointerEvents="none" />

        <View style={styles.row} accessibilityRole="tablist">
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const focused = index === state.index;
            const label =
              typeof options.tabBarLabel === "string"
                ? options.tabBarLabel
                : (options.title ?? route.name);

            const onPress = () => {
              const event = emitter.emit({
                type: "tabPress",
                target: route.key,
                canPreventDefault: true,
              });
              if (!focused && !event.defaultPrevented) {
                triggerHaptic();
                navigateToTab(route.key);
              }
            };

            const onLongPress = () => {
              emitter.emit({ type: "tabLongPress", target: route.key });
            };

            return (
              <TabItem
                key={route.key}
                label={label}
                focused={focused}
                icon={options.tabBarIcon}
                accessibilityLabel={options.tabBarAccessibilityLabel}
                testID={options.tabBarButtonTestID}
                onPress={onPress}
                onLongPress={onLongPress}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    // Android needs a solid background to draw the elevation shadow.
    backgroundColor: USE_BLUR ? "transparent" : "#FFFFFF",
    shadowColor: "#1E3A5F",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 12,
  },
  container: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    overflow: "hidden",
  },
  hairline: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.border.subtle,
  },
  row: {
    flexDirection: "row",
    height: TAB_BAR_CONTENT_HEIGHT,
    paddingHorizontal: 8,
    paddingVertical: 7,
  },
  item: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    marginHorizontal: 2,
  },
  itemPressed: {
    opacity: 0.7,
  },
  label: {
    fontSize: 11,
    fontWeight: "500",
    letterSpacing: 0.1,
  },
  labelFocused: {
    fontWeight: "700",
  },
  pill: {
    ...StyleSheet.absoluteFill,
    borderRadius: 14,
    backgroundColor: PILL_COLOR,
  },
});

import { colors } from "@/constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import {
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const theme = colors.light;

// ---- Tweakables -------------------------------------------------------------

/** Diameter of the compact circular FAB. */
export const FAB_SIZE = 58;
/** Height of the expanded full-width button (and of its slot in the list). */
export const EXPANDED_HEIGHT = 52;
/** Expand once the list's end is within this many px of the viewport bottom. */
export const DEFAULT_THRESHOLD = 20;

const EXPANDED_RADIUS = 16;
const ICON_SIZE = 22;
const ICON_SCALE_COMPACT = 1.3; // the icon is drawn a bit larger on the FAB
const LABEL_MAX_WIDTH = 220; // must exceed the widest label you pass in
const LABEL_SLIDE = 10; // px the label slides in from

// Critically damped-ish spring: snappy, no overshoot on width.
const SPRING = { damping: 22, stiffness: 240, mass: 0.9 } as const;

// ---- Hook -------------------------------------------------------------------

type Options = {
  /**
   * Distance from the bottom of the list viewport to the bottom of both
   * button states. Must equal the list's contentContainerStyle paddingBottom
   * so the expanded button lines up with its slot.
   * Defaults to the bottom safe-area inset + 16.
   */
  bottomOffset?: number;
  /** Horizontal inset of the button from the list edges. */
  horizontalInset?: number;
  /** See DEFAULT_THRESHOLD. */
  threshold?: number;
};

export type MorphingFabController = {
  /** 0 = compact FAB, 1 = expanded button. Spring-animated. */
  progress: SharedValue<number>;
  scrollY: SharedValue<number>;
  contentHeight: SharedValue<number>;
  viewport: SharedValue<{ width: number; height: number }>;
  bottomOffset: number;
  horizontalInset: number;
  /**
   * Pass to the list's onScroll. Deliberately a plain JS handler: the worklet
   * handler from useAnimatedScrollHandler never received events from
   * Animated.FlatList, so scrollY stayed 0 and the FAB never expanded.
   */
  scrollHandler: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** Pass to the list's onLayout. */
  onLayout: (e: LayoutChangeEvent) => void;
  /** Pass to the list's onContentSizeChange. */
  onContentSizeChange: (width: number, height: number) => void;
};

export function useMorphingFab({
  bottomOffset,
  horizontalInset = 24,
  threshold = DEFAULT_THRESHOLD,
}: Options = {}): MorphingFabController {
  const insets = useSafeAreaInsets();
  const offset = bottomOffset ?? insets.bottom + 16;

  const progress = useSharedValue(0);
  const scrollY = useSharedValue(0);
  const contentHeight = useSharedValue(0);
  const viewport = useSharedValue({ width: 0, height: 0 });

  const scrollHandler = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    scrollY.value = contentOffset.y;
    // Take the sizes from the same event so all three values agree.
    contentHeight.value = contentSize.height;
    if (viewport.value.height !== layoutMeasurement.height) {
      viewport.value = {
        width: layoutMeasurement.width,
        height: layoutMeasurement.height,
      };
    }
  };

  // Decide the state on the UI thread whenever scroll, content size or
  // viewport size changes, and spring towards it.
  useAnimatedReaction(
    () => {
      const { height } = viewport.value;
      if (height === 0 || contentHeight.value === 0) return null; // unmeasured
      // Short list: everything fits, so we are already "at the bottom".
      if (contentHeight.value <= height) return true;
      const distanceFromEnd = contentHeight.value - (scrollY.value + height);
      return distanceFromEnd <= threshold;
    },
    (atEnd, previous) => {
      if (atEnd === null || atEnd === previous) return;
      progress.value =
        previous === null
          ? atEnd
            ? 1
            : 0 // first measurement: no animation, just show the right state
          : withSpring(atEnd ? 1 : 0, SPRING);
    },
  );

  return {
    progress,
    scrollY,
    contentHeight,
    viewport,
    bottomOffset: offset,
    horizontalInset,
    scrollHandler,
    onLayout: (e) => {
      const { width, height } = e.nativeEvent.layout;
      viewport.value = { width, height };
    },
    onContentSizeChange: (_, h) => {
      contentHeight.value = h;
    },
  };
}

// ---- List slot --------------------------------------------------------------

/**
 * Render as the list's last element (e.g. ListFooterComponent). It reserves
 * the space the expanded button docks into, so it never covers the last item.
 */
export function MorphingFabSlot() {
  return <View style={{ height: EXPANDED_HEIGHT }} />;
}

// ---- Button -----------------------------------------------------------------

type Props = {
  controller: MorphingFabController;
  label: string;
  icon?: ComponentProps<typeof Ionicons>["name"];
  onPress: () => void;
};

export default function MorphingFab({
  controller,
  label,
  icon = "add",
  onPress,
}: Props) {
  const {
    progress,
    scrollY,
    contentHeight,
    viewport,
    bottomOffset,
    horizontalInset,
  } = controller;

  const containerStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const { width, height } = viewport.value;
    const expandedWidth = width - horizontalInset * 2;

    // Both states share a bottom edge `bottomOffset` above the viewport bottom.
    const dockTop = height - bottomOffset - EXPANDED_HEIGHT;
    // Where the slot at the end of the list is right now. On a short list or
    // during overscroll it sits above the dock, and the button follows it so
    // it stays inline, directly under the last item.
    const slotTop =
      contentHeight.value - bottomOffset - EXPANDED_HEIGHT - scrollY.value;
    const followSlot = Math.min(0, slotTop - dockTop) * p;

    return {
      opacity: width === 0 ? 0 : 1, // hidden until the list is measured
      bottom: bottomOffset,
      width: interpolate(
        p,
        [0, 1],
        [FAB_SIZE, expandedWidth],
        Extrapolation.CLAMP,
      ),
      height: interpolate(
        p,
        [0, 1],
        [FAB_SIZE, EXPANDED_HEIGHT],
        Extrapolation.CLAMP,
      ),
      borderRadius: interpolate(
        p,
        [0, 1],
        [FAB_SIZE / 2, EXPANDED_RADIUS],
        Extrapolation.CLAMP,
      ),
      shadowOpacity: interpolate(p, [0, 1], [0.25, 0], Extrapolation.CLAMP),
      elevation: interpolate(p, [0, 1], [6, 0], Extrapolation.CLAMP),
      transform: [{ translateY: followSlot }],
    };
  });

  const iconStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scale: interpolate(
          progress.value,
          [0, 1],
          [ICON_SCALE_COMPACT, 1],
          Extrapolation.CLAMP,
        ),
      },
    ],
  }));

  const labelClipStyle = useAnimatedStyle(() => ({
    maxWidth: interpolate(
      progress.value,
      [0, 1],
      [0, LABEL_MAX_WIDTH],
      Extrapolation.CLAMP,
    ),
    marginLeft: interpolate(
      progress.value,
      [0, 1],
      [0, 6],
      Extrapolation.CLAMP,
    ),
  }));

  const labelStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.4, 1], [0, 1], Extrapolation.CLAMP),
    transform: [
      {
        translateX: interpolate(
          progress.value,
          [0, 1],
          [-LABEL_SLIDE, 0],
          Extrapolation.CLAMP,
        ),
      },
    ],
  }));

  return (
    <Animated.View
      style={[styles.container, { right: horizontalInset }, containerStyle]}
    >
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.inner, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <Animated.View style={iconStyle}>
          <Ionicons name={icon} size={ICON_SIZE} color={theme.text.onAccent} />
        </Animated.View>
        {/* Clipped to zero width while compact, so the FAB is icon-only. */}
        <Animated.View style={[styles.labelClip, labelClipStyle]}>
          <Animated.Text style={[styles.label, labelStyle]} numberOfLines={1}>
            {label}
          </Animated.Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    backgroundColor: theme.accent.primary,
    shadowColor: "#1E3A5F",
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
  },
  inner: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.85,
  },
  labelClip: {
    flexDirection: "row",
    overflow: "hidden",
  },
  label: {
    flexShrink: 0, // keep natural width; labelClip does the hiding
    color: theme.text.onAccent,
    fontSize: 16,
    fontWeight: "600",
  },
});

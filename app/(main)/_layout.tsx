import { colors } from "@/constants/Colors";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import type { ComponentProps } from "react";
import type { ColorValue } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

const tabIcon = (name: IoniconName) => {
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Ionicons name={name} size={size} color={color as string} />;
  }
  return TabIcon;
};

export default function MainTabs() {
  const theme = colors.light;
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.text.primary,
        tabBarInactiveTintColor: theme.text.primary,
        tabBarActiveBackgroundColor: theme.background,
        tabBarLabelStyle: { fontSize: 11, marginTop: 2 },
        tabBarItemStyle: {
          marginHorizontal: 4,
          paddingVertical: 4,
          borderRadius: 12,
          overflow: "hidden",
        },
        tabBarStyle: {
          backgroundColor: theme.surface.card,
          borderTopColor: theme.border.subtle,
          height: 70 + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom + 6,
          paddingHorizontal: 6,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Home", tabBarIcon: tabIcon("home-outline") }}
      />
      <Tabs.Screen
        name="medications"
        options={{
          title: "Medications",
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="pill"
              size={size}
              color={color as string}
              style={{ transform: [{ rotate: "-45deg" }] }}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{ title: "History", tabBarIcon: tabIcon("calendar-outline") }}
      />
      <Tabs.Screen
        name="notes"
        options={{
          title: "Notes",
          tabBarIcon: tabIcon("document-text-outline"),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: "Settings", tabBarIcon: tabIcon("locate-outline") }}
      />
    </Tabs>
  );
}

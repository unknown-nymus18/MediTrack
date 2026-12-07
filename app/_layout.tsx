import { Stack } from "expo-router";

export default function RootView() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen
        name="index"
        options={{ headerShown: false }}
      ></Stack.Screen>
      <Stack.Screen
        name="(first-time)"
        options={{ headerShown: false }}
      ></Stack.Screen>
    </Stack>
  );
}

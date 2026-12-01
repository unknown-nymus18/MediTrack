import { Stack } from "expo-router";

export default function RootView() {
  return (
    <Stack>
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

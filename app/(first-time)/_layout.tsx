import { Stack } from "expo-router";

export default function () {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index"></Stack.Screen>
      <Stack.Screen name="welcome"></Stack.Screen>
    </Stack>
  );
}

import { colors } from "@/constants/Colors";
import { Stack } from "expo-router";

const theme = colors.light;

export default function MedicationsLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: theme.background },
        headerTintColor: theme.text.primary,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: theme.background },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="add-medication" options={{ headerShown: false }} />
      <Stack.Screen
        name="medication-details"
        options={{ title: "Medication Details", headerBackTitle: "Back" }}
      />
    </Stack>
  );
}

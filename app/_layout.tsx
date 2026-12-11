import { getMedications, onMedicationsChange } from "@/lib/medications";
import {
  configureNotifications,
  medicationIdFrom,
  syncReminders,
} from "@/lib/reminders";
import * as Notifications from "expo-notifications";
import { router, Stack } from "expo-router";
import { useEffect } from "react";
import { AppState } from "react-native";

configureNotifications();

/** Keeps scheduled reminders in step with the saved medications. */
function useReminderSync() {
  useEffect(() => {
    const sync = () => void syncReminders(getMedications());
    sync();

    const unsubscribe = onMedicationsChange(sync);
    // Rolls the one-off reminder window forward and picks up permission
    // changes made in system settings.
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") sync();
    });

    return () => {
      unsubscribe();
      appState.remove();
    };
  }, []);
}

/** Opens the medication when a reminder is tapped (also from a cold start). */
function useReminderTaps() {
  const response = Notifications.useLastNotificationResponse();

  useEffect(() => {
    if (
      !response ||
      response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER
    ) {
      return;
    }
    const id = medicationIdFrom(response);
    if (!id) return;
    router.push({
      pathname: "/medications/medication-details",
      params: { id },
    });
    void Notifications.clearLastNotificationResponseAsync();
  }, [response]);
}

export default function RootView() {
  useReminderSync();
  useReminderTaps();

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="(first-time)" options={{ headerShown: false }} />
    </Stack>
  );
}

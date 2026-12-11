import * as Notifications from "expo-notifications";
import Storage from "expo-sqlite/kv-store";
import { Alert, Platform } from "react-native";
import {
  fromDateKey,
  getStatus,
  type Frequency,
  type Medication,
} from "./medications";

/**
 * Local medication reminders.
 *
 * Every change (and every time the app comes to the foreground) cancels all
 * scheduled reminders and schedules them again from the saved medications, so
 * the OS schedule can never drift from what's stored.
 *
 * - Ongoing daily / weekly medications that have already started use repeating
 *   DAILY / WEEKLY triggers, which keep firing even if the app isn't opened.
 * - Everything else (every other day, a future start date, an end date) uses
 *   one-off DATE triggers for the next WINDOW_DAYS days. Opening the app rolls
 *   that window forward.
 */

const CHANNEL_ID = "medication-reminders";
const WINDOW_DAYS = 14;
// iOS keeps at most 64 pending local notifications per app; stay below it.
const MAX_SCHEDULED = 60;
const EXACT_ALARM_ASKED_KEY = "exactAlarmPromptShown";
const DAY_MS = 24 * 60 * 60 * 1000;

const isSupported = Platform.OS === "ios" || Platform.OS === "android";

const DAILY_FREQUENCIES: Frequency[] = [
  "Once daily",
  "Twice daily",
  "3 times daily",
];

// ---- Setup & permissions ----------------------------------------------------

let channelReady: Promise<unknown> | null = null;

function ensureChannel() {
  if (Platform.OS !== "android") return Promise.resolve();
  channelReady ??= Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: "Medication reminders",
    description: "Reminders at your administration times",
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#5B9FE8",
  });
  return channelReady;
}

/** Call once at startup: shows reminders even while the app is open. */
export function configureNotifications() {
  if (!isSupported) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  void ensureChannel();
}

function isGranted(status: Notifications.NotificationPermissionsStatus) {
  if (status.granted) return true;
  const ios = status.ios?.status;
  return (
    ios === Notifications.IosAuthorizationStatus.PROVISIONAL ||
    ios === Notifications.IosAuthorizationStatus.EPHEMERAL
  );
}

/** Returns whether reminders can be shown, asking the user if needed. */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (!isSupported) return false;
  // Android 13+ only shows the permission prompt once a channel exists.
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (isGranted(current)) return true;
  if (!current.canAskAgain) return false;
  const requested = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: false, allowSound: true },
  });
  return isGranted(requested);
}

/**
 * Android 12+ delivers reminders at an approximate time unless the app may
 * schedule exact alarms (denied by default on Android 14+). Asks once.
 */
export async function maybeRequestExactAlarms(onGranted: () => void) {
  if (Platform.OS !== "android") return;
  const { granted } = await Notifications.getExactAlarmPermissionsAsync();
  if (granted || Storage.getItemSync(EXACT_ALARM_ASKED_KEY) === "true") return;
  Storage.setItemSync(EXACT_ALARM_ASKED_KEY, "true");

  Alert.alert(
    "On-time reminders",
    "To remind you exactly at your administration time, allow MediTrack to set alarms and reminders.",
    [
      { text: "Not now", style: "cancel" },
      {
        text: "Open settings",
        onPress: async () => {
          try {
            const result =
              await Notifications.requestExactAlarmPermissionsAsync();
            if (result.granted) onGranted();
          } catch {
            // Permission not declared (e.g. Expo Go): keep approximate timing.
          }
        },
      },
    ],
  );
}

// ---- Planning ---------------------------------------------------------------

type Planned = {
  medication: Medication;
  trigger: Notifications.NotificationTriggerInput;
  /** Used to keep the soonest one-off reminders when over the limit. */
  at?: number;
};

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function daysBetween(a: Date, b: Date) {
  return Math.round((b.getTime() - a.getTime()) / DAY_MS);
}

function occursOn(medication: Medication, day: Date, start: Date) {
  switch (medication.frequency) {
    case "Every other day":
      return daysBetween(start, day) % 2 === 0;
    case "Weekly":
      return day.getDay() === start.getDay();
    case "As needed":
      return false;
    default:
      return true;
  }
}

function plan(medications: Medication[], now: Date): Planned[] {
  const today = startOfDay(now);
  const repeating: Planned[] = [];
  const oneOff: Planned[] = [];

  for (const medication of medications) {
    if (medication.times.length === 0) continue;
    if (getStatus(medication, now) === "discontinued") continue;

    const start = fromDateKey(medication.startDate);
    const end = medication.endDate ? fromDateKey(medication.endDate) : null;
    const canRepeat = start <= today && end === null;

    if (canRepeat && DAILY_FREQUENCIES.includes(medication.frequency)) {
      for (const { hour, minute } of medication.times) {
        repeating.push({
          medication,
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour,
            minute,
            channelId: CHANNEL_ID,
          },
        });
      }
      continue;
    }

    if (canRepeat && medication.frequency === "Weekly") {
      for (const { hour, minute } of medication.times) {
        repeating.push({
          medication,
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
            weekday: start.getDay() + 1, // 1 = Sunday
            hour,
            minute,
            channelId: CHANNEL_ID,
          },
        });
      }
      continue;
    }

    for (let offset = 0; offset <= WINDOW_DAYS; offset++) {
      const day = addDays(today, offset);
      if (day < start || (end && day > end)) continue;
      if (!occursOn(medication, day, start)) continue;

      for (const { hour, minute } of medication.times) {
        const at = new Date(day);
        at.setHours(hour, minute, 0, 0);
        if (at <= now) continue;
        oneOff.push({
          medication,
          at: at.getTime(),
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: at,
            channelId: CHANNEL_ID,
          },
        });
      }
    }
  }

  oneOff.sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
  return [...repeating, ...oneOff].slice(0, MAX_SCHEDULED);
}

function contentFor(
  medication: Medication,
): Notifications.NotificationContentInput {
  const details = [medication.dosage, medication.instructions]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(" · ");
  return {
    title: `Time for ${medication.name}`,
    body: details || `Take your ${medication.form.toLowerCase()}.`,
    data: { medicationId: medication.id },
    sound: true,
  };
}

// ---- Sync -------------------------------------------------------------------

let queue: Promise<void> = Promise.resolve();

/**
 * Replaces every scheduled reminder with ones built from `medications`.
 * Calls are queued so overlapping syncs can't interleave. Never prompts for
 * permission; without it, nothing is scheduled.
 */
export function syncReminders(medications: Medication[]): Promise<void> {
  queue = queue
    .then(async () => {
      if (!isSupported) return;
      await Notifications.cancelAllScheduledNotificationsAsync();
      const permission = await Notifications.getPermissionsAsync();
      if (!isGranted(permission)) return;
      await ensureChannel();

      for (const { medication, trigger } of plan(medications, new Date())) {
        await Notifications.scheduleNotificationAsync({
          content: contentFor(medication),
          trigger,
        });
      }
    })
    .catch((error) => {
      console.warn("Could not schedule medication reminders", error);
    });
  return queue;
}

/** Medication id carried by a reminder, if the notification is one. */
export function medicationIdFrom(
  response: Notifications.NotificationResponse,
): string | undefined {
  const id = response.notification.request.content.data?.medicationId;
  return typeof id === "string" ? id : undefined;
}

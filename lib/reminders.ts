import * as Notifications from "expo-notifications";
import Storage from "expo-sqlite/kv-store";
import { Alert, Platform } from "react-native";
import {
  addDays,
  fromDateKey,
  getStatus,
  isScheduledOn,
  startOfDay,
  toDateKey,
  toTimeKey,
  type Frequency,
  type Medication,
  type ScheduledDose,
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
/** "Remind me later" reminders use this identifier prefix plus the dose key. */
const SNOOZE_PREFIX = "snooze:";
export const SNOOZE_MINUTES = 15;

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

/** Whether reminders can be shown, without asking. */
export async function hasNotificationPermission(): Promise<boolean> {
  if (!isSupported) return false;
  return isGranted(await Notifications.getPermissionsAsync());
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
  /** "HH:MM" of the dose the reminder is for. */
  timeKey: string;
  /** Only known for one-off reminders; repeating ones use the delivery day. */
  dateKey?: string;
  trigger: Notifications.NotificationTriggerInput;
  /** Used to keep the soonest one-off reminders when over the limit. */
  at?: number;
};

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
          timeKey: toTimeKey({ hour, minute }),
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
          timeKey: toTimeKey({ hour, minute }),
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
      if (!isScheduledOn(medication, day)) continue;

      for (const { hour, minute } of medication.times) {
        const at = new Date(day);
        at.setHours(hour, minute, 0, 0);
        if (at <= now) continue;
        oneOff.push({
          medication,
          timeKey: toTimeKey({ hour, minute }),
          dateKey: toDateKey(day),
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

/** What a reminder carries so a tap can open its dose. */
type ReminderData = {
  medicationId: string;
  timeKey: string;
  dateKey?: string;
};

function contentFor(
  medication: Medication,
  data: ReminderData,
): Notifications.NotificationContentInput {
  const details = [medication.dosage, medication.instructions]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(" · ");
  return {
    title: `Time for ${medication.name}`,
    body: details || `Take your ${medication.form.toLowerCase()}.`,
    data,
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
      const now = new Date();
      // Keep "remind me later" reminders whose medication is still active.
      const active = new Set(
        medications
          .filter((m) => getStatus(m, now) === "active")
          .map((m) => m.id),
      );
      const scheduled =
        await Notifications.getAllScheduledNotificationsAsync();
      let snoozes = 0;
      for (const request of scheduled) {
        const id = request.content.data?.medicationId;
        const keep =
          request.identifier.startsWith(SNOOZE_PREFIX) &&
          typeof id === "string" &&
          active.has(id);
        if (keep) snoozes++;
        else {
          await Notifications.cancelScheduledNotificationAsync(
            request.identifier,
          );
        }
      }

      const permission = await Notifications.getPermissionsAsync();
      if (!isGranted(permission)) return;
      await ensureChannel();

      const planned = plan(medications, now).slice(
        0,
        Math.max(0, MAX_SCHEDULED - snoozes),
      );
      for (const { medication, timeKey, dateKey, trigger } of planned) {
        await Notifications.scheduleNotificationAsync({
          content: contentFor(medication, {
            medicationId: medication.id,
            timeKey,
            ...(dateKey ? { dateKey } : {}),
          }),
          trigger,
        });
      }
    })
    .catch((error) => {
      console.warn("Could not schedule medication reminders", error);
    });
  return queue;
}

// ---- Snooze -----------------------------------------------------------------

const snoozeId = (dose: ScheduledDose) => SNOOZE_PREFIX + dose.key;

/**
 * Reminds about the dose again in SNOOZE_MINUTES. Returns false when
 * notifications aren't allowed (after asking).
 */
export async function snoozeReminder(dose: ScheduledDose): Promise<boolean> {
  if (!(await ensureNotificationPermission())) return false;
  await Notifications.scheduleNotificationAsync({
    // Same identifier: snoozing twice replaces the earlier one.
    identifier: snoozeId(dose),
    content: contentFor(dose.medication, {
      medicationId: dose.medication.id,
      timeKey: dose.timeKey,
      dateKey: dose.dateKey,
    }),
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: SNOOZE_MINUTES * 60,
      channelId: CHANNEL_ID,
    },
  });
  return true;
}

/** Drops a pending "remind me later" once the dose has been recorded. */
export function cancelSnooze(dose: ScheduledDose): Promise<void> {
  if (!isSupported) return Promise.resolve();
  return Notifications.cancelScheduledNotificationAsync(snoozeId(dose)).catch(
    () => {},
  );
}

// ---- Taps -------------------------------------------------------------------

export type ReminderTarget = { id: string; date: string; time?: string };

/** The dose a tapped reminder is about, if the notification is one. */
export function reminderTargetFrom(
  response: Notifications.NotificationResponse,
): ReminderTarget | undefined {
  const data = response.notification.request.content.data ?? {};
  const { medicationId, timeKey, dateKey } = data;
  if (typeof medicationId !== "string") return undefined;
  return {
    id: medicationId,
    // Repeating reminders don't know their day: it's the day they went off.
    date:
      typeof dateKey === "string"
        ? dateKey
        : toDateKey(new Date(response.notification.date)),
    time: typeof timeKey === "string" ? timeKey : undefined,
  };
}

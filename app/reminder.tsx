import { colors } from "@/constants/Colors";
import {
  clearDoseRecord,
  findReminderDose,
  getDoseStatus,
  recordDose,
  useDoseLogs,
  useNow,
  type RecordedStatus,
} from "@/lib/doses";
import {
  formatDoseTime,
  splitDosage,
  startOfDay,
  useMedication,
} from "@/lib/medications";
import {
  cancelSnooze,
  snoozeReminder,
  SNOOZE_MINUTES,
} from "@/lib/reminders";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { router, useLocalSearchParams, type Href } from "expo-router";
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

/**
 * "Time for your medication": opened by tapping a reminder notification, or
 * from "Open reminder" on a medication's details.
 *
 * Params: `id` (medication), and optionally `date` ("YYYY-MM-DD") + `time`
 * ("HH:MM") naming the exact dose. Without them it shows the dose most worth
 * acting on (see findReminderDose).
 */

const theme = colors.light;
const SCREEN_BACKGROUND = "#F4F8FC";
const H_PADDING = 24;
const LINE_HEIGHT = 1.45;
const lh = (fontSize: number) => Math.round(fontSize * LINE_HEIGHT * 100) / 100;

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/(main)" as Href);
}

function formatDay(at: Date, now: Date) {
  const diff = Math.round(
    (startOfDay(at).getTime() - startOfDay(now).getTime()) / 86_400_000,
  );
  const date = at.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  if (diff === 0) return `Today, ${date}`;
  if (diff === 1) return `Tomorrow, ${date}`;
  if (diff === -1) return `Yesterday, ${date}`;
  return date;
}

function formatClock(date: Date) {
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function Reminder() {
  const { id, date, time } = useLocalSearchParams<{
    id: string;
    date?: string;
    time?: string;
  }>();
  const medication = useMedication(id);
  const logs = useDoseLogs();
  const now = useNow();

  const dose = medication
    ? findReminderDose(medication, logs, now, { dateKey: date, timeKey: time })
    : undefined;

  if (!medication || !dose) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.content}>
          <BackButton />
          <Text style={styles.subtitle}>
            {medication
              ? "There are no upcoming doses for this medication."
              : "This medication no longer exists."}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const status = getDoseStatus(dose, logs, now);
  const log = logs.get(dose.key);
  const { strength, directions } = splitDosage(medication.dosage);
  const heading = strength ? `${medication.name} · ${strength}` : medication.name;
  const details = [directions, medication.instructions]
    .map((s) => s.trim())
    .filter(Boolean);

  const caption =
    status === "taken"
      ? `Taken at ${formatClock(log?.recordedAt ?? dose.at)}`
      : status === "skipped"
        ? "You skipped this dose"
        : status === "missed"
          ? "Missed · not recorded yet"
          : status === "upcoming"
            ? "Your next scheduled dose"
            : "Your scheduled dose";

  const record = (outcome: RecordedStatus) => {
    recordDose(dose, outcome);
    void cancelSnooze(dose);
    if (outcome === "taken") {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    goBack();
  };

  const remindLater = async () => {
    if (await snoozeReminder(dose)) {
      goBack();
      return;
    }
    Alert.alert(
      "Reminders are off",
      "Allow notifications for MediTrack to be reminded later.",
      [
        { text: "Not now", style: "cancel" },
        { text: "Open settings", onPress: () => void Linking.openSettings() },
      ],
    );
  };

  const recorded = status === "taken" || status === "skipped";

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <BackButton />

        <View style={styles.titleBlock}>
          <Text style={styles.title} accessibilityRole="header">
            Time for your medication
          </Text>
          <Text style={styles.subtitle}>
            A small step for your daily routine.
          </Text>
        </View>

        <View style={styles.iconTile} accessible={false}>
          <MaterialCommunityIcons
            name="calendar-plus-outline"
            size={40}
            color={theme.text.inverse}
          />
        </View>

        <View style={styles.whenBlock}>
          <Text style={styles.time}>{formatDoseTime(dose.time)}</Text>
          <Text style={styles.subtitle}>{formatDay(dose.at, now)}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{heading}</Text>
          {details.map((line) => (
            <Text key={line} style={styles.cardDetail}>
              {line}
            </Text>
          ))}
          <View style={styles.cardFooter}>
            <Text
              style={[
                styles.cardCaption,
                status === "missed" && styles.captionMissed,
                status === "skipped" && styles.captionSkipped,
              ]}
            >
              {caption}
            </Text>
            <Image
              source={require("@/assets/icons/capsule.svg")}
              style={styles.capsuleIcon}
              contentFit="contain"
            />
          </View>
        </View>

        {recorded ? (
          <View style={styles.actions}>
            <Pressable
              onPress={goBack}
              style={({ pressed }) => [
                styles.button,
                styles.primaryButton,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
            >
              <Text style={styles.primaryButtonText}>Done</Text>
            </Pressable>
            <Pressable
              onPress={() => clearDoseRecord(dose)}
              style={({ pressed }) => [
                styles.button,
                styles.secondaryButton,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Undo, mark this dose as not recorded"
            >
              <Text style={styles.secondaryButtonText}>Undo</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.actions}>
            <Pressable
              onPress={() => record("taken")}
              style={({ pressed }) => [
                styles.button,
                styles.primaryButton,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
            >
              <Ionicons
                name="checkmark"
                size={18}
                color={theme.text.onAccent}
              />
              <Text style={styles.primaryButtonText}>Mark as Taken</Text>
            </Pressable>

            {/* Snoozing a dose that isn't due yet would remind too early. */}
            {status !== "upcoming" && (
              <Pressable
                onPress={remindLater}
                style={({ pressed }) => [
                  styles.button,
                  styles.secondaryButton,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Remind me again in ${SNOOZE_MINUTES} minutes`}
              >
                <Text style={styles.secondaryButtonText}>
                  Remind Me Later · {SNOOZE_MINUTES} min
                </Text>
              </Pressable>
            )}

            <Pressable
              onPress={() => record("skipped")}
              style={({ pressed }) => [
                styles.button,
                styles.skipButton,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
            >
              <Text style={styles.skipText}>Skip this dose</Text>
            </Pressable>

            <Text style={styles.footnote}>
              Only record a dose after you have taken it.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function BackButton() {
  return (
    <Pressable
      onPress={goBack}
      hitSlop={8}
      style={styles.back}
      accessibilityRole="button"
      accessibilityLabel="Back"
    >
      <Text style={styles.backText}>‹ Back</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: SCREEN_BACKGROUND,
  },
  content: {
    paddingHorizontal: H_PADDING,
    paddingTop: 16,
    paddingBottom: 24,
    gap: 20,
  },
  pressed: {
    opacity: 0.85,
  },
  back: {
    alignSelf: "flex-start",
  },
  backText: {
    color: theme.text.primary,
    fontSize: 14,
    lineHeight: lh(14),
    fontWeight: "600",
  },
  titleBlock: {
    gap: 12,
  },
  title: {
    color: theme.text.primary,
    fontSize: 28,
    lineHeight: lh(28),
    fontWeight: "700",
  },
  subtitle: {
    color: theme.text.secondary,
    fontSize: 14,
    lineHeight: lh(14),
  },
  iconTile: {
    width: 88,
    height: 88,
    borderRadius: 20,
    backgroundColor: theme.accent.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  whenBlock: {
    gap: 8,
  },
  time: {
    color: theme.text.primary,
    fontSize: 44,
    lineHeight: lh(44),
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  card: {
    minHeight: 130,
    backgroundColor: theme.surface.subtle,
    borderRadius: 16,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  cardTitle: {
    color: theme.text.primary,
    fontSize: 17,
    lineHeight: lh(17),
    fontWeight: "600",
    marginBottom: 5,
  },
  cardDetail: {
    color: theme.text.secondary,
    fontSize: 13,
    lineHeight: lh(13),
  },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: "auto",
    paddingTop: 16,
  },
  cardCaption: {
    flex: 1,
    color: theme.text.link,
    fontSize: 12,
    lineHeight: lh(12),
    fontWeight: "600",
  },
  captionMissed: {
    color: theme.status.error,
  },
  captionSkipped: {
    color: theme.status.amber,
  },
  capsuleIcon: {
    width: 20,
    height: 20,
  },
  actions: {
    gap: 12,
  },
  button: {
    height: 50,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  primaryButton: {
    backgroundColor: theme.accent.primary,
  },
  primaryButtonText: {
    color: theme.text.onAccent,
    fontSize: 15,
    fontWeight: "700",
  },
  secondaryButton: {
    backgroundColor: theme.surface.subtle,
  },
  secondaryButtonText: {
    color: theme.text.primary,
    fontSize: 15,
    fontWeight: "600",
  },
  skipButton: {
    backgroundColor: theme.surface.subtle,
    justifyContent: "flex-start",
    paddingHorizontal: 16,
  },
  skipText: {
    color: theme.text.link,
    fontSize: 15,
    fontWeight: "600",
  },
  footnote: {
    color: theme.text.secondary,
    fontSize: 12,
    lineHeight: lh(12),
  },
});

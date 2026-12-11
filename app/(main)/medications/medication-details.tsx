import { colors } from "@/constants/Colors";
import { mockUser } from "@/constants/mockData";
import {
  getDoseStatus,
  recordDose,
  useDoseLogs,
  useNow,
  type DoseLog,
  type DoseStatus,
} from "@/lib/doses";
import {
  addDays,
  deleteMedication,
  formatDoseTime,
  fromDateKey,
  getDosesForDay,
  getStatus,
  setDiscontinued,
  splitDosage,
  startOfDay,
  UNITS,
  updateMedication,
  useMedication,
  type Medication,
  type ScheduledDose,
} from "@/lib/medications";
import {
  ensureNotificationPermission,
  hasNotificationPermission,
} from "@/lib/reminders";
import { Image } from "expo-image";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { useBottomTabBarHeight } from "expo-router/tabs";
import { useMemo, useState } from "react";
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type AlertButton,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const theme = colors.light;

// Same screen background as the other Medications pages.
const SCREEN_BACKGROUND = "#F4F8FC";
const SECTION_GAP = 20;
const H_PADDING = 24;
const LINE_HEIGHT = 1.45;
const lh = (fontSize: number) => Math.round(fontSize * LINE_HEIGHT * 100) / 100;

const ACTIVITY_DAYS = 14;
const ACTIVITY_LIMIT = 5;
const UPCOMING_DAYS = 14;

type RecentDose = {
  dose: ScheduledDose;
  status: Extract<DoseStatus, "taken" | "skipped" | "missed">;
  log: DoseLog | undefined;
};

function formatClock(date: Date) {
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatLongDate(date: Date) {
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatActivityDay(date: Date) {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function formatReminderDay(at: Date, now: Date) {
  const diff = Math.round(
    (startOfDay(at).getTime() - startOfDay(now).getTime()) / 86_400_000,
  );
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return at.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
}

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/medications" as Href);
}

// ---- Sections ---------------------------------------------------------------

function QuantityEditor({
  medication,
  onDone,
}: {
  medication: Medication;
  onDone: () => void;
}) {
  const [value, setValue] = useState(
    medication.quantity != null ? String(medication.quantity) : "",
  );
  const unit = UNITS[medication.form];

  const save = () => {
    updateMedication(medication.id, {
      quantity: value ? Number(value) : null,
    });
    onDone();
  };

  return (
    <View style={styles.quantityEditor}>
      <View style={styles.quantityField}>
        <TextInput
          value={value}
          onChangeText={(t) => setValue(t.replace(/[^0-9]/g, ""))}
          keyboardType="number-pad"
          placeholder="0"
          placeholderTextColor={theme.text.secondary}
          style={styles.quantityInput}
          maxLength={4}
          autoFocus
          accessibilityLabel={`Current quantity in ${unit}`}
          onSubmitEditing={save}
        />
        <Text style={styles.infoText}>{unit}</Text>
      </View>
      <View style={styles.inlineActions}>
        <Pressable onPress={onDone} hitSlop={8} accessibilityRole="button">
          <Text style={styles.mutedAction}>Cancel</Text>
        </Pressable>
        <Pressable onPress={save} hitSlop={8} accessibilityRole="button">
          <Text style={styles.linkText}>Save</Text>
        </Pressable>
      </View>
    </View>
  );
}

function ActivityCard({ item }: { item: RecentDose }) {
  const { dose, status, log } = item;
  const detail =
    status === "missed"
      ? `Scheduled for ${formatDoseTime(dose.time)} · not recorded`
      : `${status === "taken" ? "Taken" : "Skipped"} at ${formatClock(
          log?.recordedAt ?? dose.at,
        )} · recorded by ${mockUser.firstName}`;
  const label =
    status === "taken" ? "Taken" : status === "skipped" ? "Skipped" : "Missed";

  return (
    <View style={styles.activityCard}>
      <Text style={styles.activityTitle}>{formatActivityDay(dose.at)}</Text>
      <Text style={styles.activityDetail}>{detail}</Text>
      <View style={styles.divider} />
      <View style={styles.activityFooter}>
        <Text
          style={[
            styles.activityStatus,
            status === "missed" && styles.statusMissed,
            status === "skipped" && styles.statusSkipped,
          ]}
        >
          {label}
        </Text>
        <Image
          source={require("@/assets/icons/capsule.svg")}
          style={styles.capsuleIcon}
          contentFit="contain"
        />
      </View>
    </View>
  );
}

// ---- Screen -----------------------------------------------------------------

export default function MedicationDetails() {
  const tabBarHeight = useBottomTabBarHeight();
  const { id } = useLocalSearchParams<{ id: string }>();
  const medication = useMedication(id);
  const logs = useDoseLogs();
  const now = useNow();
  const [editingQuantity, setEditingQuantity] = useState(false);

  const recent = useMemo<RecentDose[]>(() => {
    if (!medication) return [];
    const items: RecentDose[] = [];
    for (let i = 0; i < ACTIVITY_DAYS && items.length < ACTIVITY_LIMIT; i++) {
      const doses = getDosesForDay([medication], addDays(now, -i)).reverse();
      for (const dose of doses) {
        const status = getDoseStatus(dose, logs, now);
        if (status === "upcoming" || status === "due") continue;
        items.push({ dose, status, log: logs.get(dose.key) });
        if (items.length === ACTIVITY_LIMIT) break;
      }
    }
    return items;
  }, [medication, logs, now]);

  if (!medication) {
    return (
      <SafeAreaView edges={["top"]} style={styles.container}>
        <View style={styles.content}>
          <Pressable onPress={goBack} hitSlop={8} style={styles.back}>
            <Text style={styles.backText}>‹ Back</Text>
          </Pressable>
          <Text style={styles.infoText}>This medication no longer exists.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const isActive = getStatus(medication, now) === "active";
  const unit = UNITS[medication.form];
  const { strength, directions } = splitDosage(medication.dosage);
  const schedule =
    medication.times.length > 0
      ? `${medication.frequency} · ${medication.times
          .map(formatDoseTime)
          .join(", ")}`
      : medication.frequency;
  const dateRange = `${formatLongDate(fromDateKey(medication.startDate))} – ${
    medication.endDate
      ? formatLongDate(fromDateKey(medication.endDate))
      : "ongoing"
  }`;
  const needsRefill =
    medication.quantity !== null &&
    medication.refillThreshold !== null &&
    medication.quantity <= medication.refillThreshold;
  const hasInfo =
    !!medication.clinician ||
    medication.quantity !== null ||
    medication.refillThreshold !== null;

  const openReminder = async () => {
    // Next scheduled dose, and a dose of today's that still needs recording.
    let next: ScheduledDose | undefined;
    let pending: ScheduledDose | undefined;
    for (let i = 0; i <= UPCOMING_DAYS && !next; i++) {
      for (const dose of getDosesForDay([medication], addDays(now, i))) {
        const status = getDoseStatus(dose, logs, now);
        if (i === 0 && (status === "due" || status === "missed")) {
          pending = dose;
        }
        if (status === "upcoming") {
          next = dose;
          break;
        }
      }
    }

    const allowed = await hasNotificationPermission();
    const message = [
      next
        ? `Next reminder: ${formatReminderDay(next.at, now)} at ${formatDoseTime(next.time)}.`
        : "There are no upcoming reminders for this medication.",
      !allowed && next ? "Notifications are turned off." : "",
    ]
      .filter(Boolean)
      .join("\n");

    const buttons: AlertButton[] = [];
    if (pending) {
      const dose = pending;
      buttons.push({
        text: `Mark ${formatDoseTime(dose.time)} dose taken`,
        onPress: () => recordDose(dose, "taken"),
      });
    }
    if (!allowed && next) {
      buttons.push({
        text: "Turn on reminders",
        onPress: async () => {
          if (!(await ensureNotificationPermission())) {
            void Linking.openSettings();
          }
        },
      });
    }
    buttons.push({ text: "Close", style: "cancel" });

    Alert.alert(medication.name, message, buttons);
  };

  const toggleDiscontinued = () => {
    if (!isActive && medication.discontinuedAt === null) {
      // Ended by its end date: resuming means editing the dates.
      router.push({
        pathname: "/medications/add-medication",
        params: { id: medication.id },
      });
      return;
    }
    if (!isActive) {
      setDiscontinued(medication.id, false);
      return;
    }
    Alert.alert(
      `Discontinue ${medication.name}?`,
      "Its reminders stop and it moves to your discontinued medications. You can resume it later.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Discontinue",
          style: "destructive",
          onPress: () => setDiscontinued(medication.id, true),
        },
      ],
    );
  };

  const confirmDelete = () =>
    Alert.alert(
      `Delete ${medication.name}?`,
      "Its reminders and recorded doses are removed. This can't be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            goBack();
            deleteMedication(medication.id);
          },
        },
      ],
    );

  return (
    <SafeAreaView edges={["top"]} style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: tabBarHeight + 24 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable
          onPress={goBack}
          hitSlop={8}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>

        <View style={styles.titleBlock}>
          <Text style={styles.title} accessibilityRole="header">
            {medication.name}
          </Text>
          <Text style={styles.subtitle}>
            {strength ? `${strength} · ${medication.form}` : medication.form}
          </Text>
          <View style={[styles.badge, !isActive && styles.badgeInactive]}>
            <Text style={[styles.badgeText, !isActive && styles.mutedText]}>
              {isActive ? "Active" : "Discontinued"}
            </Text>
          </View>
        </View>

        <View style={styles.highlight}>
          <Text style={styles.highlightTitle}>{directions}</Text>
          <View style={styles.highlightBody}>
            <Text style={styles.highlightText}>{schedule}</Text>
            <Text style={styles.highlightText}>{dateRange}</Text>
            {!!medication.instructions && (
              <Text style={styles.highlightText}>
                {medication.instructions}
              </Text>
            )}
          </View>
        </View>

        {isActive && medication.times.length > 0 && (
          <Pressable
            onPress={openReminder}
            style={({ pressed }) => [
              styles.button,
              styles.primaryButton,
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
          >
            <Text style={styles.primaryButtonText}>Open reminder</Text>
          </Pressable>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            Medication information
          </Text>
          {hasInfo ? (
            <View style={styles.infoLines}>
              {!!medication.clinician && (
                <Text style={styles.infoText}>
                  Prescribed by {medication.clinician}
                </Text>
              )}
              {medication.quantity !== null && (
                <Text style={styles.infoText}>
                  Current quantity: {medication.quantity} {unit}
                </Text>
              )}
              {medication.refillThreshold !== null && (
                <Text style={styles.infoText}>
                  Refill threshold: {medication.refillThreshold} {unit}
                </Text>
              )}
            </View>
          ) : (
            <Text style={styles.infoText}>
              No prescriber or quantity added yet.
            </Text>
          )}

          {editingQuantity ? (
            <QuantityEditor
              medication={medication}
              onDone={() => setEditingQuantity(false)}
            />
          ) : (
            <Pressable
              onPress={() => setEditingQuantity(true)}
              hitSlop={8}
              style={styles.refillRow}
              accessibilityRole="button"
              accessibilityLabel={
                needsRefill
                  ? "Refill needed. Update quantity"
                  : medication.quantity === null
                    ? "Add quantity"
                    : "Update quantity"
              }
            >
              <Text style={styles.linkText}>
                {needsRefill && (
                  <Text style={styles.refillNeeded}>Refill needed · </Text>
                )}
                {medication.quantity === null
                  ? "Add quantity →"
                  : "Update quantity →"}
              </Text>
            </Pressable>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            Recent activity
          </Text>
          {recent.length === 0 ? (
            <Text style={styles.infoText}>
              Doses you take or skip will show up here.
            </Text>
          ) : (
            <View style={styles.activityList}>
              {recent.map((item) => (
                <ActivityCard key={item.dose.key} item={item} />
              ))}
            </View>
          )}
        </View>

        <View style={styles.footerButtons}>
          <Pressable
            onPress={() =>
              router.push({
                pathname: "/medications/add-medication",
                params: { id: medication.id },
              })
            }
            style={({ pressed }) => [
              styles.button,
              styles.secondaryButton,
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryButtonText}>Edit Medication</Text>
          </Pressable>
          <Pressable
            onPress={toggleDiscontinued}
            style={({ pressed }) => [
              styles.button,
              styles.secondaryButton,
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryButtonText}>
              {isActive ? "Discontinue Medication" : "Resume Medication"}
            </Text>
          </Pressable>
          <Pressable
            onPress={confirmDelete}
            hitSlop={8}
            style={styles.deleteLink}
            accessibilityRole="button"
          >
            <Text style={styles.deleteText}>Delete medication</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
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
    gap: SECTION_GAP,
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
  badge: {
    alignSelf: "flex-start",
    backgroundColor: theme.surface.subtle,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 5,
    minWidth: 96,
  },
  badgeInactive: {
    backgroundColor: theme.border.subtle,
  },
  badgeText: {
    color: theme.text.primary,
    fontSize: 12,
    lineHeight: lh(12),
    fontWeight: "600",
  },
  mutedText: {
    color: theme.text.secondary,
  },
  highlight: {
    backgroundColor: theme.surface.subtle,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  highlightTitle: {
    color: theme.text.primary,
    fontSize: 20,
    lineHeight: lh(20),
    fontWeight: "700",
  },
  highlightBody: {
    gap: 2,
  },
  highlightText: {
    color: theme.text.secondary,
    fontSize: 13,
    lineHeight: lh(13),
  },
  button: {
    height: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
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
  section: {
    gap: 12,
  },
  sectionTitle: {
    color: theme.text.primary,
    fontSize: 18,
    lineHeight: lh(18),
    fontWeight: "700",
  },
  infoLines: {
    gap: 2,
  },
  infoText: {
    color: theme.text.secondary,
    fontSize: 14,
    lineHeight: lh(14),
  },
  refillRow: {
    alignSelf: "flex-start",
  },
  refillNeeded: {
    color: theme.status.amber,
  },
  linkText: {
    color: theme.text.link,
    fontSize: 12,
    lineHeight: lh(12),
    fontWeight: "600",
  },
  mutedAction: {
    color: theme.text.secondary,
    fontSize: 12,
    lineHeight: lh(12),
    fontWeight: "600",
  },
  quantityEditor: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: theme.surface.card,
    borderWidth: 1,
    borderColor: theme.border.subtle,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  quantityField: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  quantityInput: {
    minWidth: 32,
    color: theme.text.primary,
    fontSize: 16,
    fontWeight: "600",
    paddingVertical: 2,
    paddingHorizontal: 0,
  },
  inlineActions: {
    flexDirection: "row",
    gap: 18,
  },
  activityList: {
    gap: 12,
  },
  activityCard: {
    backgroundColor: theme.surface.card,
    borderRadius: 16,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  activityTitle: {
    color: theme.text.primary,
    fontSize: 17,
    lineHeight: lh(17),
    fontWeight: "600",
    marginBottom: 5,
  },
  activityDetail: {
    color: theme.text.secondary,
    fontSize: 13,
    lineHeight: lh(13),
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.border.subtle,
    marginTop: 20,
    marginBottom: 12,
  },
  activityFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  activityStatus: {
    color: theme.text.link,
    fontSize: 12,
    lineHeight: lh(12),
    fontWeight: "600",
  },
  statusMissed: {
    color: theme.status.error,
  },
  statusSkipped: {
    color: theme.status.amber,
  },
  capsuleIcon: {
    width: 20,
    height: 20,
  },
  footerButtons: {
    gap: 12,
  },
  deleteLink: {
    alignSelf: "center",
    paddingVertical: 8,
  },
  deleteText: {
    color: theme.status.error,
    fontSize: 13,
    fontWeight: "600",
  },
});

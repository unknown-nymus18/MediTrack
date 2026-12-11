import WeeklyAdherenceChart, {
  type DayAdherence,
} from "@/components/WeeklyAdherenceChart";
import { colors } from "@/constants/Colors";
import { mockUser } from "@/constants/mockData";
import {
  clearDoseRecord,
  getDoseStatus,
  recordDose,
  useDoseLogs,
  useNow,
  type DoseLog,
  type DoseStatus,
} from "@/lib/doses";
import {
  addDays,
  formatDoseTime,
  getDosesForDay,
  startOfDay,
  useMedications,
  type Medication,
  type ScheduledDose,
} from "@/lib/medications";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";
import { useBottomTabBarHeight } from "expo-router/tabs";
import { useMemo } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const theme = colors.light;

const WEEKDAYS: DayAdherence["day"][] = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
];

function getGreeting(date: Date) {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function formatClock(date: Date) {
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatTimeUntil(at: Date, now: Date) {
  const diffMin = Math.round((at.getTime() - now.getTime()) / 60000);
  if (diffMin <= 0) return "due now";
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  if (hrs === 0) return `in ${mins} min`;
  return mins === 0 ? `in ${hrs} hr` : `in ${hrs} hr ${mins} min`;
}

function statusLabel(
  dose: ScheduledDose,
  status: DoseStatus,
  log: DoseLog | undefined,
) {
  const time = formatDoseTime(dose.time);
  switch (status) {
    case "taken":
      return log ? `Taken at ${formatClock(log.recordedAt)}` : "Taken";
    case "skipped":
      return `Skipped · ${time}`;
    case "missed":
      return `Missed · ${time}`;
    case "due":
      return `Due now · ${time}`;
    default:
      return `Upcoming · ${time}`;
  }
}

function openMedication(medication: Medication) {
  router.push({
    pathname: "/medications/medication-details",
    params: { id: medication.id },
  });
}

type QuickLink = { label: string; href?: Href };

const QUICK_LINKS_INLINE: QuickLink[] = [
  { label: "+ Doctor's note", href: "/(main)/notes" as Href },
  { label: "+ Medication history", href: "/(main)/history" as Href },
];

const QUICK_LINKS_LIST: QuickLink[] = [
  { label: "Caregivers" },
  { label: "Prescriptions", href: "/(main)/medications" as Href },
  { label: "Refill management" },
];

function DoseActions({
  dose,
  status,
}: {
  dose: ScheduledDose;
  status: DoseStatus;
}) {
  if (status === "taken" || status === "skipped") {
    return (
      <Pressable
        onPress={() => clearDoseRecord(dose)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Undo ${status} for ${dose.medication.name}`}
      >
        <Text style={styles.actionSecondary}>Undo</Text>
      </Pressable>
    );
  }
  return (
    <View style={styles.actions}>
      <Pressable
        onPress={() => recordDose(dose, "skipped")}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Skip ${dose.medication.name}`}
      >
        <Text style={styles.actionSecondary}>Skip</Text>
      </Pressable>
      <Pressable
        onPress={() => recordDose(dose, "taken")}
        style={({ pressed }) => [styles.takeButton, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`Mark ${dose.medication.name} as taken`}
      >
        <Text style={styles.takeText}>Mark taken</Text>
      </Pressable>
    </View>
  );
}

function ScheduleCard({
  dose,
  status,
  log,
}: {
  dose: ScheduledDose;
  status: DoseStatus;
  log: DoseLog | undefined;
}) {
  const { medication } = dose;
  const alert = status === "missed";
  return (
    <Pressable
      onPress={() => openMedication(medication)}
      style={({ pressed }) => [styles.scheduleCard, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${medication.name}, ${medication.dosage}. ${statusLabel(
        dose,
        status,
        log,
      )}. View details`}
    >
      <View style={styles.scheduleHeader}>
        <Text style={[styles.scheduleTitle, styles.flex]}>
          {medication.name}
        </Text>
        <MaterialCommunityIcons
          name="pill"
          size={18}
          color={theme.accent.primary}
          style={{ transform: [{ rotate: "-45deg" }] }}
        />
      </View>
      <Text style={styles.scheduleDetail}>
        {medication.dosage} · {formatDoseTime(dose.time)}
      </Text>
      <View style={styles.scheduleFooter}>
        <Text style={[styles.scheduleStatus, alert && styles.statusMissed]}>
          {statusLabel(dose, status, log)}
        </Text>
        <DoseActions dose={dose} status={status} />
      </View>
    </Pressable>
  );
}

export default function Home() {
  const tabBarHeight = useBottomTabBarHeight();
  const now = useNow();
  const medications = useMedications();
  const logs = useDoseLogs();

  const dayKey = startOfDay(now).getTime();
  const doses = useMemo(
    () => getDosesForDay(medications, new Date(dayKey)),
    [medications, dayKey],
  );

  const withStatus = doses.map((dose) => ({
    dose,
    status: getDoseStatus(dose, logs, now),
    log: logs.get(dose.key),
  }));

  const count = (s: DoseStatus) =>
    withStatus.filter((d) => d.status === s).length;
  const taken = count("taken");
  const total = withStatus.length;
  const stats = {
    taken,
    total,
    upcoming: count("upcoming") + count("due"),
    missed: count("missed"),
    skipped: count("skipped"),
    percent: total === 0 ? 0 : Math.round((taken / total) * 100),
  };

  const next = withStatus.find(
    (d) => d.status === "due" || d.status === "upcoming",
  );

  // Monday-to-Sunday of the current week. Only doses whose time has come (or
  // that were already recorded) count, so future days don't drag it down.
  const week: DayAdherence[] = useMemo(() => {
    const today = new Date(dayKey);
    const monday = addDays(today, -((today.getDay() + 6) % 7));
    return WEEKDAYS.map((day, i) => {
      const dayDoses = getDosesForDay(medications, addDays(monday, i));
      let scheduled = 0;
      let takenCount = 0;
      for (const dose of dayDoses) {
        const log = logs.get(dose.key);
        if (log?.status === "taken") takenCount++;
        if (log || dose.at <= now) scheduled++;
      }
      return { day, taken: takenCount, scheduled };
    });
  }, [medications, logs, now, dayKey]);

  const dateLabel = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <SafeAreaView edges={["top"]} style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: tabBarHeight + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.greeting}>
          {getGreeting(now)}, {mockUser.firstName}!
        </Text>
        <Text style={styles.date}>{dateLabel}</Text>

        <View style={styles.navRow}>
          <Text style={styles.brand}>✚ MediTrack</Text>
          <View style={styles.navLinks}>
            <TouchableOpacity activeOpacity={0.7} accessibilityRole="link">
              <Text style={styles.navLink}>Notifications •</Text>
            </TouchableOpacity>
            <TouchableOpacity activeOpacity={0.7} accessibilityRole="link">
              <Text style={styles.navLink}>Profile ○</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.routineCard}>
          <Text style={styles.routineEyebrow}>YOUR DAILY ROUTINE</Text>
          <Text style={styles.routinePercent}>{stats.percent}%</Text>
          <Text style={styles.routineSummary}>
            {total === 0
              ? "No doses scheduled today"
              : `${stats.taken} of ${stats.total} doses recorded as taken`}
          </Text>
          <View
            style={styles.progressTrack}
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: 100, now: stats.percent }}
          >
            <View
              style={[styles.progressFill, { width: `${stats.percent}%` }]}
            />
          </View>
          <View style={styles.statsRow}>
            <Text style={styles.statText}>{stats.total} scheduled</Text>
            <Text style={styles.statText}>{stats.taken} taken</Text>
            <Text style={styles.statText}>{stats.upcoming} upcoming</Text>
            <Text style={styles.statText}>{stats.missed} missed</Text>
            {stats.skipped > 0 && (
              <Text style={styles.statText}>{stats.skipped} skipped</Text>
            )}
          </View>
        </View>

        <Text style={styles.sectionTitle}>Up next</Text>
        {next ? (
          <View style={styles.nextCard}>
            <Text style={styles.nextTitle}>{next.dose.medication.name}</Text>
            <Text style={styles.nextDetail}>
              {next.dose.medication.dosage}
              {next.dose.medication.instructions
                ? ` · ${next.dose.medication.instructions}`
                : ""}
            </Text>
            <Text style={styles.nextDetail}>
              {formatDoseTime(next.dose.time)} ·{" "}
              {formatTimeUntil(next.dose.at, now)}
            </Text>
            <View style={styles.nextFooter}>
              <Pressable
                hitSlop={8}
                onPress={() => openMedication(next.dose.medication)}
                accessibilityRole="button"
              >
                <Text style={styles.viewDetails}>View details →</Text>
              </Pressable>
              <DoseActions dose={next.dose} status={next.status} />
            </View>
          </View>
        ) : (
          <View style={styles.nextCard}>
            <Text style={styles.nextTitle}>
              {medications.length === 0
                ? "No medications yet"
                : "All done for today"}
            </Text>
            <Text style={styles.nextDetail}>
              {medications.length === 0
                ? "Add your first medication to see your daily routine and get reminders."
                : total === 0
                  ? "Nothing is scheduled today."
                  : "No more doses scheduled today. Nice work!"}
            </Text>
            {medications.length > 0 && (
              <View style={styles.nextFooter}>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={18}
                  color={theme.accent.primary}
                />
              </View>
            )}
          </View>
        )}

        <Text style={styles.sectionTitle}>Make it a little easier</Text>
        <TouchableOpacity
          style={styles.addButton}
          activeOpacity={0.8}
          onPress={() => router.push("/medications/add-medication")}
        >
          <Text style={styles.addButtonText}>+ Add Medication</Text>
        </TouchableOpacity>

        <View style={styles.quickLinksInline}>
          {QUICK_LINKS_INLINE.map((link) => (
            <Pressable
              key={link.label}
              hitSlop={8}
              accessibilityRole="link"
              onPress={link.href ? () => router.push(link.href!) : undefined}
            >
              <Text style={styles.quickLink}>{link.label}</Text>
            </Pressable>
          ))}
        </View>
        {QUICK_LINKS_LIST.map((link) => (
          <Pressable
            key={link.label}
            hitSlop={6}
            accessibilityRole="link"
            onPress={link.href ? () => router.push(link.href!) : undefined}
            style={styles.quickLinkRow}
          >
            <Text style={styles.quickLink}>{link.label} →</Text>
          </Pressable>
        ))}

        <Text style={[styles.sectionTitle, styles.sectionSpaced]}>
          Today&apos;s schedule
        </Text>
        {withStatus.length === 0 ? (
          <Text style={styles.emptyText}>
            {medications.length === 0
              ? "Your scheduled doses will appear here."
              : "No doses scheduled today."}
          </Text>
        ) : (
          withStatus.map(({ dose, status, log }) => (
            <ScheduleCard
              key={dose.key}
              dose={dose}
              status={status}
              log={log}
            />
          ))
        )}

        {medications.length > 0 && (
          <View style={styles.sectionSpaced}>
            <WeeklyAdherenceChart days={week} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  greeting: {
    color: theme.text.primary,
    fontSize: 30,
    lineHeight: 38,
    fontWeight: "800",
    marginBottom: 20,
  },
  date: {
    color: theme.text.secondary,
    fontSize: 14,
    marginBottom: 22,
  },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  brand: {
    color: theme.text.link,
    fontSize: 13,
    fontWeight: "700",
  },
  navLinks: {
    flexDirection: "row",
    gap: 18,
  },
  navLink: {
    color: theme.text.link,
    fontSize: 13,
    fontWeight: "600",
  },
  routineCard: {
    backgroundColor: theme.surface.emphasis,
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 20,
    marginBottom: 24,
  },
  routineEyebrow: {
    color: theme.text.inverse,
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0.5,
    marginBottom: 16,
  },
  routinePercent: {
    color: theme.text.inverse,
    fontSize: 40,
    lineHeight: 46,
    fontWeight: "800",
    marginBottom: 12,
  },
  routineSummary: {
    color: theme.text.inverse,
    fontSize: 14,
    marginBottom: 12,
  },
  progressTrack: {
    height: 12,
    borderRadius: 6,
    backgroundColor: theme.background,
    overflow: "hidden",
    marginBottom: 12,
  },
  progressFill: {
    height: "100%",
    borderRadius: 6,
    backgroundColor: theme.accent.primary,
  },
  statsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 14,
  },
  statText: {
    color: theme.text.inverse,
    fontSize: 10,
  },
  sectionTitle: {
    color: theme.text.primary,
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 16,
  },
  nextCard: {
    backgroundColor: "#DDEEFB",
    borderRadius: 16,
    padding: 14,
    minHeight: 126,
    marginBottom: 24,
  },
  nextTitle: {
    color: theme.text.primary,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 8,
  },
  nextDetail: {
    color: theme.text.secondary,
    fontSize: 12,
    lineHeight: 17,
  },
  nextFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: "auto",
    paddingTop: 20,
  },
  viewDetails: {
    color: theme.text.link,
    fontSize: 12,
    fontWeight: "600",
  },
  addButton: {
    height: 44,
    borderRadius: 14,
    backgroundColor: theme.accent.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  quickLinksInline: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 18,
    rowGap: 8,
    marginTop: 20,
    marginBottom: 6,
  },
  quickLinkRow: {
    alignSelf: "flex-start",
    paddingVertical: 6,
  },
  quickLink: {
    color: theme.text.link,
    fontSize: 13,
    fontWeight: "600",
  },
  sectionSpaced: {
    marginTop: 20,
  },
  scheduleCard: {
    backgroundColor: theme.surface.card,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    shadowColor: "#5B7792",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  scheduleTitle: {
    color: theme.text.primary,
    fontSize: 16,
    fontWeight: "700",
  },
  scheduleDetail: {
    color: theme.text.secondary,
    fontSize: 12,
    lineHeight: 17,
  },
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.85,
  },
  scheduleHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  actionSecondary: {
    color: theme.text.secondary,
    fontSize: 12,
    fontWeight: "600",
  },
  takeButton: {
    backgroundColor: theme.accent.primary,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  takeText: {
    color: theme.text.onAccent,
    fontSize: 12,
    fontWeight: "700",
  },
  emptyText: {
    color: theme.text.secondary,
    fontSize: 13,
    marginBottom: 12,
  },
  scheduleFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 16,
  },
  scheduleStatus: {
    color: theme.text.link,
    fontSize: 12,
    fontWeight: "600",
  },
  statusMissed: {
    color: theme.status.error,
  },
  addButtonText: {
    color: theme.text.primary,
    fontSize: 16,
    fontWeight: "700",
  },
});

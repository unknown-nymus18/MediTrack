import WeeklyAdherenceChart from "@/components/WeeklyAdherenceChart";
import { colors } from "@/constants/Colors";
import {
  mockTodayDoses,
  mockUser,
  mockWeekAdherence,
  type Dose,
} from "@/constants/mockData";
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

function getGreeting(date: Date) {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function formatDoseTime(dose: Dose) {
  const d = new Date();
  d.setHours(dose.hour, dose.minute, 0, 0);
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function formatTimeUntil(dose: Dose, now: Date) {
  const target = new Date(now);
  target.setHours(dose.hour, dose.minute, 0, 0);
  const diffMin = Math.round((target.getTime() - now.getTime()) / 60000);
  if (diffMin <= 0) return "now";
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  if (hrs === 0) return `in ${mins} min`;
  return mins === 0 ? `in ${hrs} hr` : `in ${hrs} hr ${mins} min`;
}

function formatTakenAt(takenAt: string) {
  const [h, m] = takenAt.split(":").map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function doseStatusLabel(dose: Dose) {
  if (dose.status === "taken" && dose.takenAt) {
    return `Taken at ${formatTakenAt(dose.takenAt)}`;
  }
  if (dose.status === "missed") return `Missed · ${formatDoseTime(dose)}`;
  return `Upcoming · ${formatDoseTime(dose)}`;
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

function ScheduleCard({ dose }: { dose: Dose }) {
  const missed = dose.status === "missed";
  return (
    <View style={styles.scheduleCard}>
      <Text style={styles.scheduleTitle}>
        {dose.name} · {dose.strength}
      </Text>
      <Text style={styles.scheduleDetail}>
        {dose.instructions} · {formatDoseTime(dose)}
      </Text>
      <View style={styles.scheduleFooter}>
        <Text style={[styles.scheduleStatus, missed && styles.statusMissed]}>
          {doseStatusLabel(dose)}
        </Text>
        <MaterialCommunityIcons
          name="pill"
          size={18}
          color={theme.accent.primary}
          style={{ transform: [{ rotate: "-45deg" }] }}
        />
      </View>
    </View>
  );
}

export default function Home() {
  const tabBarHeight = useBottomTabBarHeight();
  const now = useMemo(() => new Date(), []);
  const doses = mockTodayDoses;

  const stats = useMemo(() => {
    const taken = doses.filter((d) => d.status === "taken").length;
    const upcoming = doses.filter((d) => d.status === "upcoming").length;
    const missed = doses.filter((d) => d.status === "missed").length;
    const total = doses.length;
    const percent = total === 0 ? 0 : Math.round((taken / total) * 100);
    return { taken, upcoming, missed, total, percent };
  }, [doses]);

  const nextDose = doses.find((d) => d.status === "upcoming");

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
            {stats.taken} of {stats.total} doses recorded as taken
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
          </View>
        </View>

        <Text style={styles.sectionTitle}>Up next</Text>
        {nextDose ? (
          <View style={styles.nextCard}>
            <Text style={styles.nextTitle}>
              {nextDose.name} · {nextDose.strength}
            </Text>
            <Text style={styles.nextDetail}>{nextDose.instructions}</Text>
            <Text style={styles.nextDetail}>
              {formatDoseTime(nextDose)} · {formatTimeUntil(nextDose, now)}
            </Text>
            <View style={styles.nextFooter}>
              <Pressable hitSlop={8}>
                <Text style={styles.viewDetails}>View details →</Text>
              </Pressable>
              <Ionicons
                name="bandage-outline"
                size={18}
                color={theme.accent.primary}
              />
            </View>
          </View>
        ) : (
          <View style={styles.nextCard}>
            <Text style={styles.nextTitle}>All done for today</Text>
            <Text style={styles.nextDetail}>
              No more doses scheduled. Nice work!
            </Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>Make it a little easier</Text>
        <TouchableOpacity
          style={styles.addButton}
          activeOpacity={0.8}
          onPress={() => router.push("/(main)/medications" as Href)}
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
        {doses.map((dose) => (
          <ScheduleCard key={dose.id} dose={dose} />
        ))}

        <View style={styles.sectionSpaced}>
          <WeeklyAdherenceChart days={mockWeekAdherence} />
        </View>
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
    marginBottom: 4,
  },
  scheduleDetail: {
    color: theme.text.secondary,
    fontSize: 12,
    lineHeight: 17,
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

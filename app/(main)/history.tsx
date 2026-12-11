import HistoryCalendar, {
  STATUS_COLORS,
  dayKey,
} from "@/components/HistoryCalendar";
import { colors } from "@/constants/Colors";
import {
  getMockDoseHistory,
  type DoseRecord,
  type RecordStatus,
} from "@/constants/mockData";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router, type Href } from "expo-router";
import { useBottomTabBarHeight } from "expo-router/tabs";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const theme = colors.light;

// Same screen background as the Medications pages (Figma "background" token).
const SCREEN_BACKGROUND = "#F4F8FC";
const SECTION_GAP = 20;
const H_PADDING = 24;

const LINE_HEIGHT = 1.45;
const lh = (fontSize: number) => Math.round(fontSize * LINE_HEIGHT * 100) / 100;

const ALL = "all";

// A day is shown by its worst outcome: missed > skipped > taken.
const SEVERITY: Record<RecordStatus, number> = {
  taken: 0,
  skipped: 1,
  missed: 2,
};

const STATUS_LABEL: Record<RecordStatus, string> = {
  taken: "Taken",
  skipped: "Skipped",
  missed: "Missed",
};

function formatTime(date: Date) {
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDayHeading(date: Date) {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

// ---- Medication filter ------------------------------------------------------

function MedicationFilter({
  value,
  options,
  onChange,
}: {
  value: string;
  options: { id: string; label: string }[];
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.id === value)?.label ?? "";

  return (
    <View style={styles.filterCard}>
      <Text style={styles.filterLabel}>Medication filter</Text>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        style={styles.filterRow}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Medication filter: ${current}`}
        accessibilityState={{ expanded: open }}
      >
        <Text style={styles.filterValue}>{current}</Text>
        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={13}
          color={theme.text.primary}
        />
      </Pressable>
      {open && (
        <View style={styles.options}>
          {options.map((option) => {
            const selected = option.id === value;
            return (
              <Pressable
                key={option.id}
                onPress={() => {
                  onChange(option.id);
                  setOpen(false);
                }}
                style={[styles.option, selected && styles.optionSelected]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Text style={styles.optionText}>{option.label}</Text>
                {selected && (
                  <Ionicons
                    name="checkmark"
                    size={16}
                    color={theme.accent.primary}
                  />
                )}
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

// ---- Record card ------------------------------------------------------------

function RecordCard({ record }: { record: DoseRecord }) {
  const recorded = record.recordedAt
    ? `Recorded ${formatTime(record.recordedAt)}`
    : "Not recorded";
  const footer = record.recordedBy
    ? `${STATUS_LABEL[record.status]} · Recorded by ${record.recordedBy}`
    : `${STATUS_LABEL[record.status]} · No dose recorded`;

  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: "/medications/medication-details",
          params: { id: record.medicationId },
        })
      }
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${record.name} ${record.strength}. Scheduled ${formatTime(
        record.scheduledAt,
      )}. ${recorded}. ${footer}. View medication`}
    >
      <Text style={styles.cardTitle}>
        {record.name} · {record.strength}
      </Text>
      <Text style={styles.cardDetail}>
        Scheduled {formatTime(record.scheduledAt)} · {recorded}
      </Text>
      <View style={styles.divider} />
      <View style={styles.cardFooter}>
        <Text
          style={[
            styles.cardStatus,
            record.status !== "taken" && {
              color: STATUS_COLORS[record.status].text,
            },
          ]}
        >
          {footer}
        </Text>
        <Image
          source={require("@/assets/icons/capsule.svg")}
          style={styles.capsuleIcon}
          contentFit="contain"
        />
      </View>
    </Pressable>
  );
}

// ---- Screen -----------------------------------------------------------------

export default function History() {
  const tabBarHeight = useBottomTabBarHeight();

  const [now] = useState(() => new Date());
  const history = useMemo(() => getMockDoseHistory(now), [now]);
  const firstRecord = history[0]?.scheduledAt;

  const [medicationId, setMedicationId] = useState<string>(ALL);
  const [selectedDate, setSelectedDate] = useState(now);
  const [month, setMonth] = useState(now);

  const filterOptions = useMemo(() => {
    const seen = new Map<string, string>();
    history.forEach((r) => seen.set(r.medicationId, r.name));
    return [
      { id: ALL, label: "All medications" },
      ...[...seen].map(([id, label]) => ({ id, label })),
    ];
  }, [history]);

  const filtered = useMemo(
    () =>
      medicationId === ALL
        ? history
        : history.filter((r) => r.medicationId === medicationId),
    [history, medicationId],
  );

  const dayStatus = useMemo(() => {
    const result: Record<string, RecordStatus> = {};
    filtered.forEach((r) => {
      const key = dayKey(r.scheduledAt);
      const current = result[key];
      if (!current || SEVERITY[r.status] > SEVERITY[current]) {
        result[key] = r.status;
      }
    });
    return result;
  }, [filtered]);

  const dayRecords = useMemo(() => {
    const key = dayKey(selectedDate);
    return filtered
      .filter((r) => dayKey(r.scheduledAt) === key)
      .sort((a, b) => b.scheduledAt.getTime() - a.scheduledAt.getTime());
  }, [filtered, selectedDate]);

  const counts = dayRecords.reduce(
    (acc, r) => ({ ...acc, [r.status]: acc[r.status] + 1 }),
    { taken: 0, missed: 0, skipped: 0 } as Record<RecordStatus, number>,
  );

  const selectDate = (date: Date) => {
    setSelectedDate(date);
    setMonth(date);
  };

  return (
    <SafeAreaView edges={["top"]} style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: tabBarHeight + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          onPress={() => router.navigate("/(main)" as Href)}
          hitSlop={8}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel="Back to home"
        >
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>

        <View style={styles.titleBlock}>
          <Text style={styles.title} accessibilityRole="header">
            Medication history
          </Text>
          <Text style={styles.subtitle}>
            A clear picture of your recorded activity.
          </Text>
        </View>

        <MedicationFilter
          value={medicationId}
          options={filterOptions}
          onChange={setMedicationId}
        />

        <HistoryCalendar
          month={month}
          onMonthChange={setMonth}
          selectedDate={selectedDate}
          onSelectDate={selectDate}
          dayStatus={dayStatus}
          maxDate={now}
          minDate={firstRecord}
        />

        <View style={styles.daySection}>
          <Text style={styles.dayHeading} accessibilityRole="header">
            {formatDayHeading(selectedDate)}
          </Text>

          <View style={styles.summary} accessible>
            <Text style={styles.summaryText}>{counts.taken} taken</Text>
            <Text style={styles.summaryText}>{counts.missed} missed</Text>
            <Text style={styles.summaryText}>{counts.skipped} skipped</Text>
          </View>

          {dayRecords.length === 0 ? (
            <Text style={styles.empty}>No doses recorded for this day.</Text>
          ) : (
            dayRecords.map((record) => (
              <RecordCard key={record.id} record={record} />
            ))
          )}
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
    gap: SECTION_GAP,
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
  filterCard: {
    backgroundColor: theme.surface.card,
    borderWidth: 1,
    borderColor: theme.border.subtle,
    borderRadius: 16,
    paddingHorizontal: 15,
    paddingVertical: 12,
  },
  filterLabel: {
    color: theme.text.secondary,
    fontSize: 12,
    lineHeight: lh(12),
    fontWeight: "500",
  },
  filterRow: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    marginTop: 4,
  },
  filterValue: {
    color: theme.text.primary,
    fontSize: 16,
    lineHeight: lh(16),
    fontWeight: "500",
  },
  options: {
    marginTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.border.subtle,
    paddingTop: 4,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  optionSelected: {
    backgroundColor: theme.surface.subtle,
  },
  optionText: {
    color: theme.text.primary,
    fontSize: 15,
  },
  daySection: {
    gap: 12,
  },
  dayHeading: {
    color: theme.text.primary,
    fontSize: 20,
    lineHeight: lh(20),
    fontWeight: "700",
  },
  summary: {
    flexDirection: "row",
    gap: 16,
    backgroundColor: theme.surface.subtle,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  summaryText: {
    color: theme.text.primary,
    fontSize: 12,
    lineHeight: lh(12),
    fontWeight: "600",
  },
  card: {
    backgroundColor: theme.surface.card,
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
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.border.subtle,
    marginTop: 20,
    marginBottom: 12,
  },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardStatus: {
    flex: 1,
    color: theme.text.link,
    fontSize: 12,
    lineHeight: lh(12),
    fontWeight: "600",
  },
  capsuleIcon: {
    width: 20,
    height: 20,
  },
  empty: {
    color: theme.text.secondary,
    fontSize: 14,
    textAlign: "center",
    paddingVertical: 12,
  },
});

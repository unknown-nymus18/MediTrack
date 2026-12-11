import { colors } from "@/constants/Colors";
import type { OutcomeStatus as RecordStatus } from "@/lib/doses";
import { Ionicons } from "@expo/vector-icons";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

const theme = colors.light;

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const WEEKDAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"]; // Monday first

/** Colours for each day outcome: cell background, cell text and legend dot. */
export const STATUS_COLORS: Record<
  RecordStatus,
  { background: string; text: string; dot: string }
> = {
  taken: {
    background: "#E1EEFB",
    text: theme.text.primary,
    dot: theme.accent.primary,
  },
  skipped: { background: "#FBF0DA", text: theme.status.amber, dot: "#D9A441" },
  missed: {
    background: colors.additional.errorBackground,
    text: theme.status.error,
    dot: theme.status.error,
  },
};

const LEGEND: { status: RecordStatus; label: string }[] = [
  { status: "taken", label: "Taken" },
  { status: "skipped", label: "Skipped" },
  { status: "missed", label: "Missed" },
];

export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;

const sameDay = (a: Date, b: Date) => dayKey(a) === dayKey(b);

type Props = {
  /** Any date in the month to show. */
  month: Date;
  onMonthChange: (month: Date) => void;
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  /** Worst outcome per day, keyed by dayKey(). Days without a key are plain. */
  dayStatus: Record<string, RecordStatus>;
  /** Days after this can't be selected (no history yet). */
  maxDate?: Date;
  /** Months before this can't be opened. */
  minDate?: Date;
};

export default function HistoryCalendar({
  month,
  onMonthChange,
  selectedDate,
  onSelectDate,
  dayStatus,
  maxDate,
  minDate,
}: Props) {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();

  // Leading blanks + the month's days, in rows of 7.
  const weeks = useMemo(() => {
    const leading = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const cells: (Date | null)[] = [
      ...Array.from({ length: leading }, () => null),
      ...Array.from(
        { length: daysInMonth },
        (_, i) => new Date(year, monthIndex, i + 1),
      ),
    ];
    while (cells.length % 7 !== 0) cells.push(null);
    return Array.from({ length: cells.length / 7 }, (_, i) =>
      cells.slice(i * 7, i * 7 + 7),
    );
  }, [year, monthIndex]);

  const canGoPrev =
    !minDate ||
    new Date(year, monthIndex, 1) >
      new Date(minDate.getFullYear(), minDate.getMonth(), 1);
  const canGoNext = !maxDate || new Date(year, monthIndex + 1, 1) <= maxDate;

  const today = new Date();

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Pressable
          onPress={() => onMonthChange(new Date(year, monthIndex - 1, 1))}
          disabled={!canGoPrev}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          style={!canGoPrev && styles.navDisabled}
        >
          <Ionicons name="chevron-back" size={16} color={theme.text.primary} />
        </Pressable>
        <Text style={styles.monthTitle} accessibilityRole="header">
          {MONTHS[monthIndex]} {year}
        </Text>
        <Pressable
          onPress={() => onMonthChange(new Date(year, monthIndex + 1, 1))}
          disabled={!canGoNext}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Next month"
          style={!canGoNext && styles.navDisabled}
        >
          <Ionicons
            name="chevron-forward"
            size={16}
            color={theme.text.primary}
          />
        </Pressable>
      </View>

      <View style={styles.row}>
        {WEEKDAY_LETTERS.map((letter, i) => (
          <Text key={i} style={styles.weekday}>
            {letter}
          </Text>
        ))}
      </View>

      {weeks.map((week, w) => (
        <View key={w} style={styles.row}>
          {week.map((date, d) => {
            if (!date) return <View key={d} style={styles.cell} />;

            const status = dayStatus[dayKey(date)];
            const selected = sameDay(date, selectedDate);
            const isToday = sameDay(date, today);
            const disabled = !!maxDate && date > maxDate;
            const tint = status ? STATUS_COLORS[status] : null;

            return (
              <Pressable
                key={d}
                style={styles.cell}
                disabled={disabled}
                onPress={() => onSelectDate(date)}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled }}
                accessibilityLabel={`${date.toDateString()}${
                  status
                    ? `, ${status === "taken" ? "all taken" : `some ${status}`}`
                    : ""
                }`}
              >
                <View
                  style={[
                    styles.day,
                    tint && { backgroundColor: tint.background },
                    selected && styles.daySelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayText,
                      tint && { color: tint.text },
                      isToday && styles.todayText,
                      disabled && styles.disabledText,
                      selected && styles.selectedText,
                    ]}
                  >
                    {date.getDate()}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}

      <View style={styles.legend}>
        {LEGEND.map(({ status, label }) => (
          <View key={status} style={styles.legendItem}>
            <View
              style={[
                styles.legendDot,
                { backgroundColor: STATUS_COLORS[status].dot },
              ]}
            />
            <Text style={styles.legendText}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.surface.card,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingTop: 16,
    paddingBottom: 14,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 28,
    marginBottom: 14,
  },
  navDisabled: {
    opacity: 0.3,
  },
  monthTitle: {
    color: theme.text.primary,
    fontSize: 16,
    fontWeight: "700",
    minWidth: 110,
    textAlign: "center",
  },
  row: {
    flexDirection: "row",
  },
  weekday: {
    flex: 1,
    textAlign: "center",
    color: theme.text.secondary,
    fontSize: 11,
    fontWeight: "500",
    marginBottom: 8,
  },
  cell: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 4,
  },
  day: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  daySelected: {
    backgroundColor: theme.surface.emphasis,
  },
  dayText: {
    color: theme.text.primary,
    fontSize: 13,
    fontWeight: "500",
  },
  todayText: {
    fontWeight: "800",
  },
  disabledText: {
    color: theme.border.subtle,
  },
  selectedText: {
    color: theme.text.inverse,
    fontWeight: "700",
  },
  legend: {
    flexDirection: "row",
    gap: 14,
    marginTop: 12,
    paddingHorizontal: 6,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  legendDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  legendText: {
    color: theme.text.secondary,
    fontSize: 11,
  },
});

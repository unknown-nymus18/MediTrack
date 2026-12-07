import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

/* ---------- Types ---------- */

export type MarkedDates = {
  // key format: 'YYYY-MM-DD'
  [date: string]: { dotColor?: string; disabled?: boolean };
};

export type CalendarProps = {
  /** Currently selected date (controlled). */
  selectedDate?: Date | null;
  /** Called when the user taps a day. */
  onSelectDate?: (date: Date) => void;
  /** Month shown first. Defaults to selectedDate or today. */
  initialMonth?: Date;
  /** Earliest / latest selectable dates. */
  minDate?: Date;
  maxDate?: Date;
  /** Days with a dot underneath (events) or disabled. */
  markedDates?: MarkedDates;
  /** 0 = Sunday, 1 = Monday. */
  firstDayOfWeek?: 0 | 1;
  /** Accent colour for selection and today. */
  accentColor?: string;
  /** Called whenever the visible month changes. */
  onMonthChange?: (month: Date) => void;
};

/* ---------- Date helpers ---------- */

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
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate());

const isSameDay = (a?: Date | null, b?: Date | null) =>
  !!a &&
  !!b &&
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

export const toKey = (d: Date) => {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
};

/** Always returns 42 cells (6 weeks) so the grid height never jumps. */
function buildMonthGrid(year: number, month: number, firstDayOfWeek: 0 | 1) {
  const firstOfMonth = new Date(year, month, 1);
  const offset = (firstOfMonth.getDay() - firstDayOfWeek + 7) % 7;
  const start = new Date(year, month, 1 - offset);

  return Array.from({ length: 42 }, (_, i) => {
    const date = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + i,
    );
    return { date, inMonth: date.getMonth() === month };
  });
}

/* ---------- Component ---------- */

export default function Calendar({
  selectedDate = null,
  onSelectDate,
  initialMonth,
  minDate,
  maxDate,
  markedDates = {},
  firstDayOfWeek = 0,
  accentColor = "#2563EB",
  onMonthChange,
}: CalendarProps) {
  const today = startOfDay(new Date());
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const base = initialMonth ?? selectedDate ?? today;
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();

  const cells = useMemo(
    () => buildMonthGrid(year, month, firstDayOfWeek),
    [year, month, firstDayOfWeek],
  );

  const weekdayLabels = useMemo(
    () => [
      ...WEEKDAYS.slice(firstDayOfWeek),
      ...WEEKDAYS.slice(0, firstDayOfWeek),
    ],
    [firstDayOfWeek],
  );

  const min = minDate ? startOfDay(minDate) : null;
  const max = maxDate ? startOfDay(maxDate) : null;

  const canGoPrev = !min || new Date(year, month, 1) > min;
  const canGoNext = !max || new Date(year, month + 1, 0) < max;

  const changeMonth = (delta: number) => {
    const next = new Date(year, month + delta, 1);
    setVisibleMonth(next);
    onMonthChange?.(next);
  };

  const isDisabled = (date: Date) =>
    (min && date < min) ||
    (max && date > max) ||
    markedDates[toKey(date)]?.disabled;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => changeMonth(-1)}
          disabled={!canGoPrev}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          style={[styles.navButton, !canGoPrev && styles.navDisabled]}
        >
          <Text style={styles.navText}>‹</Text>
        </Pressable>

        <Text style={styles.monthTitle}>
          {MONTHS[month]} {year}
        </Text>

        <Pressable
          onPress={() => changeMonth(1)}
          disabled={!canGoNext}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Next month"
          style={[styles.navButton, !canGoNext && styles.navDisabled]}
        >
          <Text style={styles.navText}>›</Text>
        </Pressable>
      </View>

      {/* Weekday labels */}
      <View style={styles.row}>
        {weekdayLabels.map((d) => (
          <Text key={d} style={styles.weekday}>
            {d}
          </Text>
        ))}
      </View>

      {/* Day grid */}
      <View style={styles.grid}>
        {cells.map(({ date, inMonth }) => {
          const key = toKey(date);
          const selected = isSameDay(date, selectedDate);
          const isToday = isSameDay(date, today);
          const disabled = !!isDisabled(date);
          const mark = markedDates[key];

          return (
            <Pressable
              key={key}
              style={styles.cell}
              disabled={disabled}
              onPress={() => {
                if (!inMonth)
                  setVisibleMonth(
                    new Date(date.getFullYear(), date.getMonth(), 1),
                  );
                onSelectDate?.(date);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled }}
              accessibilityLabel={date.toDateString()}
            >
              <View
                style={[
                  styles.day,
                  isToday &&
                    !selected && { borderWidth: 1.5, borderColor: accentColor },
                  selected && { backgroundColor: accentColor },
                ]}
              >
                <Text
                  style={[
                    styles.dayText,
                    !inMonth && styles.outsideText,
                    disabled && styles.disabledText,
                    isToday &&
                      !selected && { color: accentColor, fontWeight: "700" },
                    selected && styles.selectedText,
                  ]}
                >
                  {date.getDate()}
                </Text>
              </View>
              {mark?.dotColor && (
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: selected ? accentColor : mark.dotColor },
                  ]}
                />
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/* ---------- Styles ---------- */

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  monthTitle: { fontSize: 18, fontWeight: "600", color: "#111827" },
  navButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F3F4F6",
  },
  navDisabled: { opacity: 0.3 },
  navText: { fontSize: 22, color: "#111827", marginTop: -2 },
  row: { flexDirection: "row", marginBottom: 4 },
  weekday: {
    flex: 1,
    textAlign: "center",
    fontSize: 12,
    fontWeight: "600",
    color: "#6B7280",
  },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  day: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  dayText: { fontSize: 15, color: "#111827" },
  outsideText: { color: "#D1D5DB" },
  disabledText: { color: "#D1D5DB", textDecorationLine: "line-through" },
  selectedText: { color: "#fff", fontWeight: "700" },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    position: "absolute",
    bottom: 3,
  },
});

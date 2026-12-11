import { colors } from "@/constants/Colors";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

const theme = colors.light;

export type DayAdherence = {
  /** Monday-first label. */
  day: "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
  taken: number;
  scheduled: number;
};

const PLOT_HEIGHT = 96;
const MIN_BAR_HEIGHT = 4; // keep a 0% day visible as a stub on the baseline
const BAR_COLOR = theme.accent.secondary;
const BAR_SELECTED_COLOR = theme.text.link;

const DAY_NAMES: Record<DayAdherence["day"], string> = {
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
  Sat: "Saturday",
  Sun: "Sunday",
};

function ratio(day: DayAdherence) {
  return day.scheduled === 0 ? 0 : day.taken / day.scheduled;
}

/** Monday-first index of today (0 = Mon … 6 = Sun). */
function todayIndex() {
  return (new Date().getDay() + 6) % 7;
}

export default function WeeklyAdherenceChart({
  days,
}: {
  days: DayAdherence[];
}) {
  const today = todayIndex();
  const [selected, setSelected] = useState(today);

  const taken = days.reduce((sum, d) => sum + d.taken, 0);
  const scheduled = days.reduce((sum, d) => sum + d.scheduled, 0);
  const percent = scheduled === 0 ? 0 : Math.round((taken / scheduled) * 100);

  const selectedDay = days[selected];

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>This week</Text>
        <Text style={styles.percent}>{percent}%</Text>
      </View>
      <Text style={styles.summary}>
        {taken} of {scheduled} doses marked as taken
      </Text>

      <View style={styles.plot}>
        {days.map((day, index) => {
          const isSelected = index === selected;
          const height = Math.max(MIN_BAR_HEIGHT, ratio(day) * PLOT_HEIGHT);
          return (
            <Pressable
              key={day.day}
              onPress={() => setSelected(index)}
              style={styles.column}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${DAY_NAMES[day.day]}${
                index === today ? ", today" : ""
              }: ${day.taken} of ${day.scheduled} doses taken`}
            >
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.bar,
                    {
                      height,
                      backgroundColor: isSelected
                        ? BAR_SELECTED_COLOR
                        : BAR_COLOR,
                    },
                  ]}
                />
              </View>
              <Text
                style={[
                  styles.dayLabel,
                  index === today && styles.dayLabelToday,
                ]}
              >
                {day.day[0]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {selectedDay && (
        <Text style={styles.caption}>
          {selected === today ? "Today" : DAY_NAMES[selectedDay.day]} ·{" "}
          {selectedDay.taken} of {selectedDay.scheduled} doses taken
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.surface.card,
    borderRadius: 16,
    padding: 16,
    shadowColor: "#5B7792",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  header: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 10,
  },
  title: {
    color: theme.text.primary,
    fontSize: 18,
    fontWeight: "700",
  },
  percent: {
    color: theme.text.primary,
    fontSize: 18,
    fontWeight: "800",
  },
  summary: {
    color: theme.text.secondary,
    fontSize: 12,
    marginTop: 4,
    marginBottom: 16,
  },
  plot: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  column: {
    flex: 1,
    alignItems: "center",
  },
  barTrack: {
    height: PLOT_HEIGHT,
    width: "100%",
    alignItems: "center",
    justifyContent: "flex-end",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.border.subtle,
  },
  bar: {
    width: "62%",
    maxWidth: 26,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  dayLabel: {
    color: theme.text.secondary,
    fontSize: 11,
    marginTop: 6,
  },
  dayLabelToday: {
    color: theme.text.primary,
    fontWeight: "700",
  },
  caption: {
    color: theme.text.secondary,
    fontSize: 12,
    marginTop: 12,
  },
});

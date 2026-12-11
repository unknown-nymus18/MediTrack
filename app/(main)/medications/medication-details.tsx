import { colors } from "@/constants/Colors";
import {
  deleteMedication,
  formatDoseTime,
  fromDateKey,
  getStatus,
  UNITS,
  useMedication,
} from "@/lib/medications";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { useBottomTabBarHeight } from "expo-router/tabs";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

const theme = colors.light;
const SCREEN_BACKGROUND = "#F4F8FC";

function formatDate(key: string) {
  return fromDateKey(key).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

export default function MedicationDetails() {
  const tabBarHeight = useBottomTabBarHeight();
  const { id } = useLocalSearchParams<{ id: string }>();
  const medication = useMedication(id);

  if (!medication) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.detail}>This medication no longer exists.</Text>
      </View>
    );
  }

  const isActive = getStatus(medication) === "active";
  const unit = UNITS[medication.form];

  const confirmDelete = () =>
    Alert.alert(
      `Delete ${medication.name}?`,
      "Its reminders will be cancelled. This can't be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            if (router.canGoBack()) router.back();
            else router.replace("/medications" as Href);
            deleteMedication(medication.id);
          },
        },
      ],
    );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: tabBarHeight + 24 },
      ]}
    >
      <Text style={styles.title}>{medication.name}</Text>
      <Text style={styles.detail}>
        {medication.form} · {medication.dosage}
      </Text>
      <Text style={[styles.status, !isActive && styles.statusInactive]}>
        {isActive ? "Active" : "Discontinued"}
      </Text>

      <View style={styles.card}>
        <Row label="Frequency" value={medication.frequency} />
        <Row
          label="Reminders"
          value={
            medication.times.length > 0
              ? medication.times.map(formatDoseTime).join(", ")
              : "None (as needed)"
          }
        />
        <Row label="Start date" value={formatDate(medication.startDate)} />
        <Row
          label="End date"
          value={
            medication.endDate
              ? formatDate(medication.endDate)
              : "Ongoing treatment"
          }
        />
      </View>

      {(medication.instructions ||
        medication.clinician ||
        medication.quantity !== null ||
        medication.refillThreshold !== null) && (
        <View style={styles.card}>
          {!!medication.instructions && (
            <Row label="Instructions" value={medication.instructions} />
          )}
          {!!medication.clinician && (
            <Row label="Prescribing clinician" value={medication.clinician} />
          )}
          {medication.quantity !== null && (
            <Row label="Quantity" value={`${medication.quantity} ${unit}`} />
          )}
          {medication.refillThreshold !== null && (
            <Row
              label="Refill threshold"
              value={`${medication.refillThreshold} ${unit}`}
            />
          )}
        </View>
      )}

      <Pressable
        onPress={confirmDelete}
        style={({ pressed }) => [
          styles.deleteButton,
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
      >
        <Text style={styles.deleteText}>Delete medication</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: SCREEN_BACKGROUND,
  },
  centered: {
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  content: {
    padding: 24,
    gap: 8,
  },
  title: {
    color: theme.text.primary,
    fontSize: 26,
    fontWeight: "700",
  },
  detail: {
    color: theme.text.secondary,
    fontSize: 14,
    lineHeight: 20,
  },
  status: {
    color: theme.text.link,
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 12,
  },
  statusInactive: {
    color: theme.text.secondary,
  },
  card: {
    backgroundColor: theme.surface.card,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 4,
    marginBottom: 12,
  },
  row: {
    paddingVertical: 12,
    gap: 3,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.border.subtle,
  },
  rowLabel: {
    color: theme.text.secondary,
    fontSize: 12,
    fontWeight: "500",
  },
  rowValue: {
    color: theme.text.primary,
    fontSize: 16,
  },
  deleteButton: {
    height: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.additional.errorBackground,
    marginTop: 8,
  },
  deleteText: {
    color: theme.status.error,
    fontSize: 16,
    fontWeight: "600",
  },
  pressed: {
    opacity: 0.85,
  },
});

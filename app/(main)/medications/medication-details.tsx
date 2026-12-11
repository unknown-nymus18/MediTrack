import { colors } from "@/constants/Colors";
import { mockMedications } from "@/constants/mockData";
import { useLocalSearchParams } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

const theme = colors.light;

export default function MedicationDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const medication = mockMedications.find((m) => m.id === id);

  if (!medication) {
    return (
      <View style={styles.container}>
        <Text style={styles.detail}>Medication not found.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>
        {medication.name} · {medication.strength}
      </Text>
      <Text style={styles.detail}>
        {medication.form} · {medication.dosage}
      </Text>
      <Text style={styles.detail}>
        {medication.frequency} · {medication.times.join(", ")}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
    padding: 20,
  },
  title: {
    color: theme.text.primary,
    fontSize: 24,
    fontWeight: "800",
    marginBottom: 8,
  },
  detail: {
    color: theme.text.secondary,
    fontSize: 14,
    lineHeight: 20,
  },
});

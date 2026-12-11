import { colors } from "@/constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker, {
  DateTimePickerAndroid,
} from "@react-native-community/datetimepicker";
import { router, type Href } from "expo-router";
import { useBottomTabBarHeight } from "expo-router/tabs";
import { useState, type ReactNode } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const theme = colors.light;

const MEDICATION_TYPES = [
  "Tablet",
  "Capsule",
  "Softgel",
  "Liquid",
  "Injection",
  "Inhaler",
  "Drops",
  "Cream",
] as const;

const FREQUENCIES = [
  "Once daily",
  "Twice daily",
  "3 times daily",
  "Every other day",
  "Weekly",
  "As needed",
] as const;

function formatTime(date: Date) {
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDate(date: Date) {
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function defaultTime() {
  const d = new Date();
  d.setHours(9, 0, 0, 0);
  return d;
}

function FieldCard({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label} *</Text>
      {children}
    </View>
  );
}

function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (value: T) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <FieldCard label={label}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        style={styles.selectRow}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
      >
        <Text style={styles.value}>{value}</Text>
        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={14}
          color={theme.text.primary}
        />
      </Pressable>
      {open && (
        <View style={styles.options}>
          {options.map((option) => {
            const selected = option === value;
            return (
              <Pressable
                key={option}
                onPress={() => {
                  onChange(option);
                  setOpen(false);
                }}
                style={[styles.option, selected && styles.optionSelected]}
              >
                <Text style={styles.optionText}>{option}</Text>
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
    </FieldCard>
  );
}

function DateTimeField({
  label,
  mode,
  value,
  onChange,
}: {
  label: string;
  mode: "date" | "time";
  value: Date;
  onChange: (value: Date) => void;
}) {
  const formatted = mode === "date" ? formatDate(value) : formatTime(value);

  if (Platform.OS === "ios") {
    return (
      <FieldCard label={label}>
        <View style={styles.selectRow}>
          <Text style={styles.value}>{formatted}</Text>
          <DateTimePicker
            value={value}
            mode={mode}
            display="compact"
            accentColor={theme.accent.primary}
            onValueChange={(_, date) => onChange(date)}
          />
        </View>
      </FieldCard>
    );
  }

  return (
    <FieldCard label={label}>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          DateTimePickerAndroid.open({
            value,
            mode,
            onValueChange: (_, date) => onChange(date),
          })
        }
      >
        <Text style={styles.value}>{formatted}</Text>
      </Pressable>
    </FieldCard>
  );
}

export default function AddMedication() {
  const tabBarHeight = useBottomTabBarHeight();
  const [name, setName] = useState("");
  const [type, setType] = useState<(typeof MEDICATION_TYPES)[number]>("Tablet");
  const [dosage, setDosage] = useState("");
  const [frequency, setFrequency] =
    useState<(typeof FREQUENCIES)[number]>("Once daily");
  const [time, setTime] = useState(defaultTime);
  const [startDate, setStartDate] = useState(() => new Date());

  const canSave = name.trim().length > 0 && dosage.trim().length > 0;

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/medications" as Href);
  };

  const handleSave = () => {
    if (!canSave) {
      Alert.alert(
        "Missing details",
        "Please enter the medication name and dosage instructions.",
      );
      return;
    }
    // TODO: persist the medication once storage is wired up.
    goBack();
  };

  return (
    <SafeAreaView edges={["top"]} style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={[
          styles.content,
          { paddingBottom: tabBarHeight + 32 },
        ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable onPress={goBack} hitSlop={8} style={styles.back}>
            <Text style={styles.backText}>‹ Back</Text>
          </Pressable>

          <Text style={styles.title}>Add medication</Text>
          <Text style={styles.subtitle}>
            Enter the instructions on your prescription.
          </Text>

          <FieldCard label="Medication name">
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Atorvastatin"
              placeholderTextColor={theme.text.secondary}
              style={styles.input}
              autoCapitalize="words"
              returnKeyType="next"
            />
          </FieldCard>

          <SelectField
            label="Medication type"
            value={type}
            options={MEDICATION_TYPES}
            onChange={setType}
          />

          <FieldCard label="Dosage instructions">
            <TextInput
              value={dosage}
              onChangeText={setDosage}
              placeholder="e.g. 10 mg · Take 1 tablet"
              placeholderTextColor={theme.text.secondary}
              style={styles.input}
            />
          </FieldCard>

          <SelectField
            label="Frequency"
            value={frequency}
            options={FREQUENCIES}
            onChange={setFrequency}
          />

          <DateTimeField
            label="Administration time"
            mode="time"
            value={time}
            onChange={setTime}
          />

          <DateTimeField
            label="Start date"
            mode="date"
            value={startDate}
            onChange={setStartDate}
          />

          <TouchableOpacity
            style={[styles.saveButton, !canSave && styles.saveButtonDisabled]}
            activeOpacity={0.8}
            onPress={handleSave}
          >
            <Text style={styles.saveText}>Save medication</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  back: {
    alignSelf: "flex-start",
    marginBottom: 18,
  },
  backText: {
    color: theme.text.primary,
    fontSize: 13,
    fontWeight: "600",
  },
  title: {
    color: theme.text.primary,
    fontSize: 30,
    lineHeight: 38,
    fontWeight: "800",
    marginBottom: 20,
  },
  subtitle: {
    color: theme.text.secondary,
    fontSize: 14,
    marginBottom: 14,
  },
  field: {
    backgroundColor: theme.surface.card,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
    shadowColor: "#5B7792",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  label: {
    color: theme.text.primary,
    fontSize: 11,
    marginBottom: 6,
  },
  input: {
    color: theme.text.primary,
    fontSize: 16,
    paddingVertical: 4,
  },
  value: {
    color: theme.text.primary,
    fontSize: 16,
    paddingVertical: 4,
  },
  selectRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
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
  saveButton: {
    height: 50,
    borderRadius: 14,
    backgroundColor: theme.accent.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },
  saveButtonDisabled: {
    opacity: 0.5,
  },
  saveText: {
    color: theme.text.onAccent,
    fontSize: 16,
    fontWeight: "700",
  },
});

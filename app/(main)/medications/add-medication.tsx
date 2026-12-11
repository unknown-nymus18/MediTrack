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
  View,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const theme = colors.light;

// Same screen background as the Medications list (Figma "background" token).
const SCREEN_BACKGROUND = "#F4F8FC";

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
type MedicationType = (typeof MEDICATION_TYPES)[number];

// Unit used for quantity / refill threshold, e.g. "30 tablets".
const UNITS: Record<MedicationType, string> = {
  Tablet: "tablets",
  Capsule: "capsules",
  Softgel: "softgels",
  Liquid: "ml",
  Injection: "doses",
  Inhaler: "puffs",
  Drops: "ml",
  Cream: "applications",
};

const FREQUENCIES = [
  "Once daily",
  "Twice daily",
  "3 times daily",
  "Every other day",
  "Weekly",
  "As needed",
] as const;
type Frequency = (typeof FREQUENCIES)[number];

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
  d.setHours(21, 0, 0, 0);
  return d;
}

function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

// ---- Field building blocks --------------------------------------------------

type Marker = "required" | "optional" | "none";

function FieldCard({
  label,
  marker = "required",
  children,
}: {
  label: string;
  marker?: Marker;
  children: ReactNode;
}) {
  const suffix =
    marker === "required" ? " *" : marker === "optional" ? " (optional)" : "";
  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {label}
        {suffix}
      </Text>
      {children}
    </View>
  );
}

function TextField({
  label,
  marker,
  ...input
}: { label: string; marker?: Marker } & TextInputProps) {
  return (
    <FieldCard label={label} marker={marker}>
      <TextInput
        placeholderTextColor={theme.text.secondary}
        style={[styles.input, input.multiline && styles.multiline]}
        accessibilityLabel={label}
        {...input}
      />
    </FieldCard>
  );
}

/** Number input followed by a unit, e.g. "30 tablets". */
function QuantityField({
  label,
  value,
  unit,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  unit: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <FieldCard label={label} marker="optional">
      <View style={styles.inlineRow}>
        <TextInput
          value={value}
          onChangeText={(t) => onChange(t.replace(/[^0-9]/g, ""))}
          placeholder={placeholder}
          placeholderTextColor={theme.text.secondary}
          keyboardType="number-pad"
          style={[styles.input, styles.quantityInput]}
          accessibilityLabel={label}
          maxLength={4}
        />
        {value.length > 0 && <Text style={styles.value}>{unit}</Text>}
      </View>
    </FieldCard>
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
        style={styles.inlineRow}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        accessibilityState={{ expanded: open }}
      >
        <Text style={styles.value}>{value}</Text>
        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={13}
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
                accessibilityRole="button"
                accessibilityState={{ selected }}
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

function openAndroidPicker(
  mode: "date" | "time",
  value: Date,
  onChange: (value: Date) => void,
  minimumDate?: Date,
) {
  DateTimePickerAndroid.open({
    value,
    mode,
    minimumDate,
    onValueChange: (_, date) => onChange(date),
  });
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
        <View style={styles.spreadRow}>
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
        accessibilityLabel={`${label}: ${formatted}`}
        onPress={() => openAndroidPicker(mode, value, onChange)}
      >
        <Text style={styles.value}>{formatted}</Text>
      </Pressable>
    </FieldCard>
  );
}

/** End date that defaults to "Ongoing treatment" until the user picks one. */
function EndDateField({
  value,
  minimumDate,
  onChange,
}: {
  value: Date | null;
  minimumDate: Date;
  onChange: (value: Date | null) => void;
}) {
  const label = "End date";

  if (value === null) {
    const pick = () => {
      const initial = addDays(minimumDate, 30);
      if (Platform.OS === "ios") onChange(initial);
      else openAndroidPicker("date", initial, onChange, minimumDate);
    };
    return (
      <FieldCard label={label}>
        <Pressable
          onPress={pick}
          style={styles.spreadRow}
          accessibilityRole="button"
          accessibilityLabel="End date: ongoing treatment. Tap to set an end date."
        >
          <Text style={styles.value}>Ongoing treatment</Text>
          <Text style={styles.linkText}>Set date</Text>
        </Pressable>
      </FieldCard>
    );
  }

  const clear = (
    <Pressable
      onPress={() => onChange(null)}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel="Clear end date"
    >
      <Ionicons name="close-circle" size={20} color={theme.text.secondary} />
    </Pressable>
  );

  return (
    <FieldCard label={label}>
      <View style={styles.spreadRow}>
        {Platform.OS === "ios" ? (
          <>
            <Text style={styles.value}>{formatDate(value)}</Text>
            <View style={styles.inlineRow}>
              <DateTimePicker
                value={value}
                mode="date"
                display="compact"
                minimumDate={minimumDate}
                accentColor={theme.accent.primary}
                onValueChange={(_, date) => onChange(date)}
              />
              {clear}
            </View>
          </>
        ) : (
          <>
            <Pressable
              onPress={() =>
                openAndroidPicker("date", value, onChange, minimumDate)
              }
              accessibilityRole="button"
              accessibilityLabel={`End date: ${formatDate(value)}`}
            >
              <Text style={styles.value}>{formatDate(value)}</Text>
            </Pressable>
            {clear}
          </>
        )}
      </View>
    </FieldCard>
  );
}

// ---- Screen -----------------------------------------------------------------

export default function AddMedication() {
  const tabBarHeight = useBottomTabBarHeight();
  const [name, setName] = useState("");
  const [type, setType] = useState<MedicationType>("Tablet");
  const [dosage, setDosage] = useState("");
  const [frequency, setFrequency] = useState<Frequency>("Once daily");
  const [time, setTime] = useState(defaultTime);
  const [startDate, setStartDate] = useState(() => new Date());
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [instructions, setInstructions] = useState("");
  const [clinician, setClinician] = useState("");
  const [quantity, setQuantity] = useState("");
  const [refillThreshold, setRefillThreshold] = useState("");

  const unit = UNITS[type];
  const canSave = name.trim().length > 0 && dosage.trim().length > 0;

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/medications" as Href);
  };

  const changeStartDate = (date: Date) => {
    setStartDate(date);
    // Keep the end date after the start date.
    if (endDate && endDate < date) setEndDate(date);
  };

  const handleSave = () => {
    if (!canSave) {
      Alert.alert(
        "Missing details",
        "Please enter the medication name and dosage instructions.",
      );
      return;
    }
    if (
      quantity &&
      refillThreshold &&
      Number(refillThreshold) > Number(quantity)
    ) {
      Alert.alert(
        "Check refill threshold",
        "The refill threshold can't be more than the quantity you have.",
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

          <Text style={styles.title}>Add medication</Text>
          <Text style={styles.subtitle}>
            Enter the instructions on your prescription.
          </Text>

          <TextField
            label="Medication name"
            value={name}
            onChangeText={setName}
            placeholder="e.g. Atorvastatin"
            autoCapitalize="words"
            returnKeyType="next"
          />

          <SelectField
            label="Medication type"
            value={type}
            options={MEDICATION_TYPES}
            onChange={setType}
          />

          <TextField
            label="Dosage instructions"
            value={dosage}
            onChangeText={setDosage}
            placeholder={`e.g. 10 mg · Take 1 ${type.toLowerCase()}`}
          />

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
            onChange={changeStartDate}
          />

          <EndDateField
            value={endDate}
            minimumDate={startDate}
            onChange={setEndDate}
          />

          <TextField
            label="Additional instructions"
            marker="none"
            value={instructions}
            onChangeText={setInstructions}
            placeholder="e.g. Take in the evening."
            multiline
          />

          <TextField
            label="Prescribing clinician"
            marker="optional"
            value={clinician}
            onChangeText={setClinician}
            placeholder="e.g. Dr. Sarah Patel"
            autoCapitalize="words"
          />

          <QuantityField
            label="Quantity"
            value={quantity}
            unit={unit}
            onChange={setQuantity}
            placeholder={`e.g. 30 ${unit}`}
          />

          <QuantityField
            label="Refill threshold"
            value={refillThreshold}
            unit={unit}
            onChange={setRefillThreshold}
            placeholder={`e.g. 7 ${unit}`}
          />

          <Text style={styles.disclaimer}>
            Follow your prescribed instructions. MediTrack does not recommend or
            change doses.
          </Text>

          <Pressable
            onPress={handleSave}
            style={({ pressed }) => [
              styles.button,
              styles.saveButton,
              !canSave && styles.disabled,
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSave }}
          >
            <Text style={styles.saveText}>Save Medication</Text>
          </Pressable>

          <Pressable
            onPress={goBack}
            style={({ pressed }) => [
              styles.button,
              styles.cancelButton,
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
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
    backgroundColor: SCREEN_BACKGROUND,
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
    paddingHorizontal: 0,
  },
  multiline: {
    minHeight: 44,
    textAlignVertical: "top",
  },
  quantityInput: {
    minWidth: 24,
  },
  value: {
    color: theme.text.primary,
    fontSize: 16,
    paddingVertical: 4,
  },
  linkText: {
    color: theme.text.link,
    fontSize: 14,
    fontWeight: "600",
  },
  inlineRow: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
  },
  spreadRow: {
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
  disclaimer: {
    color: theme.text.secondary,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
    marginBottom: 18,
  },
  button: {
    height: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButton: {
    backgroundColor: theme.accent.primary,
    marginBottom: 12,
  },
  cancelButton: {
    backgroundColor: theme.surface.subtle,
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.85,
  },
  saveText: {
    color: theme.text.onAccent,
    fontSize: 16,
    fontWeight: "700",
  },
  cancelText: {
    color: theme.text.primary,
    fontSize: 16,
    fontWeight: "600",
  },
});

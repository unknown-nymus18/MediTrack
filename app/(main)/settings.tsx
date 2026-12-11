import { colors } from "@/constants/Colors";
import { mockUser } from "@/constants/mockData";
import { Ionicons } from "@expo/vector-icons";
import { useState, type ComponentProps, type ReactNode } from "react";
import { useBottomTabBarHeight } from "expo-router/tabs";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const theme = colors.light;

type IconName = ComponentProps<typeof Ionicons>["name"];

type RowProps = {
  icon: IconName;
  label: string;
  detail?: string;
  danger?: boolean;
  isLast?: boolean;
  onPress?: () => void;
  right?: ReactNode;
};

function SettingsRow({
  icon,
  label,
  detail,
  danger,
  isLast,
  onPress,
  right,
}: RowProps) {
  const tint = danger ? theme.status.error : theme.accent.primary;

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.row,
        !isLast && styles.rowDivider,
        pressed && styles.rowPressed,
      ]}
    >
      <View
        style={[
          styles.iconTile,
          danger && { backgroundColor: colors.additional.errorBackground },
        ]}
      >
        <Ionicons name={icon} size={18} color={tint} />
      </View>
      <Text style={[styles.rowLabel, danger && { color: theme.status.error }]}>
        {label}
      </Text>
      {detail ? <Text style={styles.rowDetail}>{detail}</Text> : null}
      {right ??
        (onPress && !danger ? (
          <Ionicons
            name="chevron-forward"
            size={16}
            color={theme.text.secondary}
          />
        ) : null)}
    </Pressable>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

function Toggle({
  value,
  onValueChange,
}: {
  value: boolean;
  onValueChange: (v: boolean) => void;
}) {
  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      trackColor={{ false: theme.border.subtle, true: theme.accent.primary }}
      thumbColor="#FFFFFF"
      ios_backgroundColor={theme.border.subtle}
    />
  );
}

export default function Settings() {
  const tabBarHeight = useBottomTabBarHeight();
  const [doseReminders, setDoseReminders] = useState(true);
  const [refillAlerts, setRefillAlerts] = useState(true);
  const [reminderSound, setReminderSound] = useState(false);
  const noop = () => {};

  return (
    <SafeAreaView edges={["top"]} style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: tabBarHeight + 32 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Settings</Text>
        <Text style={styles.subtitle}>
          Make MediTrack work the way you do.
        </Text>

        <Pressable
          onPress={noop}
          style={({ pressed }) => [
            styles.profileCard,
            pressed && { opacity: 0.9 },
          ]}
        >
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{mockUser.firstName[0]}</Text>
          </View>
          <View style={styles.profileText}>
            <Text style={styles.profileName}>{mockUser.firstName}</Text>
            <Text style={styles.profileMeta}>View and edit your profile</Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={theme.text.inverse}
          />
        </Pressable>

        <Section title="Reminders">
          <SettingsRow
            icon="notifications-outline"
            label="Dose reminders"
            right={
              <Toggle value={doseReminders} onValueChange={setDoseReminders} />
            }
          />
          <SettingsRow
            icon="refresh-outline"
            label="Refill alerts"
            right={
              <Toggle value={refillAlerts} onValueChange={setRefillAlerts} />
            }
          />
          <SettingsRow
            icon="volume-medium-outline"
            label="Reminder sound"
            right={
              <Toggle value={reminderSound} onValueChange={setReminderSound} />
            }
          />
          <SettingsRow
            icon="time-outline"
            label="Snooze length"
            detail="10 min"
            onPress={noop}
            isLast
          />
        </Section>

        <Section title="Care & sharing">
          <SettingsRow
            icon="people-outline"
            label="Caregivers"
            detail="1 person"
            onPress={noop}
          />
          <SettingsRow
            icon="share-outline"
            label="Export health summary"
            onPress={noop}
            isLast
          />
        </Section>

        <Section title="Preferences">
          <SettingsRow
            icon="contrast-outline"
            label="Appearance"
            detail="Light"
            onPress={noop}
          />
          <SettingsRow
            icon="text-outline"
            label="Text size"
            detail="Default"
            onPress={noop}
          />
          <SettingsRow
            icon="language-outline"
            label="Language"
            detail="English"
            onPress={noop}
            isLast
          />
        </Section>

        <Section title="Privacy & support">
          <SettingsRow
            icon="lock-closed-outline"
            label="Privacy & data"
            onPress={noop}
          />
          <SettingsRow
            icon="help-circle-outline"
            label="Help & feedback"
            onPress={noop}
          />
          <SettingsRow
            icon="information-circle-outline"
            label="About MediTrack"
            detail="v1.0.0"
            onPress={noop}
            isLast
          />
        </Section>

        <View style={styles.card}>
          <SettingsRow
            icon="log-out-outline"
            label="Sign out"
            danger
            onPress={noop}
            isLast
          />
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
  title: {
    color: theme.text.primary,
    fontSize: 30,
    lineHeight: 38,
    fontWeight: "800",
    marginBottom: 6,
  },
  subtitle: {
    color: theme.text.secondary,
    fontSize: 14,
    marginBottom: 22,
  },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.surface.emphasis,
    borderRadius: 20,
    padding: 16,
    marginBottom: 26,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: theme.accent.primary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  avatarText: {
    color: theme.text.onAccent,
    fontSize: 22,
    fontWeight: "800",
  },
  profileText: {
    flex: 1,
  },
  profileName: {
    color: theme.text.inverse,
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 2,
  },
  profileMeta: {
    color: theme.accent.secondary,
    fontSize: 13,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    color: theme.text.secondary,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    marginBottom: 10,
    marginLeft: 4,
  },
  card: {
    backgroundColor: theme.surface.card,
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#5B7792",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 12,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.border.subtle,
  },
  rowPressed: {
    backgroundColor: theme.surface.subtle,
  },
  iconTile: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: theme.surface.subtle,
    alignItems: "center",
    justifyContent: "center",
  },
  rowLabel: {
    flex: 1,
    color: theme.text.primary,
    fontSize: 15,
    fontWeight: "600",
  },
  rowDetail: {
    color: theme.text.secondary,
    fontSize: 13,
  },
});

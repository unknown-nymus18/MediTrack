import MorphingFab, {
  MorphingFabSlot,
  useMorphingFab,
} from "@/components/MorphingFab";
import { colors } from "@/constants/Colors";
import {
  formatDoseTime,
  getStatus,
  useMedications,
  type Medication,
  type MedicationStatus,
} from "@/lib/medications";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useBottomTabBarHeight } from "expo-router/tabs";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

const theme = colors.light;

// The Figma "background" token for this screen is #F4F8FC, which differs from
// colors.light.background (#EAF4FC). With the project value the filter bar
// (surface.subtle, also #EAF4FC) would disappear into the page.
const SCREEN_BACKGROUND = "#F4F8FC";

const SECTION_GAP = 20;
const H_PADDING = 24;

const LINE_HEIGHT = 1.45;
const lh = (fontSize: number) => Math.round(fontSize * LINE_HEIGHT * 100) / 100;

type Filter = MedicationStatus | "all";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "active", label: "Active" },
  { key: "all", label: "All" },
  { key: "discontinued", label: "Discontinued" },
];

function MedicationCard({ medication }: { medication: Medication }) {
  const isActive = getStatus(medication) === "active";
  const schedule =
    medication.times.length > 0
      ? `${medication.frequency} · ${medication.times.map(formatDoseTime).join(", ")}`
      : medication.frequency;

  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: "/medications/medication-details",
          params: { id: medication.id },
        })
      }
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${medication.name}, ${medication.dosage}, ${
        isActive ? "active" : "discontinued"
      }. View details`}
    >
      <Text style={styles.cardTitle}>{medication.name}</Text>
      <Text style={styles.cardDetail}>
        {medication.form} · {medication.dosage}
      </Text>
      <Text style={styles.cardDetail}>{schedule}</Text>

      <View style={styles.cardFooter}>
        <Text style={styles.cardLink}>
          <Text style={!isActive && styles.statusInactive}>
            {isActive ? "Active" : "Discontinued"}
          </Text>
          {"  ·  View details →"}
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

export default function Medications() {
  const tabBarHeight = useBottomTabBarHeight();
  const [filter, setFilter] = useState<Filter>("active");
  const [query, setQuery] = useState("");

  const medications = useMedications();

  const counts = useMemo(() => {
    const active = medications.filter((m) => getStatus(m) === "active").length;
    return {
      all: medications.length,
      active,
      discontinued: medications.length - active,
    };
  }, [medications]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return medications.filter((m) => {
      if (filter !== "all" && getStatus(m) !== filter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) || m.form.toLowerCase().includes(q)
      );
    });
  }, [medications, filter, query]);

  const header = (
    <View style={styles.header}>
      <Text style={styles.title}>My medications</Text>
      <Text style={styles.subtitle}>Your routine, all in one place.</Text>

      <View style={styles.searchCard}>
        <Text style={styles.searchLabel}>Search medications</Text>
        <View style={styles.searchRow}>
          <Text style={styles.searchGlyph}>⌕</Text>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search name or type"
            placeholderTextColor={theme.text.primary}
            style={styles.searchInput}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            clearButtonMode="while-editing"
            accessibilityLabel="Search medications"
          />
        </View>
      </View>

      <View style={styles.filterBar} accessibilityRole="tablist">
        {FILTERS.map(({ key, label }) => {
          const selected = filter === key;
          return (
            <Pressable
              key={key}
              onPress={() => setFilter(key)}
              hitSlop={8}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
            >
              <Text
                style={[styles.filterText, !selected && styles.filterInactive]}
              >
                {label}
                {"  "}
                {counts[key]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  // Round "+" FAB until the end of the list is reached, then it springs into
  // the full-width "Add Medication" button docked in the list's last slot.
  // bottomOffset sits it 20px above the floating tab bar.
  const fab = useMorphingFab({
    bottomOffset: tabBarHeight + SECTION_GAP,
    horizontalInset: H_PADDING,
  });

  return (
    <SafeAreaView edges={["top"]} style={styles.container}>
      {/* The add button is positioned in this view's coordinates, which are
          the list viewport's, so its scroll maths line up exactly. */}
      <View style={styles.listArea}>
        <Animated.FlatList
          data={visible}
          onScroll={fab.scrollHandler}
          scrollEventThrottle={16}
          onLayout={fab.onLayout}
          onContentSizeChange={fab.onContentSizeChange}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <MedicationCard medication={item} />}
          ItemSeparatorComponent={Separator}
          ListHeaderComponent={header}
          ListFooterComponent={MorphingFabSlot}
          ListFooterComponentStyle={styles.footer}
          ListEmptyComponent={
            <Text style={styles.empty}>
              {medications.length === 0
                ? "No medications yet. Add your first one to get reminders."
                : query.trim()
                  ? "No medications match your search."
                  : filter === "discontinued"
                    ? "No discontinued medications."
                    : "No active medications."}
            </Text>
          }
          contentContainerStyle={[
            styles.content,
            { paddingBottom: fab.bottomOffset },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        />

        <MorphingFab
          controller={fab}
          icon="add"
          label="Add Medication"
          onPress={() => router.push("/medications/add-medication")}
        />
      </View>
    </SafeAreaView>
  );
}

function Separator() {
  return <View style={{ height: SECTION_GAP }} />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: SCREEN_BACKGROUND,
  },
  listArea: {
    flex: 1,
  },
  content: {
    paddingHorizontal: H_PADDING,
    paddingTop: 16,
  },
  header: {
    gap: SECTION_GAP,
    marginBottom: SECTION_GAP,
  },
  footer: {
    marginTop: SECTION_GAP,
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
  searchCard: {
    height: 80,
    backgroundColor: theme.surface.card,
    borderWidth: 1,
    borderColor: theme.border.subtle,
    borderRadius: 16,
    paddingHorizontal: 15,
    paddingTop: 9,
  },
  searchLabel: {
    color: theme.text.secondary,
    fontSize: 12,
    lineHeight: lh(12),
    fontWeight: "500",
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4.6,
  },
  searchGlyph: {
    color: theme.text.primary,
    fontSize: 16,
    lineHeight: lh(16),
    fontWeight: "500",
    marginRight: 9,
  },
  searchInput: {
    flex: 1,
    color: theme.text.primary,
    fontSize: 16,
    fontWeight: "500",
    paddingVertical: 0,
    height: lh(16),
  },
  filterBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 24,
    backgroundColor: theme.surface.subtle,
    borderRadius: 20,
    padding: 12,
  },
  filterText: {
    color: theme.text.primary,
    fontSize: 13,
    lineHeight: lh(13),
    fontWeight: "600",
  },
  filterInactive: {
    color: theme.text.secondary,
  },
  card: {
    minHeight: 142,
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
  cardFooter: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginTop: "auto",
    paddingTop: 12,
  },
  cardLink: {
    flex: 1,
    color: theme.text.link,
    fontSize: 12,
    lineHeight: lh(12),
    fontWeight: "600",
  },
  statusInactive: {
    color: theme.text.secondary,
  },
  capsuleIcon: {
    width: 20,
    height: 20,
    marginRight: 1,
  },
  empty: {
    color: theme.text.secondary,
    fontSize: 14,
    textAlign: "center",
  },
});

import { colors } from "@/constants/Colors";
import { markOnboardingComplete } from "@/lib/onboarding";
import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";
import { useState } from "react";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export type WelcomeSlide = {
  id: string;
  title: string;
  description: string;
  illustration: {
    heading: string;
    cardTitle: string;
    cardDescription: string;
    reassurance: string;
  };
  buttonLabel: string;
};

export const welcomeSlides = [
  {
    id: "reminders",
    title: "Never Miss Your Medication",
    description:
      "Organize your medication schedules and receive timely reminders.",
    illustration: {
      heading: "Your routine, right on time",
      cardTitle: "Metformin · 500 mg",
      cardDescription: "8:00 AM · 1 tablet with breakfast",
      reassurance: "✓  A calmer health routine",
    },
    buttonLabel: "Next",
  },
  {
    id: "records",
    title: "Keep Everything Organized",
    description:
      "Store your medication information, prescriptions and doctor consultation notes in one place.",
    illustration: {
      heading: "Everything has a place",
      cardTitle: "Consultation with Dr. Sarah Patel",
      cardDescription: "June 12 · Notes and prescription saved",
      reassurance: "✓  A calmer health routine",
    },
    buttonLabel: "Next",
  },
  {
    id: "together",
    title: "Stay on Track Together",
    description:
      "Monitor your medication history and share selected information with trusted caregivers.",
    illustration: {
      heading: "Care, on your terms",
      cardTitle: "Emma Morgan · Caregiver",
      cardDescription: "Only sees what you choose to share",
      reassurance: "✓  Access is always in your hands",
    },
    buttonLabel: "Get Started",
  },
] as const satisfies readonly WelcomeSlide[];

export const welcomeConfig = {
  skipLabel: "Skip →",
  completionDestination: "login",
} as const;

export default function Welcome() {
  const [index, setIndex] = useState<number>(0);
  const { width } = useWindowDimensions();
  const slide = welcomeSlides[index];
  const iconNames = [
    "calendar-clear-outline",
    "document-text-outline",
    "people-outline",
  ] as const;

  const handleNext = () => {
    if (index < welcomeSlides.length - 1) {
      setIndex((current) => current + 1);
      return;
    }
    finishOnboarding();
  };

  const finishOnboarding = () => {
    markOnboardingComplete();
    router.replace("/(main)" as Href);
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.container}>
      <View style={styles.topRow}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={finishOnboarding}
        >
          <Text style={styles.skipText}>{welcomeConfig.skipLabel}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.hero}>
        <View style={styles.iconTile}>
          <Ionicons name={iconNames[index]} size={30} color="#FFFFFF" />
        </View>
        <Text style={styles.illustrationHeading}>
          {slide.illustration.heading}
        </Text>
        <View style={[styles.card, width < 360 && styles.cardNarrow]}>
          <Text style={styles.cardTitle}>{slide.illustration.cardTitle}</Text>
          <Text style={styles.cardDescription}>
            {slide.illustration.cardDescription}
          </Text>
          <Text style={styles.reassurance}>
            {slide.illustration.reassurance}
          </Text>
        </View>
      </View>

      <View style={styles.footer}>
        <View style={styles.pagination}>
          <Text style={styles.pageCount}>
            {index + 1} / {welcomeSlides.length}
          </Text>
          <View style={styles.dots}>
            {welcomeSlides.map((item, dotIndex) => (
              <View
                key={item.id}
                style={[styles.dot, dotIndex === index && styles.activeDot]}
              />
            ))}
          </View>
        </View>

        <Text style={styles.title}>{slide.title}</Text>
        <Text style={styles.description}>{slide.description}</Text>

        <TouchableOpacity
          style={styles.button}
          activeOpacity={0.8}
          onPress={handleNext}
        >
          <Text style={styles.buttonText}>{slide.buttonLabel}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.light.background,
  },
  topRow: {
    height: 42,
    justifyContent: "center",
    paddingHorizontal: 15,
  },
  skipText: {
    color: colors.light.text.link,
    fontSize: 12,
  },
  hero: {
    flex: 1,
    minHeight: 330,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 15,
  },
  iconTile: {
    width: 74,
    height: 74,
    borderRadius: 22,
    backgroundColor: colors.light.accent.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 17,
  },
  illustrationHeading: {
    color: colors.light.text.primary,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "700",
    marginBottom: 16,
  },
  card: {
    width: "100%",
    minHeight: 122,
    backgroundColor: colors.light.surface.card,
    borderRadius: 12,
    paddingHorizontal: 25,
    paddingVertical: 19,
    shadowColor: "#5B7792",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  cardNarrow: {
    paddingHorizontal: 18,
  },
  cardTitle: {
    color: colors.light.text.primary,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "700",
    marginBottom: 6,
  },
  cardDescription: {
    color: colors.light.text.secondary,
    fontSize: 12,
    lineHeight: 19,
  },
  reassurance: {
    color: "#64748B",
    fontSize: 11,
    lineHeight: 18,
  },
  footer: {
    paddingHorizontal: 15,
    paddingBottom: 5,
  },
  pagination: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
  },
  pageCount: {
    color: colors.light.text.primary,
    fontSize: 11,
    marginRight: 13,
  },
  dots: {
    flexDirection: "row",
    alignItems: "center",
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#D7E1EC",
    marginRight: 5,
  },
  activeDot: {
    backgroundColor: "#4A86C5",
  },
  title: {
    color: colors.light.text.primary,
    fontSize: 27,
    lineHeight: 34,
    fontWeight: "800",
    marginBottom: 10,
  },
  description: {
    color: colors.light.text.secondary,
    fontSize: 15,
    lineHeight: 20,
    maxWidth: 290,
    marginBottom: 25,
  },
  button: {
    height: 50,
    borderRadius: 11,
    backgroundColor: colors.light.accent.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    color: "#111827",
    fontSize: 14,
    fontWeight: "700",
  },
});

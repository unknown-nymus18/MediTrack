import Storage from "expo-sqlite/kv-store";

const ONBOARDING_KEY = "hasCompletedOnboarding";

export function hasCompletedOnboarding(): boolean {
  return Storage.getItemSync(ONBOARDING_KEY) === "true";
}

export function markOnboardingComplete(): void {
  Storage.setItemSync(ONBOARDING_KEY, "true");
}

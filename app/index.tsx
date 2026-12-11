import { hasCompletedOnboarding } from "@/lib/onboarding";
import { Redirect, type Href } from "expo-router";

export default function HomePage() {
  const href = (hasCompletedOnboarding() ? "/(main)" : "/(first-time)") as Href;
  return <Redirect href={href} />;
}

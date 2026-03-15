"use client";

import { useState } from "react";
import { OnboardingWizard } from "./OnboardingWizard";

type OnboardingCheckProps = {
  hasProperties: boolean;
  children: React.ReactNode;
};

export function OnboardingCheck({ hasProperties, children }: OnboardingCheckProps) {
  const [showOnboarding, setShowOnboarding] = useState(() => {
    // Only show onboarding on client if no properties and not previously completed
    if (typeof window === "undefined") return false;
    return !hasProperties && !localStorage.getItem("onboarding_completed");
  });

  if (showOnboarding) {
    return (
      <OnboardingWizard
        onComplete={() => {
          setShowOnboarding(false);
          window.location.reload();
        }}
      />
    );
  }

  return <>{children}</>;
}

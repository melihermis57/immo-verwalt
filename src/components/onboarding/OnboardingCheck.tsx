"use client";

import { useState, useSyncExternalStore } from "react";
import { OnboardingWizard } from "./OnboardingWizard";
import { useRouter } from "next/navigation";

type OnboardingCheckProps = {
  hasProperties: boolean;
  children: React.ReactNode;
};

function getOnboardingCompleted() {
  if (typeof window === "undefined") return true;
  return !!localStorage.getItem("onboarding_completed");
}

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

export function OnboardingCheck({ hasProperties, children }: OnboardingCheckProps) {
  const onboardingCompleted = useSyncExternalStore(subscribe, getOnboardingCompleted, () => true);
  const [dismissed, setDismissed] = useState(false);
  const router = useRouter();

  const shouldShow = !hasProperties && !onboardingCompleted && !dismissed;

  if (shouldShow) {
    return (
      <OnboardingWizard
        onComplete={() => {
          setDismissed(true);
          router.refresh();
        }}
      />
    );
  }

  return <>{children}</>;
}

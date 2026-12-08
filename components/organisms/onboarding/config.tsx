"use client";

/**
 * What the event decided, available to every step.
 *
 * The chips, the free line, the counts and the optional fields are the
 * organizer's choices, and the token is the attendee's. Both are needed deep
 * inside the composer, so they travel by context instead of through five
 * layers of props.
 */

import { createContext, useContext } from "react";

import type { OnboardingConfig } from "@/lib/onboarding/event-config";
import { buildOnboardingConfig } from "@/lib/onboarding/event-config";
import { defaultSetup } from "@/lib/organizer/setup-defaults";

export interface OnboardingContextValue {
  eventId: string;
  /** The attendee's token. Null until a public joiner has been let in. */
  token: string | null;
  config: OnboardingConfig;
}

/** The shipped defaults, for a screen rendered with no event behind it. */
const fallbackConfig = buildOnboardingConfig(
  defaultSetup({ name: "", slug: "" }),
);

const OnboardingContext = createContext<OnboardingContextValue>({
  eventId: "",
  token: null,
  config: fallbackConfig,
});

export const OnboardingProvider = OnboardingContext.Provider;

export function useOnboarding(): OnboardingContextValue {
  return useContext(OnboardingContext);
}

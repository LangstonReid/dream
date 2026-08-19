"use client";

import {
  type CountryCode,
  getCountries,
  getCountryCallingCode,
} from "libphonenumber-js";
import {
  ArrowDown,
  ArrowLeft,
  Check,
  ChevronDown,
  ListChecks,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Phone,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  UserRound,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import type { PriorProfileResponse } from "@/app/api/onboarding/[eventId]/prior-profile/route";
import { Button } from "@/components/atoms/button/button";
import { Modal } from "@/components/atoms/modal";
import { ThemeToggle } from "@/components/atoms/theme-toggle/theme-toggle";
import { DREAM_GIVE_CATEGORIES } from "@/lib/constants";
import {
  formatPhoneInput,
  type PhoneValue,
  validateRegionalPhoneNumber,
} from "@/lib/onboarding/phone";
import type { DbQualityCalibration } from "@/types/database";
import { fetchPolished } from "./polish-review-modal";
import {
  ReturningUserReview,
  type ReviewSubmitPayload,
} from "./returning-user-review";

export interface AISuggestion {
  description: string;
  category: string;
}

interface OnboardingEntry {
  description: string;
  category: string;
  tags: string[];
}

type FlowStep =
  | "publicGate"
  | "phone"
  | "dreamOne"
  | "giveOne"
  | "matchTeaser"
  | "dreamsMore"
  | "givesMore"
  | "phoneConfirm";

interface OnboardingFlowProps {
  pathType: "invited" | "public";
  eventId: string;
  eventName: string;
  logoUrl?: string | null;
  attendeeId?: string;
  token?: string;
  attendeeName?: string;
  attendeeEmail?: string;
  qualityCalibration?: DbQualityCalibration | null;
  onboardingHeadline?: string | null;
}

interface PublicJoinState {
  fullName: string;
  email: string;
}

interface TextDraft {
  description: string;
  category: string;
}

interface PolishReviewEntry {
  id: number;
  label: string;
  original: string;
  polished: string;
  changed: boolean;
  loading: boolean;
  error: string | null;
  usePolished: boolean;
  hasChosenText: boolean;
  category: string;
}

interface PolishReviewState {
  id: number;
  kind: "dream" | "give";
  nextStep: FlowStep;
  entries: PolishReviewEntry[];
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionResultLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionResultLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: {
        transcript: string;
      };
    };
  };
}

const INVITED_FLOW_STEPS = 7;
const PUBLIC_FLOW_STEPS = 8;
const SUGGESTIONS_ERROR =
  "Suggestions could not be loaded at this time. You can continue without them.";

const STEP_META: Record<
  FlowStep,
  { step: number; eyebrow: string; title: string; subtitle: string }
> = {
  publicGate: {
    step: 1,
    eyebrow: "Join the room · Step 1 of 8",
    title: "First, tell us who is joining.",
    subtitle:
      "This creates your private onboarding token before you build your attendee profile.",
  },
  phone: {
    step: 1,
    eyebrow: "You're invited",
    title: "Tell us your Dreams. Someone in this room can make them real.",
    subtitle: "Required. Only revealed to people you match with.",
  },
  dreamOne: {
    step: 2,
    eyebrow: "Attendee · Step 2 of 7",
    title: "What's your biggest goal right now?",
    subtitle: "Be specific — this helps us find the right people.",
  },
  giveOne: {
    step: 3,
    eyebrow: "Attendee · Step 3 of 7",
    title: "What can you help with?",
    subtitle:
      "Think: skills, connections, experience, capital, feedback, advice.",
  },
  matchTeaser: {
    step: 4,
    eyebrow: "Attendee · Step 4 of 7",
    title: "Here's who we found for you",
    subtitle:
      "Based on your first dream and give, Dream found people worth meeting. Add more to unlock more — and better — matches.",
  },
  dreamsMore: {
    step: 5,
    eyebrow: "Attendee · Step 5 of 7",
    title: "Two more things you're looking for",
    subtitle: "Optional — but more dreams = better matches.",
  },
  givesMore: {
    step: 6,
    eyebrow: "Attendee · Step 6 of 7",
    title: "Two more things you can offer",
    subtitle: "What else can you contribute to this room?",
  },
  phoneConfirm: {
    step: 7,
    eyebrow: "Attendee · Step 7 of 7",
    title: "Confirm/edit phone number",
    subtitle: "Required. Only revealed to people you match with.",
  },
};

function resolveStepMeta(step: FlowStep, pathType: "invited" | "public") {
  const meta = STEP_META[step];
  if (pathType === "invited") return meta;
  if (step === "publicGate") return meta;

  const stepNumber = meta.step + 1;
  return {
    ...meta,
    step: stepNumber,
    eyebrow: `Attendee · Step ${stepNumber} of ${PUBLIC_FLOW_STEPS}`,
  };
}

const DREAM_EXAMPLES = [
  "I'm looking for a mentor in product management",
  "Find a technical cofounder",
  "Get my first 10 customers",
];

const GIVE_EXAMPLES = [
  "Warm intros to Series A investors in climate tech",
  "Product design feedback from someone who has shipped to 100K+ users",
  "Access to a distribution network of 50K+ newsletter subscribers",
];

export function OnboardingFlow({
  pathType,
  eventId,
  eventName,
  logoUrl,
  token,
  attendeeName = "",
  attendeeEmail = "",
  qualityCalibration,
  onboardingHeadline,
}: OnboardingFlowProps) {
  const router = useRouter();
  const initialStep: FlowStep =
    pathType === "public" && !token ? "publicGate" : "phone";
  const [step, setStep] = useState<FlowStep>(initialStep);
  const [publicJoin, setPublicJoin] = useState<PublicJoinState>({
    fullName: attendeeName,
    email: attendeeEmail,
  });
  const [fullName, setFullName] = useState(attendeeName);
  const [capturedEmail, setCapturedEmail] = useState(attendeeEmail);
  const [currentToken, setCurrentToken] = useState<string | null>(
    token ?? null,
  );
  const [phoneCountry, setPhoneCountry] = useState<CountryCode>("US");
  const [phoneInput, setPhoneInput] = useState("");
  const [phoneValue, setPhoneValue] = useState<PhoneValue | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [dreams, setDreams] = useState<OnboardingEntry[]>([]);
  const [gives, setGives] = useState<OnboardingEntry[]>([]);
  const [suggestedDreams, setSuggestedDreams] = useState<AISuggestion[]>([]);
  const [suggestedGives, setSuggestedGives] = useState<AISuggestion[]>([]);
  const [dreamSuggestionsError, setDreamSuggestionsError] = useState<
    string | null
  >(null);
  const [giveSuggestionsError, setGiveSuggestionsError] = useState<
    string | null
  >(null);
  const [priorCheck, setPriorCheck] = useState<PriorProfileResponse | null>(
    null,
  );
  const [priorCheckDone, setPriorCheckDone] = useState(pathType === "public");
  const [showReturning, setShowReturning] = useState(true);
  const [isJoiningPublic, setIsJoiningPublic] = useState(false);
  const [publicJoinError, setPublicJoinError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showCompletion, setShowCompletion] = useState(false);
  const [completionSummary, setCompletionSummary] = useState({
    dreamCount: 0,
    giveCount: 0,
  });
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [polishReview, setPolishReview] = useState<PolishReviewState | null>(
    null,
  );
  const polishReviewId = useRef(0);

  const dashboardUrl = currentToken
    ? `/event/${eventId}/dashboard?token=${encodeURIComponent(currentToken)}`
    : "/";

  useEffect(() => {
    if (!currentToken || step === "publicGate") return;

    fetchDreamSuggestions(eventId, currentToken)
      .then((next) => {
        setSuggestedDreams(next);
        setDreamSuggestionsError(null);
      })
      .catch(() => setDreamSuggestionsError(SUGGESTIONS_ERROR));
  }, [currentToken, eventId, step]);

  useEffect(() => {
    if (!currentToken || dreams.length === 0) return;

    fetchGiveSuggestions(eventId, currentToken, dreams)
      .then((next) => {
        setSuggestedGives(next);
        setGiveSuggestionsError(null);
      })
      .catch(() => setGiveSuggestionsError(SUGGESTIONS_ERROR));
  }, [currentToken, dreams, eventId]);

  async function handlePublicJoinSubmit() {
    setPublicJoinError(null);
    const name = publicJoin.fullName.trim();
    const email = publicJoin.email.trim().toLowerCase();

    if (name.length < 2) {
      setPublicJoinError("Enter your full name to continue.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setPublicJoinError("Enter a valid email address.");
      return;
    }

    setIsJoiningPublic(true);
    try {
      const res = await fetch(`/api/event/${eventId}/public-join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email }),
      });
      const json = (await res.json()) as {
        success: boolean;
        message?: string;
        data?: { token: string };
      };

      if (!json.success || !json.data?.token) {
        setPublicJoinError(json.message ?? "Could not start onboarding.");
        return;
      }

      setFullName(name);
      setCapturedEmail(email);
      setCurrentToken(json.data.token);
      setStep("phone");
    } catch {
      setPublicJoinError("Could not start onboarding. Please try again.");
    } finally {
      setIsJoiningPublic(false);
    }
  }

  async function handlePhoneNext() {
    const result = validateRegionalPhoneNumber(phoneInput, phoneCountry);
    setPhoneError(result.error);
    if (!result.value) return;

    setPhoneValue(result.value);
    setPhoneInput(result.value.formattedInternational);
    setStep("dreamOne");

    if (pathType !== "invited" || !currentToken || priorCheckDone) return;

    fetch(
      `/api/onboarding/${eventId}/prior-profile?token=${encodeURIComponent(currentToken)}`,
    )
      .then((r) => r.json())
      .then((json) => {
        if (json.success && json.data) {
          setPriorCheck(json.data as PriorProfileResponse);
        } else {
          setPriorCheck({ hasPrior: false });
        }
      })
      .catch(() => setPriorCheck({ hasPrior: false }))
      .finally(() => setPriorCheckDone(true));
  }

  function updateEntry(
    kind: "dream" | "give",
    index: number,
    field: keyof TextDraft,
    value: string,
  ) {
    const setter = kind === "dream" ? setDreams : setGives;
    setter((prev) => {
      const next = prev.slice();
      while (next.length <= index) {
        next.push({ description: "", category: "", tags: [] });
      }
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  }

  function openPolishReview(
    kind: "dream" | "give",
    entryIndexes: number[],
    nextStep: FlowStep,
  ) {
    if (!currentToken) {
      setSubmitError("Your onboarding session is not ready yet.");
      return;
    }

    const source = kind === "dream" ? dreams : gives;
    const noun = kind === "dream" ? "Dream" : "Give";
    const reviewId = polishReviewId.current + 1;
    polishReviewId.current = reviewId;
    const entries = entryIndexes.map((index) => ({
      id: index,
      label: `${noun} ${index + 1}`,
      original: source[index]?.description.trim() ?? "",
      polished: "",
      changed: false,
      loading: true,
      error: null,
      usePolished: false,
      hasChosenText: false,
      category: "",
    }));

    setPolishReview({
      id: reviewId,
      kind,
      nextStep,
      entries,
    });

    entries.forEach((entry) => {
      requestPolishForEntry(reviewId, currentToken, kind, entry);
    });
  }

  function requestPolishForEntry(
    reviewId: number,
    tokenForReview: string,
    kind: "dream" | "give",
    entry: Pick<PolishReviewEntry, "id" | "original">,
  ) {
    fetchPolished(eventId, tokenForReview, kind, entry.original)
      .then((result) => {
        setPolishReview((current) => {
          if (!current || current.id !== reviewId) return current;
          return {
            ...current,
            entries: current.entries.map((currentEntry) =>
              currentEntry.id === entry.id
                ? (() => {
                    const polished = result.polished || currentEntry.original;
                    const changed =
                      result.changed && polished !== currentEntry.original;

                    return {
                      ...currentEntry,
                      polished,
                      changed,
                      loading: false,
                      error: result.error ?? null,
                      usePolished: changed ? currentEntry.usePolished : false,
                      hasChosenText: changed
                        ? currentEntry.hasChosenText
                        : true,
                    };
                  })()
                : currentEntry,
            ),
          };
        });
      })
      .catch(() => {
        setPolishReview((current) => {
          if (!current || current.id !== reviewId) return current;
          return {
            ...current,
            entries: current.entries.map((currentEntry) =>
              currentEntry.id === entry.id
                ? {
                    ...currentEntry,
                    polished: currentEntry.original,
                    changed: false,
                    loading: false,
                    error:
                      "We couldn't polish this one. You can keep your original or try again.",
                    usePolished: false,
                    hasChosenText: true,
                  }
                : currentEntry,
            ),
          };
        });
      });
  }

  function updatePolishReviewEntry(
    entryId: number,
    update: Partial<
      Pick<PolishReviewEntry, "usePolished" | "hasChosenText" | "category">
    >,
  ) {
    setPolishReview((current) => {
      if (!current) return current;
      return {
        ...current,
        entries: current.entries.map((entry) =>
          entry.id === entryId ? { ...entry, ...update } : entry,
        ),
      };
    });
  }

  function confirmPolishReview() {
    if (!polishReview) return;
    const isReady = polishReview.entries.every(
      (entry) =>
        !entry.loading && entry.hasChosenText && Boolean(entry.category),
    );
    if (!isReady) return;

    const review = polishReview;
    const setter = review.kind === "dream" ? setDreams : setGives;
    setter((previous) => {
      const next = previous.slice();
      review.entries.forEach((entry) => {
        next[entry.id] = {
          ...(next[entry.id] ?? { description: "", category: "", tags: [] }),
          description: entry.usePolished ? entry.polished : entry.original,
          category: entry.category,
        };
      });
      return next;
    });
    setPolishReview(null);
    setStep(review.nextStep);
  }

  function retryPolishReviewEntry(entryId: number) {
    if (!polishReview || !currentToken) return;
    const entry = polishReview.entries.find((item) => item.id === entryId);
    if (!entry) return;

    setPolishReview((current) => {
      if (!current || current.id !== polishReview.id) return current;
      return {
        ...current,
        entries: current.entries.map((currentEntry) =>
          currentEntry.id === entryId
            ? {
                ...currentEntry,
                polished: "",
                changed: false,
                loading: true,
                error: null,
                usePolished: false,
                hasChosenText: false,
              }
            : currentEntry,
        ),
      };
    });

    requestPolishForEntry(polishReview.id, currentToken, polishReview.kind, {
      id: entry.id,
      original: entry.original,
    });
  }

  async function submitOnboarding() {
    const result = validateRegionalPhoneNumber(phoneInput, phoneCountry);
    setPhoneError(result.error);
    if (!result.value) return;

    if (dreams.length !== 3 || gives.length !== 3 || !currentToken) {
      setSubmitError("Complete all three Dreams and all three Gives first.");
      return;
    }

    setPhoneValue(result.value);
    setIsSubmitting(true);
    setSubmitError(null);

    const formData = new FormData();
    formData.append("token", currentToken);
    formData.append(
      "profile",
      JSON.stringify({
        fullName: resolveFullName(fullName, capturedEmail),
        phone: result.value.e164,
      }),
    );
    formData.append("dreams", JSON.stringify(dreams));
    formData.append("gives", JSON.stringify(gives));

    try {
      const res = await fetch(`/api/onboarding/${eventId}/complete`, {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as { success: boolean; message?: string };

      if (!json.success) {
        setSubmitError(
          json.message ?? "Something went wrong. Please try submitting again.",
        );
        return;
      }

      showCompletionThenRedirect(dreams.length, gives.length);
    } catch {
      setSubmitError("Something went wrong. Please try submitting again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleReturningSubmit(payload: ReviewSubmitPayload) {
    setIsSubmitting(true);
    setSubmitError(null);

    const formData = new FormData();
    formData.append("token", currentToken ?? "");
    formData.append(
      "profile",
      JSON.stringify({
        fullName: payload.profile.fullName,
        occupation: payload.profile.occupation,
        personalLink: payload.profile.personalLink,
        oneLiner: payload.profile.oneLiner,
        phone: payload.profile.phone,
        existingPhotoUrl: payload.profile.existingPhotoUrl,
      }),
    );
    formData.append("dreams", JSON.stringify(payload.dreams));
    formData.append("gives", JSON.stringify(payload.gives));

    try {
      const res = await fetch(`/api/onboarding/${eventId}/complete`, {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as { success: boolean; message?: string };
      if (!json.success) {
        setSubmitError(
          json.message ?? "Something went wrong. Please try submitting again.",
        );
        return;
      }
      showCompletionThenRedirect(payload.dreams.length, payload.gives.length);
    } catch {
      setSubmitError("Something went wrong. Please try submitting again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function showCompletionThenRedirect(dreamCount: number, giveCount: number) {
    setCompletionSummary({ dreamCount, giveCount });
    setShowCompletion(true);
    window.setTimeout(() => {
      router.push(dashboardUrl);
    }, 2500);
  }

  if (step === "publicGate") {
    const publicMeta = resolveStepMeta(step, pathType);

    return (
      <OnboardingShell logoUrl={logoUrl} eventName={eventName}>
        <div className="mx-auto max-w-[1300px] px-5 py-10 sm:px-8 lg:min-h-[calc(100vh-2rem)]">
          <ProgressStrip
            currentStep={publicMeta.step}
            totalSteps={PUBLIC_FLOW_STEPS}
          />
          <PageHeader
            eyebrow={publicMeta.eyebrow}
            title={publicMeta.title}
            subtitle={publicMeta.subtitle}
          />
          <PublicJoinGate
            value={publicJoin}
            error={publicJoinError}
            isSubmitting={isJoiningPublic}
            onChange={setPublicJoin}
            onSubmit={handlePublicJoinSubmit}
          />
        </div>
      </OnboardingShell>
    );
  }

  if (
    pathType === "invited" &&
    priorCheckDone &&
    priorCheck?.hasPrior &&
    showReturning
  ) {
    return (
      <>
        <ReturningUserReview
          attendeeEmail={capturedEmail}
          eventName={eventName}
          priorEventName={priorCheck.priorEventName}
          initialProfile={priorCheck.profile}
          initialDreams={priorCheck.dreams}
          initialGives={priorCheck.gives}
          onSubmit={handleReturningSubmit}
          onStartOver={() => {
            setDreams([]);
            setGives([]);
            setShowReturning(false);
            setStep("dreamOne");
          }}
          isSubmitting={isSubmitting}
          submitError={submitError}
        />
        {showCompletion && (
          <CompletionPopover
            eventName={eventName}
            dreamCount={completionSummary.dreamCount}
            giveCount={completionSummary.giveCount}
          />
        )}
      </>
    );
  }

  if (step === "dreamOne" && pathType === "invited" && !priorCheckDone) {
    return <LoadingScreen />;
  }

  const meta = resolveStepMeta(step, pathType);
  const totalSteps =
    pathType === "public" ? PUBLIC_FLOW_STEPS : INVITED_FLOW_STEPS;

  return (
    <OnboardingShell logoUrl={logoUrl} eventName={eventName}>
      <div className="mx-auto max-w-[1300px] px-5 py-10 sm:px-8 lg:min-h-[calc(100vh-2rem)]">
        <ProgressStrip currentStep={meta.step} totalSteps={totalSteps} />
        <PageHeader
          eyebrow={meta.eyebrow}
          title={
            step === "phone" && onboardingHeadline
              ? onboardingHeadline
              : meta.title
          }
          subtitle={meta.subtitle}
          compact={step === "matchTeaser"}
        />

        {step === "phone" && (
          <PhoneStep
            country={phoneCountry}
            phone={phoneInput}
            error={phoneError}
            onCountryChange={(country) => {
              setPhoneCountry(country);
              setPhoneInput((current) => formatPhoneInput(current, country));
              setPhoneError(null);
            }}
            onPhoneChange={(value) => {
              setPhoneInput(formatPhoneInput(value, phoneCountry));
              setPhoneError(null);
            }}
            onNext={handlePhoneNext}
          />
        )}

        {step === "dreamOne" && (
          <SingleEntryStep
            kind="dream"
            value={dreams[0] ?? { description: "", category: "", tags: [] }}
            suggestions={suggestedDreams}
            suggestionsError={dreamSuggestionsError}
            calibration={qualityCalibration}
            onBack={() => setStep("phone")}
            onChange={(draft) => {
              updateEntry("dream", 0, "description", draft.description);
              updateEntry("dream", 0, "category", draft.category);
            }}
            onSubmit={() => openPolishReview("dream", [0], "giveOne")}
          />
        )}

        {step === "giveOne" && (
          <SingleEntryStep
            kind="give"
            value={gives[0] ?? { description: "", category: "", tags: [] }}
            suggestions={suggestedGives}
            suggestionsError={giveSuggestionsError}
            calibration={qualityCalibration}
            onBack={() => setStep("dreamOne")}
            onChange={(draft) => {
              updateEntry("give", 0, "description", draft.description);
              updateEntry("give", 0, "category", draft.category);
            }}
            onSubmit={() => openPolishReview("give", [0], "matchTeaser")}
          />
        )}

        {step === "matchTeaser" && (
          <MatchTeaserStep
            eventId={eventId}
            token={currentToken ?? ""}
            giveText={gives[0]?.description ?? ""}
            onDone={() => setStep("dreamsMore")}
          />
        )}

        {step === "dreamsMore" && (
          <BatchEntryStep
            kind="dream"
            entries={dreams}
            startIndex={1}
            suggestions={suggestedDreams}
            suggestionsError={dreamSuggestionsError}
            calibration={qualityCalibration}
            onBack={() => setStep("matchTeaser")}
            onChange={updateEntry}
            onNext={() => openPolishReview("dream", [1, 2], "givesMore")}
          />
        )}

        {step === "givesMore" && (
          <BatchEntryStep
            kind="give"
            entries={gives}
            startIndex={1}
            suggestions={suggestedGives}
            suggestionsError={giveSuggestionsError}
            calibration={qualityCalibration}
            onBack={() => setStep("dreamsMore")}
            onChange={updateEntry}
            onNext={() => openPolishReview("give", [1, 2], "phoneConfirm")}
          />
        )}

        {step === "phoneConfirm" && (
          <PhoneStep
            country={phoneCountry}
            phone={phoneInput}
            error={phoneError ?? submitError}
            confirmLabel={
              isSubmitting ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Completing
                </>
              ) : (
                <>
                  <Check size={18} />
                  Complete profile
                </>
              )
            }
            isSubmitting={isSubmitting}
            summary={phoneValue?.formattedInternational}
            sidePanel="complete"
            onCountryChange={(country) => {
              setPhoneCountry(country);
              setPhoneInput((current) => formatPhoneInput(current, country));
              setPhoneError(null);
              setSubmitError(null);
            }}
            onPhoneChange={(value) => {
              setPhoneInput(formatPhoneInput(value, phoneCountry));
              setPhoneError(null);
              setSubmitError(null);
            }}
            onBack={() => setStep("givesMore")}
            onNext={submitOnboarding}
          />
        )}
      </div>

      <PolishReviewModal
        state={polishReview}
        onClose={() => setPolishReview(null)}
        onSelectText={(entryId, usePolished) =>
          updatePolishReviewEntry(entryId, {
            usePolished,
            hasChosenText: true,
          })
        }
        onSelectCategory={(entryId, category) =>
          updatePolishReviewEntry(entryId, { category })
        }
        onRetry={retryPolishReviewEntry}
        onConfirm={confirmPolishReview}
      />
      {showCompletion && (
        <CompletionPopover
          eventName={eventName}
          dreamCount={completionSummary.dreamCount}
          giveCount={completionSummary.giveCount}
        />
      )}
    </OnboardingShell>
  );
}

async function fetchDreamSuggestions(
  eventId: string,
  token: string,
): Promise<AISuggestion[]> {
  const res = await fetch(`/api/onboarding/${eventId}/suggest-dreams`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  const json = (await res.json()) as {
    success: boolean;
    data?: AISuggestion[];
  };
  if (!json.success) throw new Error("Dream suggestions failed");
  return json.data ?? [];
}

async function fetchGiveSuggestions(
  eventId: string,
  token: string,
  dreams: OnboardingEntry[],
): Promise<AISuggestion[]> {
  const res = await fetch(`/api/onboarding/${eventId}/suggest-gives`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      token,
      dreams: dreams.map((dream) => ({
        description: dream.description,
        category: dream.category,
      })),
    }),
  });
  const json = (await res.json()) as {
    success: boolean;
    data?: AISuggestion[];
  };
  if (!json.success) throw new Error("Give suggestions failed");
  return json.data ?? [];
}

function resolveFullName(fullName: string, email: string): string {
  const trimmed = fullName.trim();
  if (trimmed) return trimmed;
  return (
    email
      .split("@")[0]
      ?.replace(/[._-]+/g, " ")
      .trim() || "Attendee"
  );
}

function OnboardingShell({
  children,
  logoUrl,
  eventName,
}: {
  children: React.ReactNode;
  logoUrl?: string | null;
  eventName: string;
}) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1300px] items-center justify-between gap-4 px-5 py-2.5 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            {logoUrl ? (
              <div className="h-14 w-14 shrink-0 rounded-xl border border-primary/15 bg-surface shadow-sm">
                <div
                  aria-hidden="true"
                  className="h-full w-full rounded-xl bg-contain bg-center bg-no-repeat"
                  style={{ backgroundImage: `url(${logoUrl})` }}
                />
              </div>
            ) : (
              <div className="flex h-14 w-[132px] shrink-0 items-center justify-center rounded-xl border border-primary/15 bg-surface px-2 shadow-sm">
                {/* biome-ignore lint/performance/noImgElement: local brand assets must swap with the active theme. */}
                <img
                  src="/brand/wordmark/logo-dark.svg"
                  alt="Dream"
                  className="h-9 w-full object-contain dark:hidden"
                />
                {/* biome-ignore lint/performance/noImgElement: local brand assets must swap with the active theme. */}
                <img
                  src="/brand/wordmark/logo-light.svg"
                  alt="Dream"
                  className="hidden h-9 w-full object-contain dark:block"
                />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                <p className="text-xs font-bold uppercase tracking-widest text-primary">
                  Event
                </p>
              </div>
              <h1 className="mt-0.5 truncate text-base font-bold leading-tight text-foreground sm:text-lg">
                {eventName}
              </h1>
              <p className="text-xs font-medium text-muted-foreground sm:text-sm">
                Attendee onboarding
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden items-center gap-2 text-sm font-semibold text-muted-foreground sm:flex">
              <span className="h-2 w-2 rounded-full bg-primary" />
              <span>Private profile setup</span>
            </div>
            <ThemeToggle />
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}

function ProgressStrip({
  currentStep,
  totalSteps,
}: {
  currentStep: number;
  totalSteps: number;
}) {
  return (
    <div className="mb-8">
      <div
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${totalSteps}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: totalSteps }, (_, index) => (
          <div
            key={`progress-step-${index + 1}`}
            className={[
              "h-1.5 rounded-full transition-colors",
              index < currentStep ? "bg-primary" : "bg-surface-3",
            ].join(" ")}
          />
        ))}
      </div>
    </div>
  );
}

function PageHeader({
  eyebrow,
  title,
  subtitle,
  compact = false,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  compact?: boolean;
}) {
  return (
    <div
      className={["mb-9", compact ? "mx-auto max-w-2xl" : "max-w-[880px]"].join(
        " ",
      )}
    >
      <p className="mb-3 text-xs font-bold uppercase tracking-widest text-primary">
        {eyebrow}
      </p>
      <h1
        className={[
          "font-bold leading-[1.05] text-foreground",
          compact
            ? "text-[clamp(38px,3.2vw,52px)]"
            : "text-[clamp(40px,4.4vw,68px)]",
        ].join(" ")}
      >
        {title}
      </h1>
      <p className="mt-5 text-lg leading-relaxed text-muted-foreground sm:text-xl">
        {subtitle}
      </p>
    </div>
  );
}

function PublicJoinGate({
  value,
  error,
  isSubmitting,
  onChange,
  onSubmit,
}: {
  value: PublicJoinState;
  error: string | null;
  isSubmitting: boolean;
  onChange: (value: PublicJoinState) => void;
  onSubmit: () => void;
}) {
  return (
    <section className="max-w-xl rounded-lg border border-border bg-surface p-6 shadow-[0_12px_32px_rgba(15,23,42,0.08)] sm:p-7">
      <div className="mb-6 flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <UserRound size={20} />
        </div>
        <div>
          <h2 className="text-xl font-bold leading-tight text-foreground">
            Your details
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            We&apos;ll use this to set up your attendee invitation.
          </p>
        </div>
      </div>
      <div className="space-y-4">
        <FieldLabel label="Full name">
          <input
            value={value.fullName}
            onChange={(event) =>
              onChange({ ...value, fullName: event.target.value })
            }
            placeholder="Jane Smith"
            className="w-full rounded-sm border border-border bg-surface-2 px-4 py-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </FieldLabel>
        <FieldLabel label="Email">
          <input
            value={value.email}
            type="email"
            onChange={(event) =>
              onChange({ ...value, email: event.target.value })
            }
            placeholder="jane@example.com"
            className="w-full rounded-sm border border-border bg-surface-2 px-4 py-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </FieldLabel>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button
          className="w-full gap-2"
          disabled={isSubmitting}
          onClick={onSubmit}
          size="lg"
        >
          {isSubmitting && <Loader2 size={18} className="animate-spin" />}
          Continue
        </Button>
      </div>
    </section>
  );
}

function PhoneStep({
  country,
  phone,
  error,
  confirmLabel = (
    <>
      Continue
      <Check size={18} />
    </>
  ),
  isSubmitting = false,
  summary,
  sidePanel = "next",
  onCountryChange,
  onPhoneChange,
  onBack,
  onNext,
}: {
  country: CountryCode;
  phone: string;
  error: string | null;
  confirmLabel?: React.ReactNode;
  isSubmitting?: boolean;
  summary?: string;
  sidePanel?: "next" | "complete";
  onCountryChange: (country: CountryCode) => void;
  onPhoneChange: (value: string) => void;
  onBack?: () => void;
  onNext: () => void;
}) {
  return (
    <div className="grid gap-7 lg:grid-cols-[250px_minmax(0,590px)_250px] lg:items-start lg:justify-center">
      <PhonePrivacyPanel
        mode={sidePanel === "complete" ? "complete" : "next"}
      />
      <section className="rounded-lg border border-border bg-surface p-6 shadow-[0_12px_32px_rgba(15,23,42,0.08)] sm:p-7">
        {summary && (
          <div className="mb-5 rounded-lg border border-primary/25 bg-primary/[0.04] p-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              Current number
            </p>
            <p className="mt-1 text-lg font-semibold text-foreground">
              {summary}
            </p>
          </div>
        )}
        <div className="mb-6 flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Phone size={20} />
          </div>
          <div>
            <h2 className="text-xl font-bold leading-tight text-foreground">
              Add your phone number
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              This is saved now and pre-filled again before your profile is
              complete.
            </p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-[205px_minmax(0,1fr)]">
          <FieldLabel label="Region">
            <CountrySelect value={country} onChange={onCountryChange} />
          </FieldLabel>
          <FieldLabel label="Phone number">
            <div className="relative">
              <Phone
                size={18}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                value={phone}
                onChange={(event) => onPhoneChange(event.target.value)}
                type="tel"
                placeholder="(415) 555-0100"
                className="w-full rounded-sm border border-border bg-surface-2 py-4 pl-10 pr-4 text-base outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </FieldLabel>
        </div>
        {error ? (
          <p className="mt-4 rounded-lg border border-destructive/20 bg-destructive/[0.04] px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        ) : (
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Choose the region first so the number can be validated correctly.
          </p>
        )}
        <StepActions
          backLabel={onBack ? "Back" : undefined}
          onBack={onBack}
          nextLabel={confirmLabel}
          onNext={onNext}
          nextDisabled={isSubmitting}
        />
      </section>
      {sidePanel === "complete" ? (
        <PhoneCompletePanel country={country} />
      ) : (
        <PhoneNextPanel country={country} />
      )}
    </div>
  );
}

function PhonePrivacyPanel({ mode = "next" }: { mode?: "next" | "complete" }) {
  const isCompleteMode = mode === "complete";

  return (
    <aside className="space-y-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-primary">
          Why we ask
        </p>
        <h2 className="mt-2 text-lg font-bold leading-tight text-foreground">
          Phone stays private
        </h2>
      </div>
      <div className="rounded-lg border border-border bg-surface p-5 shadow-sm">
        <div className="flex gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <ShieldCheck size={18} />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">
              Only revealed after a match
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Required. Only revealed to people you match with.
            </p>
          </div>
        </div>
      </div>
      <div className="rounded-lg border border-primary/20 bg-primary/[0.04] p-5">
        <p className="text-xs font-bold uppercase tracking-widest text-primary">
          {isCompleteMode ? "You're almost done" : "Before you finish"}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {isCompleteMode
            ? "Confirm this number to complete your profile."
            : "You'll confirm this number once more near the end."}
        </p>
      </div>
    </aside>
  );
}

function PhoneNextPanel({ country }: { country: CountryCode }) {
  const nextSteps = ["Collect 1 Dream", "Collect 1 Give", "Match preview"];

  return (
    <aside className="space-y-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-primary">
          Up next
        </p>
        <h2 className="mt-2 text-lg font-bold leading-tight text-foreground">
          Build your profile
        </h2>
      </div>
      <div className="rounded-lg border border-border bg-surface p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <ListChecks size={18} />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">
              Selected code
            </p>
            <p className="text-sm text-muted-foreground">
              +{getCountryCallingCode(country)}
            </p>
          </div>
        </div>
        <div className="space-y-3">
          {nextSteps.map((item, index) => (
            <div key={item} className="flex items-center gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-bold text-foreground">
                {index + 1}
              </span>
              <span className="text-sm font-medium text-muted-foreground">
                {item}
              </span>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}

function PhoneCompletePanel({ country }: { country: CountryCode }) {
  return (
    <aside className="space-y-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-primary">
          Final step
        </p>
        <h2 className="mt-2 text-lg font-bold leading-tight text-foreground">
          Ready to complete
        </h2>
      </div>
      <div className="rounded-lg border border-border bg-surface p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Check size={18} />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">
              Profile details ready
            </p>
            <p className="text-sm text-muted-foreground">
              +{getCountryCallingCode(country)}
            </p>
          </div>
        </div>
        <div className="space-y-3">
          {["Dreams added", "Gives added", "Phone confirmation"].map((item) => (
            <div key={item} className="flex items-center gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Check size={14} />
              </span>
              <span className="text-sm font-medium text-muted-foreground">
                {item}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="rounded-lg border border-primary/20 bg-primary/[0.04] p-5">
        <div className="flex gap-3">
          <Sparkles size={18} className="mt-0.5 shrink-0 text-primary" />
          <p className="text-sm leading-relaxed text-muted-foreground">
            Complete your profile to enter the event dashboard.
          </p>
        </div>
      </div>
    </aside>
  );
}

function CountrySelect({
  value,
  onChange,
}: {
  value: CountryCode;
  onChange: (country: CountryCode) => void;
}) {
  const [hasMounted, setHasMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      window.setTimeout(() => searchRef.current?.focus(), 0);
    } else {
      setQuery("");
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const countries = useMemo(() => {
    const displayNames =
      hasMounted && typeof Intl !== "undefined" && "DisplayNames" in Intl
        ? new Intl.DisplayNames(["en"], { type: "region" })
        : null;

    return getCountries()
      .map((country) => ({
        country,
        label: displayNames?.of(country) ?? country,
        code: getCountryCallingCode(country),
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [hasMounted]);

  const selectedCountry = countries.find(
    (country) => country.country === value,
  );
  const selectedLabel = selectedCountry
    ? `${selectedCountry.label} (+${selectedCountry.code})`
    : value;
  const normalizedQuery = query.trim().toLowerCase();
  const filteredCountries = normalizedQuery
    ? countries.filter(({ country, label, code }) => {
        const haystack = `${country} ${label} +${code}`.toLowerCase();
        return haystack.includes(normalizedQuery);
      })
    : countries;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between gap-3 rounded-sm border border-border bg-surface px-3 py-4 text-left text-base outline-none transition hover:border-primary/40 focus:border-primary focus:ring-2 focus:ring-primary/20"
        onClick={() => setIsOpen((current) => !current)}
      >
        <span className="min-w-0 truncate">{selectedLabel}</span>
        <ChevronDown
          size={18}
          className={[
            "shrink-0 text-muted-foreground transition-transform",
            isOpen ? "rotate-180" : "",
          ].join(" ")}
        />
      </button>
      {isOpen && (
        <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-lg border border-border bg-surface shadow-[0_18px_42px_rgba(15,23,42,0.18)]">
          <div className="border-b border-border p-2">
            <div className="relative">
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                ref={searchRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search country or code"
                className="w-full rounded-md border border-border bg-surface-2 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>
          <div className="max-h-72 overflow-y-auto py-2">
            {filteredCountries.map(({ country, label, code }) => {
              const isSelected = country === value;
              return (
                <button
                  key={country}
                  type="button"
                  className={[
                    "flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm transition",
                    isSelected
                      ? "bg-primary text-primary-foreground"
                      : "text-foreground hover:bg-primary/[0.06]",
                  ].join(" ")}
                  onClick={() => {
                    onChange(country);
                    setIsOpen(false);
                  }}
                >
                  <span className="min-w-0 truncate">{label}</span>
                  <span
                    className={[
                      "shrink-0 text-xs",
                      isSelected
                        ? "text-primary-foreground/80"
                        : "text-muted-foreground",
                    ].join(" ")}
                  >
                    +{code}
                  </span>
                </button>
              );
            })}
            {filteredCountries.length === 0 && (
              <p className="px-3 py-4 text-sm text-muted-foreground">
                No countries found.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function SingleEntryStep({
  kind,
  value,
  suggestions,
  suggestionsError,
  calibration,
  onBack,
  onChange,
  onSubmit,
}: {
  kind: "dream" | "give";
  value: TextDraft;
  suggestions: AISuggestion[];
  suggestionsError: string | null;
  calibration?: DbQualityCalibration | null;
  onBack: () => void;
  onChange: (value: TextDraft) => void;
  onSubmit: () => void;
}) {
  const [error, setError] = useState<string | null>(null);

  function submit() {
    if (!value.description.trim()) {
      setError(
        `Add a ${kind === "dream" ? "Dream" : "Give"} before continuing.`,
      );
      return;
    }
    onSubmit();
  }

  return (
    <WritingLayout
      kind={kind}
      suggestions={suggestions}
      suggestionsError={suggestionsError}
      calibration={calibration}
      onUseSuggestion={(suggestion) => {
        onChange({
          description: suggestion.description,
          category: suggestion.category,
        });
        setError(null);
      }}
    >
      <WritingCard
        kind={kind}
        index={1}
        value={value}
        error={error}
        onChange={(next) => {
          onChange(next);
          setError(null);
        }}
      />
      <StepActions
        backLabel="Back"
        onBack={onBack}
        nextLabel={
          <>
            Continue
            <Check size={18} />
          </>
        }
        onNext={submit}
      />
    </WritingLayout>
  );
}

function BatchEntryStep({
  kind,
  entries,
  startIndex,
  suggestions,
  suggestionsError,
  calibration,
  onBack,
  onChange,
  onNext,
}: {
  kind: "dream" | "give";
  entries: OnboardingEntry[];
  startIndex: number;
  suggestions: AISuggestion[];
  suggestionsError: string | null;
  calibration?: DbQualityCalibration | null;
  onBack: () => void;
  onChange: (
    kind: "dream" | "give",
    index: number,
    field: keyof TextDraft,
    value: string,
  ) => void;
  onNext: () => void;
}) {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (entries.length >= 3) return;
    const missing = Array.from({ length: 3 - entries.length }, () => ({
      description: "",
      category: "",
      tags: [],
    }));
    const setter = kind === "dream" ? "dream" : "give";
    missing.forEach((_, offset) => {
      onChange(setter, entries.length + offset, "description", "");
    });
  }, [entries.length, kind, onChange]);

  const visibleEntries = [
    ...entries,
    ...Array.from({ length: Math.max(0, 3 - entries.length) }, () => ({
      description: "",
      category: "",
      tags: [],
    })),
  ].slice(startIndex, 3);

  function submit() {
    const requiredEntries = visibleEntries.every((entry) =>
      entry.description.trim(),
    );
    if (!requiredEntries || entries.length < 3) {
      setError(
        `Add both remaining ${kind === "dream" ? "Dreams" : "Gives"} before continuing.`,
      );
      return;
    }
    onNext();
  }

  return (
    <WritingLayout
      kind={kind}
      suggestions={suggestions}
      suggestionsError={suggestionsError}
      calibration={calibration}
      onUseSuggestion={(suggestion) => {
        const nextIndex = entries.findIndex((entry, index) => {
          return index >= startIndex && !entry.description.trim();
        });
        const targetIndex = nextIndex === -1 ? startIndex : nextIndex;
        onChange(kind, targetIndex, "description", suggestion.description);
        onChange(kind, targetIndex, "category", suggestion.category);
        setError(null);
      }}
    >
      <div className="space-y-4">
        {[startIndex, startIndex + 1].map((entryIndex) => {
          const entry = entries[entryIndex] ?? {
            description: "",
            category: "",
            tags: [],
          };
          return (
            <WritingCard
              key={entryIndex}
              kind={kind}
              index={entryIndex + 1}
              value={entry}
              onChange={(next) => {
                ensureEntry(kind, entries, entryIndex, onChange);
                onChange(kind, entryIndex, "description", next.description);
                setError(null);
              }}
            />
          );
        })}
      </div>
      {error && <p className="mt-4 text-sm text-destructive">{error}</p>}
      <StepActions
        backLabel="Back"
        onBack={onBack}
        nextLabel={
          <>
            Continue
            <Check size={18} />
          </>
        }
        onNext={submit}
      />
    </WritingLayout>
  );
}

function ensureEntry(
  kind: "dream" | "give",
  entries: OnboardingEntry[],
  entryIndex: number,
  onChange: (
    kind: "dream" | "give",
    index: number,
    field: keyof TextDraft,
    value: string,
  ) => void,
) {
  if (entries[entryIndex]) return;
  onChange(kind, entryIndex, "description", "");
  onChange(kind, entryIndex, "category", "");
}

function WritingLayout({
  kind,
  children,
  suggestions,
  suggestionsError,
  calibration,
  onUseSuggestion,
}: {
  kind: "dream" | "give";
  children: React.ReactNode;
  suggestions: AISuggestion[];
  suggestionsError: string | null;
  calibration?: DbQualityCalibration | null;
  onUseSuggestion: (suggestion: AISuggestion) => void;
}) {
  return (
    <div className="grid gap-7 lg:grid-cols-[250px_minmax(0,590px)_250px] lg:items-start lg:justify-center">
      <CalibrationGuidePanel kind={kind} calibration={calibration} />
      <section>{children}</section>
      <SuggestionColumn
        kind={kind}
        suggestions={suggestions}
        suggestionsError={suggestionsError}
        onUseSuggestion={onUseSuggestion}
      />
    </div>
  );
}

function CalibrationGuidePanel({
  kind,
  calibration,
}: {
  kind: "dream" | "give";
  calibration?: DbQualityCalibration | null;
}) {
  const isDream = kind === "dream";
  const lowExample =
    (isDream ? calibration?.dreamLow : calibration?.giveLow) ||
    (isDream ? "I want to raise money." : "I know a lot of people.");
  const highExample =
    (isDream ? calibration?.dreamHigh : calibration?.giveHigh) ||
    (isDream
      ? "I'm raising a $1.5M pre-seed for a climate logistics startup — looking for intros to climate-focused angels or seed funds in the Bay Area."
      : "I can make warm intros to 15+ seed-stage VCs and climate-tech angels I've co-invested with over the past five years.");
  const descriptor =
    (isDream ? calibration?.dreamDescriptor : calibration?.giveDescriptor) ||
    (isDream
      ? "Stage, amount, sector, and the exact type of connection you need — that's what turns a vague ask into a match."
      : "Specificity — how many, what type, your relationship to them. That's what turns a vague offer into a real match.");

  return (
    <aside className="space-y-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-primary">
          {isDream ? "How to write it" : "How to phrase it"}
        </p>
        <h2 className="mt-2 text-lg font-bold leading-tight text-foreground">
          {isDream ? "Specific beats broad" : "What makes a great give"}
        </h2>
      </div>
      <QualityExampleCard tone="low" text={lowExample} />
      <div className="flex justify-center text-primary">
        <ArrowDown size={18} />
      </div>
      <QualityExampleCard tone="high" text={highExample} />
      <div>
        <p className="text-sm font-bold text-foreground">Why it works</p>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {descriptor}
        </p>
      </div>
    </aside>
  );
}

function QualityExampleCard({
  tone,
  text,
}: {
  tone: "low" | "high";
  text: string;
}) {
  const isHigh = tone === "high";

  return (
    <div
      className={[
        "rounded-lg border bg-surface p-4 shadow-sm",
        isHigh ? "border-primary/25 bg-primary/[0.025]" : "border-border",
      ].join(" ")}
    >
      <div className="mb-3 flex items-center gap-2">
        <span
          className={[
            "flex h-6 w-6 items-center justify-center rounded-full",
            isHigh
              ? "bg-primary text-primary-foreground"
              : "bg-surface-2 text-muted-foreground",
          ].join(" ")}
        >
          {isHigh ? <Check size={14} /> : <X size={13} />}
        </span>
        <p
          className={[
            "text-xs font-bold uppercase tracking-widest",
            isHigh ? "text-primary" : "text-muted-foreground",
          ].join(" ")}
        >
          {isHigh ? "Just right" : "Too vague"}
        </p>
      </div>
      <p
        className={[
          "text-sm leading-relaxed",
          isHigh ? "text-foreground" : "text-muted-foreground italic",
        ].join(" ")}
      >
        &ldquo;{text}&rdquo;
      </p>
    </div>
  );
}

function SuggestionColumn({
  kind,
  suggestions,
  suggestionsError,
  onUseSuggestion,
}: {
  kind: "dream" | "give";
  suggestions: AISuggestion[];
  suggestionsError: string | null;
  onUseSuggestion: (suggestion: AISuggestion) => void;
}) {
  const fallbackSuggestions = (
    kind === "dream" ? DREAM_EXAMPLES : GIVE_EXAMPLES
  ).map((description) => ({
    description,
    category: kind === "dream" ? "mentorship" : "other",
  }));
  const visibleSuggestions =
    suggestions.length > 0 ? suggestions.slice(0, 4) : fallbackSuggestions;

  return (
    <aside className="space-y-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-primary">
          {kind === "dream" ? "What works well" : "Live from the network"}
        </p>
        <h2 className="mt-2 text-lg font-bold leading-tight text-foreground">
          {kind === "dream" ? "Suggested Dreams" : "Dreams you could fulfill"}
        </h2>
      </div>
      {suggestionsError ? (
        <div className="rounded-lg border border-border bg-surface p-4 text-sm leading-relaxed text-muted-foreground shadow-sm">
          {suggestionsError}
        </div>
      ) : (
        <div className="space-y-3">
          {visibleSuggestions.map((suggestion, index) => (
            <button
              key={`${suggestion.category}-${suggestion.description}`}
              type="button"
              onClick={() => onUseSuggestion(suggestion)}
              className={[
                "w-full rounded-lg border p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-md",
                index % 3 === 1
                  ? "border-accent-bd bg-accent-bg"
                  : index % 3 === 2
                    ? "border-primary-tint-bd bg-primary-tint"
                    : "border-primary/25 bg-primary/[0.035]",
              ].join(" ")}
            >
              <span
                className={[
                  "mb-3 inline-flex rounded-full px-3 py-1 text-xs font-bold text-white",
                  index % 3 === 1
                    ? "bg-accent text-primary-foreground"
                    : index % 3 === 2
                      ? "bg-primary text-primary-foreground"
                      : "bg-primary text-primary-foreground",
                ].join(" ")}
              >
                {getCategoryLabel(suggestion.category)}
              </span>
              <p className="text-sm leading-relaxed text-foreground">
                {suggestion.description}
              </p>
            </button>
          ))}
        </div>
      )}
    </aside>
  );
}

function getCategoryLabel(value: string): string {
  return (
    DREAM_GIVE_CATEGORIES.find((category) => category.value === value)?.label ||
    value.replace(/[-_]+/g, " ") ||
    "Other"
  );
}

function WritingCard({
  kind,
  index,
  value,
  error,
  onChange,
}: {
  kind: "dream" | "give";
  index: number;
  value: TextDraft;
  error?: string | null;
  onChange: (value: TextDraft) => void;
}) {
  const noun = kind === "dream" ? "Dream" : "Give";

  return (
    <div className="space-y-4">
      {index > 1 && (
        <p className="text-sm font-semibold text-muted-foreground">
          {noun} {index}
        </p>
      )}
      <div className="space-y-4">
        <VoiceTextarea
          kind={kind}
          value={value.description}
          onChange={(description) => onChange({ ...value, description })}
        />
        <p className="text-sm leading-relaxed text-muted-foreground">
          {kind === "dream"
            ? "You'll add 2 more dreams after seeing your first matches — this one gets you started."
            : "Voice works well here — say what you can contribute out loud. You can always edit it."}
        </p>
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
    </div>
  );
}

function VoiceTextarea({
  kind,
  value,
  onChange,
}: {
  kind: "dream" | "give";
  value: string;
  onChange: (value: string) => void;
}) {
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceBaseRef = useRef("");
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const placeholder =
    kind === "dream"
      ? "e.g. Find a co-founder with infrastructure experience and a shared love of remote-first culture…"
      : "e.g. I can introduce founders to operators I trust, share hard-won GTM lessons, or give honest product feedback…";

  function toggleVoice() {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const speechWindow = window as Window & {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const Recognition =
      speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;

    if (!Recognition) {
      setVoiceError("Voice input is not supported in this browser.");
      return;
    }

    const recognition = new Recognition();
    voiceBaseRef.current = value.trim();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";
    recognition.onresult = (event) => {
      let transcript = "";
      for (
        let index = event.resultIndex;
        index < event.results.length;
        index += 1
      ) {
        transcript += event.results[index][0].transcript;
      }
      const next = [voiceBaseRef.current, transcript.trim()]
        .filter(Boolean)
        .join(" ");
      onChange(next);
    };
    recognition.onerror = () => {
      setVoiceError("Voice input stopped. You can keep typing.");
      setIsListening(false);
    };
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    setVoiceError(null);
    setIsListening(true);
    recognition.start();
  }

  return (
    <div>
      <div
        className={[
          "relative rounded-lg bg-surface shadow-[0_12px_32px_rgba(15,23,42,0.08)] ring-1 transition",
          isListening ? "ring-primary bg-primary/[0.025]" : "ring-black/10",
        ].join(" ")}
      >
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          rows={7}
          className="min-h-[270px] w-full resize-none rounded-md bg-transparent px-7 py-7 pb-20 text-xl leading-relaxed outline-none placeholder:text-muted-foreground/55"
        />
        <button
          type="button"
          onClick={toggleVoice}
          className={[
            "absolute bottom-5 right-5 flex h-12 w-12 items-center justify-center rounded-full shadow-[0_10px_24px_rgba(15,23,42,0.18)] transition hover:-translate-y-0.5",
            isListening
              ? "bg-danger-fg text-white"
              : "bg-primary text-primary-foreground",
          ].join(" ")}
          aria-label={isListening ? "Stop voice input" : "Start voice input"}
        >
          {isListening ? <MicOff size={19} /> : <Mic size={19} />}
        </button>
      </div>
      {isListening && (
        <div className="mt-3 flex items-center gap-2 text-sm text-primary">
          <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
          Listening...
        </div>
      )}
      {voiceError && (
        <p className="mt-2 text-sm text-muted-foreground">{voiceError}</p>
      )}
    </div>
  );
}

function MatchTeaserStep({
  eventId,
  token,
  giveText,
  onDone,
}: {
  eventId: string;
  token: string;
  giveText: string;
  onDone: () => void;
}) {
  const [counter, setCounter] = useState(0);
  const [teaser, setTeaser] = useState(giveText);
  const [secondsLeft, setSecondsLeft] = useState(7);

  useEffect(() => {
    let frame = 0;
    const target = 3;
    const interval = window.setInterval(() => {
      frame += 1;
      setCounter(Math.min(target, Math.ceil((target * frame) / 12)));
      if (frame >= 12) window.clearInterval(interval);
    }, 90);
    const countdown = window.setInterval(() => {
      setSecondsLeft((current) => Math.max(1, current - 1));
    }, 1000);
    const timeout = window.setTimeout(onDone, 7000);

    fetchPolished(eventId, token, "give", giveText)
      .then((result) => {
        setTeaser(result.polished || giveText);
      })
      .catch(() => setTeaser(giveText));

    return () => {
      window.clearInterval(interval);
      window.clearInterval(countdown);
      window.clearTimeout(timeout);
    };
  }, [eventId, giveText, onDone, token]);

  const statusText =
    secondsLeft > 4
      ? "Finding early match previews"
      : secondsLeft > 2
        ? "Preparing your next profile prompts"
        : "Taking you to add two more Dreams";
  const previewCards = [
    {
      initials: "MR",
      name: "Marcus Rivera",
      topic: "Seed-stage fundraising",
      bio: "Leads a climate-focused fund and is actively writing seed checks.",
    },
    {
      initials: "PP",
      name: "Priya Patel",
      topic: "Technical co-founder search",
      bio: "Full-stack engineer who has co-founded and scaled early products.",
    },
    {
      initials: "JS",
      name: "James Sullivan",
      topic: "Product advisory feedback",
      bio: "Built and exited a B2B SaaS platform and now advises early-stage teams.",
    },
  ];

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex items-center justify-between gap-4">
        <p className="text-sm font-semibold text-muted-foreground">
          Dream found <span className="text-foreground">{counter}</span> people
          worth meeting.
        </p>
        <p className="text-xs font-semibold text-primary">
          Preview only. Unlocks after more detail.
        </p>
      </div>
      <div className="space-y-4">
        {previewCards.map((card, index) => (
          <article
            key={card.name}
            className="rounded-lg border border-border bg-surface p-5 shadow-[0_10px_28px_rgba(15,23,42,0.08)]"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1">
                <div className="mb-3 flex flex-wrap items-center gap-2 text-base">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                    Y
                  </span>
                  <span className="font-semibold text-foreground">You</span>
                  <span className="text-muted-foreground">matched with</span>
                  <span
                    className={[
                      "flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white",
                      index === 1
                        ? "bg-indigo-500"
                        : index === 2
                          ? "bg-emerald-600"
                          : "bg-sky-600",
                    ].join(" ")}
                  >
                    {card.initials}
                  </span>
                  <span className="font-bold text-foreground">{card.name}</span>
                </div>
                <p className="text-base text-muted-foreground">
                  for{" "}
                  <span className="font-bold text-foreground">
                    {card.topic}
                  </span>
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {card.bio}
                </p>
                <div className="mt-4 rounded-lg border border-border bg-surface-2 p-3">
                  <p className="select-none text-sm leading-relaxed text-foreground blur-[4px]">
                    {teaser}
                  </p>
                </div>
              </div>
              <p className="shrink-0 text-sm italic text-muted-foreground sm:pt-28">
                Unlocks after you add more
              </p>
            </div>
            <div className="mt-4 flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-lg bg-surface-2 px-3 py-2 text-sm font-semibold text-muted-foreground">
                <MessageSquare size={15} />
                Message
              </span>
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2 text-muted-foreground">
                <X size={16} />
              </span>
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2 text-muted-foreground">
                <Star size={16} />
              </span>
            </div>
          </article>
        ))}
      </div>
      <div className="mt-5 space-y-3">
        <div className="flex items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 size={16} className="animate-spin text-primary" />
            {statusText}
          </div>
          <p className="font-semibold text-muted-foreground">{secondsLeft}s</p>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
          <div
            className="h-full rounded-full bg-primary transition-all duration-1000"
            style={{ width: `${((8 - secondsLeft) / 7) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function FieldLabel({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="block">
      <span className="mb-1.5 block text-sm font-medium text-foreground">
        {label}
      </span>
      {children}
    </div>
  );
}

function StepActions({
  backLabel,
  nextLabel,
  nextDisabled = false,
  onBack,
  onNext,
}: {
  backLabel?: string;
  nextLabel: React.ReactNode;
  nextDisabled?: boolean;
  onBack?: () => void;
  onNext: () => void;
}) {
  return (
    <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      {onBack ? (
        <Button variant="outline" className="gap-2" onClick={onBack}>
          <ArrowLeft size={18} />
          {backLabel}
        </Button>
      ) : (
        <div />
      )}
      <Button className="gap-2" disabled={nextDisabled} onClick={onNext}>
        {nextLabel}
      </Button>
    </div>
  );
}

function PolishReviewModal({
  state,
  onClose,
  onSelectText,
  onSelectCategory,
  onRetry,
  onConfirm,
}: {
  state: PolishReviewState | null;
  onClose: () => void;
  onSelectText: (entryId: number, usePolished: boolean) => void;
  onSelectCategory: (entryId: number, category: string) => void;
  onRetry: (entryId: number) => void;
  onConfirm: () => void;
}) {
  const canConfirm =
    !!state &&
    state.entries.every(
      (entry) =>
        !entry.loading &&
        (!entry.changed || entry.hasChosenText) &&
        Boolean(entry.category),
    );
  const needsTextChoice =
    !!state &&
    state.entries.some(
      (entry) => !entry.loading && entry.changed && !entry.hasChosenText,
    );

  return (
    <Modal
      isOpen={!!state}
      onClose={onClose}
      title={
        state
          ? `Review your ${state.kind === "dream" ? "Dreams" : "Gives"}`
          : undefined
      }
      maxWidth="max-w-2xl"
      className="!rounded-none !bg-background"
    >
      {!state ? null : (
        <div className="space-y-8">
          {state.entries.map((entry, index) => (
            <div key={entry.id}>
              {index > 0 && <div className="mb-8 h-px bg-border" />}
              <div className="space-y-4">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
                  {entry.label}
                </p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Here&apos;s how this sounds:
                </p>
                <div className="min-h-20 border-l-4 border-primary bg-primary/[0.04] p-4">
                  {entry.loading ? (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2
                        size={18}
                        className="animate-spin text-primary"
                      />
                      Tightening it up...
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap font-serif text-base leading-relaxed text-foreground">
                      {entry.polished}
                    </p>
                  )}
                </div>
                {!entry.loading && (
                  <>
                    {entry.error && (
                      <div className="flex flex-col gap-3 rounded-lg border border-warning-bd bg-warning-bg px-4 py-3 text-sm text-warning-fg sm:flex-row sm:items-center sm:justify-between">
                        <p>{entry.error}</p>
                        <button
                          type="button"
                          className="self-start whitespace-nowrap font-semibold text-warning-fg underline-offset-4 hover:underline sm:self-auto"
                          onClick={() => onRetry(entry.id)}
                        >
                          Try again
                        </button>
                      </div>
                    )}
                    {entry.changed ? (
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <button
                          type="button"
                          className={[
                            "min-h-11 flex-1 border px-4 py-2 text-sm font-semibold transition",
                            entry.hasChosenText && entry.usePolished
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-surface text-foreground hover:bg-primary/[0.04]",
                          ].join(" ")}
                          onClick={() => onSelectText(entry.id, true)}
                        >
                          Yes, use this
                        </button>
                        <button
                          type="button"
                          className={[
                            "min-h-11 flex-1 border px-4 py-2 text-sm transition",
                            entry.hasChosenText && !entry.usePolished
                              ? "border-border-strong bg-surface-2 font-semibold text-foreground"
                              : "border-border bg-transparent text-foreground hover:bg-surface-2",
                          ].join(" ")}
                          onClick={() => onSelectText(entry.id, false)}
                        >
                          Keep original
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="min-h-11 w-full border border-border-strong bg-surface-2 px-4 py-2 text-sm font-semibold text-foreground"
                        disabled
                      >
                        Keep original
                      </button>
                    )}
                    <div className="space-y-3">
                      <p className="text-sm text-muted-foreground">
                        What is this for?
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {DREAM_GIVE_CATEGORIES.map((category) => {
                          const selected = entry.category === category.value;
                          return (
                            <button
                              key={category.value}
                              type="button"
                              className={[
                                "rounded-full border px-4 py-2 text-sm transition",
                                selected
                                  ? "border-primary bg-primary font-semibold text-primary-foreground"
                                  : "border-border bg-transparent text-muted-foreground hover:bg-surface-2",
                              ].join(" ")}
                              onClick={() =>
                                onSelectCategory(entry.id, category.value)
                              }
                            >
                              {category.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    {entry.changed && (
                      <p className="border-t border-border pt-3 text-sm text-muted-foreground">
                        <span className="font-semibold">Your original:</span>{" "}
                        {entry.original}
                      </p>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
          <Button
            className="w-full justify-center"
            disabled={!canConfirm}
            onClick={onConfirm}
          >
            {canConfirm
              ? "Confirm"
              : !needsTextChoice
                ? state.entries.length === 1
                  ? "Select a category to continue"
                  : "Select a category for each to continue"
                : state.entries.length === 1
                  ? "Select a version and category to continue"
                  : "Select a version and category for each to continue"}
          </Button>
        </div>
      )}
    </Modal>
  );
}

function CompletionPopover({
  eventName,
  dreamCount,
  giveCount,
}: {
  eventName: string;
  dreamCount: number;
  giveCount: number;
}) {
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/35 px-5 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-lg border border-border bg-surface p-8 text-center shadow-[0_24px_70px_rgba(15,23,42,0.25)]">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Sparkles size={38} />
        </div>
        <p className="mb-3 text-xs font-bold uppercase tracking-widest text-primary">
          Profile complete
        </p>
        <h2 className="text-4xl font-bold leading-tight text-foreground">
          You&apos;re all set!
        </h2>
        <p className="mt-3 text-base font-semibold text-foreground">
          {eventName}
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <span className="rounded-full bg-primary/10 px-4 py-1.5 text-sm font-semibold text-primary">
            {dreamCount} {dreamCount === 1 ? "Dream" : "Dreams"}
          </span>
          <span className="text-muted-foreground">·</span>
          <span className="rounded-full bg-primary/10 px-4 py-1.5 text-sm font-semibold text-primary">
            {giveCount} {giveCount === 1 ? "Give" : "Gives"}
          </span>
        </div>
        <div className="mt-8 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 size={16} className="animate-spin text-primary" />
          Opening your attendee profile
        </div>
      </div>
    </div>
  );
}

function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <Loader2
        size={32}
        className="animate-spin text-primary/70"
        aria-label="Loading"
      />
    </div>
  );
}

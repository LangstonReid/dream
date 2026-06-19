"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";

import type { PriorProfileResponse } from "@/app/api/onboarding/[eventId]/prior-profile/route";
import type { DbQualityCalibration } from "@/types/database";
import {
  ReturningUserReview,
  type ReviewSubmitPayload,
} from "./returning-user-review";
import { StepAccountCreation, type AccountData } from "./step-account-creation";
import { StepComplete } from "./step-complete";
import {
  StepDemographics,
  type DemographicsData,
} from "./step-demographics";
import { type DreamEntry, StepDreams } from "./step-dreams";
import { StepEmailCapture } from "./step-email-capture";
import { StepEntry, type EntryData } from "./step-entry";
import { type GiveEntry, StepGives } from "./step-gives";
import { StepReview } from "./step-review";

export interface AISuggestion {
  description: string;
  category: string;
}

type FlowStep =
  | "entry"
  | "dreams"
  | "gives"
  | "email"
  | "review"
  | "demographics"
  | "account"
  | "complete";

interface OnboardingFlowProps {
  pathType: "invited" | "public";
  eventId: string;
  eventName: string;
  logoUrl?: string | null;
  /** Provided for Path A (invited). */
  attendeeId?: string;
  token?: string;
  attendeeName?: string;
  attendeeEmail?: string;
  qualityCalibration?: DbQualityCalibration | null;
}

const SUGGESTIONS_ERROR =
  "Suggestions could not be loaded at this time. You can continue without them.";

// Step numbers for the indicator (entry is not numbered; account is the last numbered step)
const PATH_A_TOTAL = 5; // dreams(1) gives(2) review(3) demographics(4) account(5)
const PATH_B_TOTAL = 6; // dreams(1) gives(2) email(3) review(4) demographics(5) account(6)

function stepNumber(step: FlowStep, pathType: "invited" | "public"): number {
  const map: Record<FlowStep, number> = {
    entry: 0,
    dreams: 1,
    gives: 2,
    email: 3,
    review: pathType === "public" ? 4 : 3,
    demographics: pathType === "public" ? 5 : 4,
    account: pathType === "public" ? 6 : 5,
    complete: pathType === "public" ? 7 : 6,
  };
  return map[step];
}

export function OnboardingFlow({
  pathType,
  eventId,
  eventName,
  logoUrl,
  token,
  attendeeName = "",
  attendeeEmail = "",
  qualityCalibration,
}: OnboardingFlowProps) {
  const [step, setStep] = useState<FlowStep>("entry");
  const [firstName, setFirstName] = useState(
    attendeeName ? attendeeName.split(" ")[0] : "",
  );
  const [lastName, setLastName] = useState(
    attendeeName ? attendeeName.split(" ").slice(1).join(" ") : "",
  );
  const [phone, setPhone] = useState("");
  const [capturedEmail, setCapturedEmail] = useState(attendeeEmail);
  const [currentToken, setCurrentToken] = useState<string | null>(
    token ?? null,
  );
  const [dreams, setDreams] = useState<DreamEntry[]>([]);
  const [gives, setGives] = useState<GiveEntry[]>([]);

  // Returning-user detection — runs after entry step completes
  const [priorCheck, setPriorCheck] = useState<PriorProfileResponse | null>(
    null,
  );
  const [showReturning, setShowReturning] = useState(true);
  const [priorCheckDone, setPriorCheckDone] = useState(false);

  // AI suggestions
  const [suggestedDreams, setSuggestedDreams] = useState<AISuggestion[]>([]);
  const [isLoadingDreamSuggestions, setIsLoadingDreamSuggestions] =
    useState(false);
  const [dreamSuggestionsError, setDreamSuggestionsError] = useState<
    string | null
  >(null);

  const [suggestedGives, setSuggestedGives] = useState<AISuggestion[]>([]);
  const [isLoadingGiveSuggestions, setIsLoadingGiveSuggestions] =
    useState(false);
  const [giveSuggestionsError, setGiveSuggestionsError] = useState<
    string | null
  >(null);

  const [inspirationDreams, setInspirationDreams] = useState<
    { description: string }[]
  >([]);
  const [isLoadingInspirationDreams, setIsLoadingInspirationDreams] =
    useState(false);
  const [inspirationDreamsError, setInspirationDreamsError] = useState<
    string | null
  >(null);

  // Review: tags + AI polish
  const [suggestedDreamTags, setSuggestedDreamTags] = useState<string[][]>([]);
  const [suggestedGiveTags, setSuggestedGiveTags] = useState<string[][]>([]);
  const [isLoadingTags, setIsLoadingTags] = useState(false);
  const [polishedDreams, setPolishedDreams] = useState<string[]>([]);
  const [polishedGives, setPolishedGives] = useState<string[]>([]);
  const [isLoadingPolish, setIsLoadingPolish] = useState(false);

  // Demographics
  const [demographics, setDemographics] = useState<DemographicsData>({
    ageRange: "",
    race: "",
    region: "",
  });

  // Submission
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const totalSteps = pathType === "public" ? PATH_B_TOTAL : PATH_A_TOTAL;

  // ── Dream helpers ───────────────────────────────────────────────────────────
  const handleAddDream = (dream: DreamEntry) =>
    setDreams((prev) => [...prev, dream]);
  const handleRemoveDream = (index: number) =>
    setDreams((prev) => prev.filter((_, i) => i !== index));
  const handleUpdateDream = (index: number, updated: DreamEntry) =>
    setDreams((prev) => prev.map((d, i) => (i === index ? updated : d)));
  const handleToggleDreamTag = (dreamIndex: number, tag: string) => {
    setDreams((prev) =>
      prev.map((d, i) => {
        if (i !== dreamIndex) return d;
        const has = d.tags.includes(tag);
        return {
          ...d,
          tags: has ? d.tags.filter((t) => t !== tag) : [...d.tags, tag],
        };
      }),
    );
  };

  // ── Give helpers ────────────────────────────────────────────────────────────
  const handleAddGive = (give: GiveEntry) =>
    setGives((prev) => [...prev, give]);
  const handleRemoveGive = (index: number) =>
    setGives((prev) => prev.filter((_, i) => i !== index));
  const handleUpdateGive = (index: number, updated: GiveEntry) =>
    setGives((prev) => prev.map((g, i) => (i === index ? updated : g)));
  const handleToggleGiveTag = (giveIndex: number, tag: string) => {
    setGives((prev) =>
      prev.map((g, i) => {
        if (i !== giveIndex) return g;
        const has = g.tags.includes(tag);
        return {
          ...g,
          tags: has ? g.tags.filter((t) => t !== tag) : [...g.tags, tag],
        };
      }),
    );
  };

  // ── Entry → Dreams ──────────────────────────────────────────────────────────
  const handleEntryNext = (data: EntryData) => {
    setFirstName(data.firstName);
    setLastName(data.lastName);
    setPhone(data.phone);
    setStep("dreams");

    // For Path A: kick off prior-profile check in background
    if (pathType === "invited" && currentToken) {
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
    } else {
      setPriorCheck({ hasPrior: false });
      setPriorCheckDone(true);
    }

    // Kick off dream suggestions
    setIsLoadingDreamSuggestions(true);
    setDreamSuggestionsError(null);
    fetch(`/api/onboarding/${eventId}/suggest-dreams`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: currentToken }),
    })
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setSuggestedDreams(json.data ?? []);
        else setDreamSuggestionsError(SUGGESTIONS_ERROR);
      })
      .catch(() => setDreamSuggestionsError(SUGGESTIONS_ERROR))
      .finally(() => setIsLoadingDreamSuggestions(false));
  };

  // ── Dreams → Gives ──────────────────────────────────────────────────────────
  const handleDreamsNext = () => {
    setStep("gives");

    // Fetch give suggestions
    setIsLoadingGiveSuggestions(true);
    setGiveSuggestionsError(null);
    fetch(`/api/onboarding/${eventId}/suggest-gives`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: currentToken,
        dreams: dreams.map((d) => ({
          description: d.description,
          category: d.category,
        })),
      }),
    })
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setSuggestedGives(json.data ?? []);
        else setGiveSuggestionsError(SUGGESTIONS_ERROR);
      })
      .catch(() => setGiveSuggestionsError(SUGGESTIONS_ERROR))
      .finally(() => setIsLoadingGiveSuggestions(false));

    // Fetch inspiration dreams (token optional)
    setIsLoadingInspirationDreams(true);
    setInspirationDreamsError(null);
    const inspirationUrl = currentToken
      ? `/api/onboarding/${eventId}/inspiration-dreams?token=${currentToken}`
      : `/api/onboarding/${eventId}/inspiration-dreams`;
    fetch(inspirationUrl)
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setInspirationDreams(json.data ?? []);
        else
          setInspirationDreamsError(
            json.message ??
              "Inspiration Dreams could not be loaded. You can still write your own Give below.",
          );
      })
      .catch(() =>
        setInspirationDreamsError(
          "Inspiration Dreams could not be loaded. You can still write your own Give below.",
        ),
      )
      .finally(() => setIsLoadingInspirationDreams(false));
  };

  // ── Gives → Email (Path B) or Review (Path A) ───────────────────────────────
  const handleGivesNext = () => {
    if (pathType === "public") {
      setStep("email");
    } else {
      setStep("review");
      kickOffReviewFetches(currentToken);
    }
  };

  // ── Email → Review (Path B) ─────────────────────────────────────────────────
  const handleEmailNext = (email: string, token: string) => {
    setCapturedEmail(email);
    setCurrentToken(token);
    setStep("review");
    kickOffReviewFetches(token);
  };

  // ── Kick off review background fetches ─────────────────────────────────────
  function kickOffReviewFetches(tok: string | null) {
    // Tags
    setIsLoadingTags(true);
    fetch(`/api/onboarding/${eventId}/suggest-tags`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: tok,
        dreams: dreams.map((d) => ({
          description: d.description,
          category: d.category,
        })),
        gives: gives.map((g) => ({
          description: g.description,
          category: g.category,
        })),
      }),
    })
      .then((r) => r.json())
      .then((json) => {
        if (json.success) {
          setSuggestedDreamTags(json.data.dreamTags ?? []);
          setSuggestedGiveTags(json.data.giveTags ?? []);
        }
      })
      .catch(() => {})
      .finally(() => setIsLoadingTags(false));

    // AI polish for all entries
    if (!tok) return;
    setIsLoadingPolish(true);
    const allEntries = [
      ...dreams.map((d) => ({ text: d.description, kind: "dream" as const })),
      ...gives.map((g) => ({ text: g.description, kind: "give" as const })),
    ];

    Promise.all(
      allEntries.map(({ text }) =>
        fetch(`/api/event/${eventId}/rephrase`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: tok, text }),
        })
          .then((r) => r.json())
          .then((json) => (json.success ? (json.data?.polished ?? text) : text))
          .catch(() => text),
      ),
    )
      .then((results) => {
        const polishedD = results.slice(0, dreams.length);
        const polishedG = results.slice(dreams.length);
        setPolishedDreams(polishedD);
        setPolishedGives(polishedG);
      })
      .finally(() => setIsLoadingPolish(false));
  }

  // ── Accept polished dream/give ──────────────────────────────────────────────
  const handleAcceptPolishedDream = (index: number) => {
    const polished = polishedDreams[index];
    if (!polished) return;
    handleUpdateDream(index, { ...dreams[index], description: polished });
    setPolishedDreams((prev) => prev.map((p, i) => (i === index ? "" : p)));
  };

  const handleAcceptPolishedGive = (index: number) => {
    const polished = polishedGives[index];
    if (!polished) return;
    handleUpdateGive(index, { ...gives[index], description: polished });
    setPolishedGives((prev) => prev.map((p, i) => (i === index ? "" : p)));
  };

  // ── Final submission ────────────────────────────────────────────────────────
  const handleAccountNext = async (accountData: AccountData) => {
    setIsSubmitting(true);
    setSubmitError(null);

    const fullName = `${firstName} ${lastName}`.trim();
    const formData = new FormData();
    formData.append("token", currentToken ?? "");
    formData.append(
      "profile",
      JSON.stringify({
        fullName,
        phone,
      }),
    );
    formData.append("dreams", JSON.stringify(dreams));
    formData.append("gives", JSON.stringify(gives));
    if (accountData.notificationEmail && accountData.notificationEmail !== capturedEmail) {
      formData.append("notificationEmail", accountData.notificationEmail);
    }
    if (demographics.ageRange || demographics.race || demographics.region) {
      formData.append("demographics", JSON.stringify(demographics));
    }

    try {
      const res = await fetch(`/api/onboarding/${eventId}/complete`, {
        method: "POST",
        body: formData,
      });
      const json = await res.json();

      if (!json.success) {
        setSubmitError(
          json.message ?? "Something went wrong. Please try submitting again.",
        );
        return;
      }

      setStep("complete");
    } catch {
      setSubmitError("Something went wrong. Please try submitting again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Returning-user submit ───────────────────────────────────────────────────
  const handleReturningSubmit = async (payload: ReviewSubmitPayload) => {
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
      const json = await res.json();
      if (!json.success) {
        setSubmitError(
          json.message ?? "Something went wrong. Please try submitting again.",
        );
        return;
      }
      setDreams(
        payload.dreams.map((d) => ({
          description: d.description,
          category: d.category,
          tags: d.tags,
        })),
      );
      setGives(
        payload.gives.map((g) => ({
          description: g.description,
          category: g.category,
          tags: g.tags,
        })),
      );
      setStep("complete");
    } catch {
      setSubmitError("Something went wrong. Please try submitting again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Complete ────────────────────────────────────────────────────────────────
  if (step === "complete") {
    return (
      <StepComplete
        dreamCount={dreams.length}
        giveCount={gives.length}
        eventName={eventName}
      />
    );
  }

  // ── Entry ───────────────────────────────────────────────────────────────────
  if (step === "entry") {
    return (
      <StepEntry
        eventName={eventName}
        logoUrl={logoUrl}
        pathType={pathType}
        initialFirstName={firstName}
        onNext={handleEntryNext}
      />
    );
  }

  // ── Returning user — only shown after prior-profile check resolves ──────────
  if (
    pathType === "invited" &&
    priorCheckDone &&
    priorCheck?.hasPrior &&
    showReturning
  ) {
    return (
      <ReturningUserReview
        attendeeEmail={capturedEmail}
        eventName={eventName}
        priorEventName={priorCheck.priorEventName}
        initialProfile={priorCheck.profile}
        initialDreams={priorCheck.dreams}
        initialGives={priorCheck.gives}
        onSubmit={handleReturningSubmit}
        onStartOver={() => {
          setDreams(
            priorCheck.dreams.map((d) => ({
              description: d.description,
              category: d.category,
              tags: d.tags,
            })),
          );
          setGives(
            priorCheck.gives.map((g) => ({
              description: g.description,
              category: g.category,
              tags: g.tags,
            })),
          );
          setShowReturning(false);
        }}
        isSubmitting={isSubmitting}
        submitError={submitError}
      />
    );
  }

  // Path A: hold the dreams step until the prior-profile check resolves, so
  // returning users go straight to ReturningUserReview without flashing through
  // the empty Dreams step.
  if (step === "dreams" && pathType === "invited" && !priorCheckDone) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2
          size={32}
          className="text-primary/70 animate-spin"
          aria-label="Loading"
        />
      </div>
    );
  }

  // ── Dreams ──────────────────────────────────────────────────────────────────
  if (step === "dreams") {
    return (
      <StepDreams
        eventId={eventId}
        token={currentToken ?? ""}
        firstName={firstName}
        eventName={eventName}
        currentStep={stepNumber("dreams", pathType)}
        totalSteps={totalSteps}
        dreams={dreams}
        onAddDream={handleAddDream}
        onRemoveDream={handleRemoveDream}
        onUpdateDream={handleUpdateDream}
        onNext={handleDreamsNext}
        onBack={() => setStep("entry")}
        aiSuggestions={suggestedDreams}
        isLoadingSuggestions={isLoadingDreamSuggestions}
        suggestionsError={dreamSuggestionsError}
        calibration={qualityCalibration}
      />
    );
  }

  // ── Gives ───────────────────────────────────────────────────────────────────
  if (step === "gives") {
    return (
      <StepGives
        eventId={eventId}
        token={currentToken ?? ""}
        eventName={eventName}
        currentStep={stepNumber("gives", pathType)}
        totalSteps={totalSteps}
        gives={gives}
        inspirationDreams={inspirationDreams}
        isLoadingInspirationDreams={isLoadingInspirationDreams}
        inspirationDreamsError={inspirationDreamsError}
        onAddGive={handleAddGive}
        onRemoveGive={handleRemoveGive}
        onUpdateGive={handleUpdateGive}
        onNext={handleGivesNext}
        onBack={() => setStep("dreams")}
        aiSuggestions={suggestedGives}
        isLoadingSuggestions={isLoadingGiveSuggestions}
        suggestionsError={giveSuggestionsError}
        calibration={qualityCalibration}
      />
    );
  }

  // ── Email capture (Path B only) ─────────────────────────────────────────────
  if (step === "email") {
    return (
      <StepEmailCapture
        eventId={eventId}
        firstName={firstName}
        onNext={handleEmailNext}
        onBack={() => setStep("gives")}
      />
    );
  }

  // ── Review ──────────────────────────────────────────────────────────────────
  if (step === "review") {
    return (
      <StepReview
        dreams={dreams}
        gives={gives}
        suggestedDreamTags={suggestedDreamTags}
        suggestedGiveTags={suggestedGiveTags}
        polishedDreams={polishedDreams}
        polishedGives={polishedGives}
        isLoadingTags={isLoadingTags}
        isLoadingPolish={isLoadingPolish}
        currentStep={stepNumber("review", pathType)}
        totalSteps={totalSteps}
        onToggleDreamTag={handleToggleDreamTag}
        onToggleGiveTag={handleToggleGiveTag}
        onUpdateDream={handleUpdateDream}
        onUpdateGive={handleUpdateGive}
        onAcceptPolishedDream={handleAcceptPolishedDream}
        onAcceptPolishedGive={handleAcceptPolishedGive}
        onSubmit={() => setStep("demographics")}
        onBack={() => setStep(pathType === "public" ? "email" : "gives")}
        isSubmitting={false}
        submitError={null}
      />
    );
  }

  // ── Demographics (optional) ─────────────────────────────────────────────────
  if (step === "demographics") {
    return (
      <StepDemographics
        currentStep={stepNumber("demographics", pathType)}
        totalSteps={totalSteps}
        onNext={(data) => {
          setDemographics(data);
          setStep("account");
        }}
        onBack={() => setStep("review")}
      />
    );
  }

  // ── Account creation ────────────────────────────────────────────────────────
  return (
    <StepAccountCreation
      email={capturedEmail}
      currentStep={stepNumber("account", pathType)}
      totalSteps={totalSteps}
      onNext={handleAccountNext}
      onBack={() => setStep("demographics")}
      isSubmitting={isSubmitting}
      submitError={submitError}
    />
  );
}

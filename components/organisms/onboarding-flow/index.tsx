"use client";

import { useEffect, useState } from "react";

import type { PriorProfileResponse } from "@/app/api/onboarding/[eventId]/prior-profile/route";
import {
  ReturningUserReview,
  type ReviewSubmitPayload,
} from "./returning-user-review";
import { StepComplete } from "./step-complete";
import { type DreamEntry, StepDreams } from "./step-dreams";
import { type GiveEntry, StepGives } from "./step-gives";
import { type ProfileData, StepProfile } from "./step-profile";
import { StepReview } from "./step-review";

export interface AISuggestion {
  description: string;
  category: string;
}

interface OnboardingFlowProps {
  attendeeId: string;
  token: string;
  eventId: string;
  attendeeName: string;
  attendeeEmail: string;
  eventName: string;
}

const defaultProfile: ProfileData = {
  fullName: "",
  occupation: "",
  personalLink: "",
  oneLiner: "",
  phone: "",
  photoFile: null,
  photoPreview: null,
};

const SUGGESTIONS_ERROR =
  "Suggestions could not be loaded at this time. You can continue without them.";

export function OnboardingFlow({
  attendeeId,
  token,
  eventId,
  attendeeName,
  attendeeEmail,
  eventName,
}: OnboardingFlowProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [isComplete, setIsComplete] = useState(false);
  const [profile, setProfile] = useState<ProfileData>({
    ...defaultProfile,
    fullName: attendeeName,
  });
  const [dreams, setDreams] = useState<DreamEntry[]>([]);
  const [gives, setGives] = useState<GiveEntry[]>([]);

  // ── Returning-user detection ───────────────────────────────────────────────
  // Null until the lookup finishes; once resolved, either { hasPrior: true, ... }
  // or { hasPrior: false }.
  const [priorCheck, setPriorCheck] = useState<PriorProfileResponse | null>(
    null,
  );
  const [showReview, setShowReview] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch(
      `/api/onboarding/${eventId}/prior-profile?token=${encodeURIComponent(token)}`,
    )
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        if (json.success && json.data) {
          setPriorCheck(json.data as PriorProfileResponse);
        } else {
          setPriorCheck({ hasPrior: false });
        }
      })
      .catch(() => {
        if (!cancelled) setPriorCheck({ hasPrior: false });
      });
    return () => {
      cancelled = true;
    };
  }, [eventId, token]);

  // Step 4 tag suggestions (existing)
  const [suggestedDreamTags, setSuggestedDreamTags] = useState<string[][]>([]);
  const [suggestedGiveTags, setSuggestedGiveTags] = useState<string[][]>([]);
  const [isLoadingTags, setIsLoadingTags] = useState(false);

  // Step 2 Dream suggestions
  const [suggestedDreams, setSuggestedDreams] = useState<AISuggestion[]>([]);
  const [isLoadingDreamSuggestions, setIsLoadingDreamSuggestions] =
    useState(false);
  const [dreamSuggestionsError, setDreamSuggestionsError] = useState<
    string | null
  >(null);

  // Step 3 Give suggestions
  const [suggestedGives, setSuggestedGives] = useState<AISuggestion[]>([]);
  const [isLoadingGiveSuggestions, setIsLoadingGiveSuggestions] =
    useState(false);
  const [giveSuggestionsError, setGiveSuggestionsError] = useState<
    string | null
  >(null);

  // Step 3 inspiration dreams (anonymous)
  const [inspirationDreams, setInspirationDreams] = useState<
    { description: string }[]
  >([]);
  const [isLoadingInspirationDreams, setIsLoadingInspirationDreams] =
    useState(false);
  const [inspirationDreamsError, setInspirationDreamsError] = useState<
    string | null
  >(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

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

  // ── Step 1 → 2: fetch Dream suggestions in background ──────────────────────
  const handleProfileNext = (data: ProfileData) => {
    setProfile(data);
    setStep(2);
    setIsLoadingDreamSuggestions(true);
    setDreamSuggestionsError(null);
    fetch(`/api/onboarding/${eventId}/suggest-dreams`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, occupation: data.occupation }),
    })
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setSuggestedDreams(json.data ?? []);
        else setDreamSuggestionsError(SUGGESTIONS_ERROR);
      })
      .catch(() => setDreamSuggestionsError(SUGGESTIONS_ERROR))
      .finally(() => setIsLoadingDreamSuggestions(false));
  };

  // ── Step 2 → 3: fetch Give suggestions + inspiration dreams in background ──
  const handleDreamsNext = () => {
    setStep(3);

    // Fetch Give suggestions
    setIsLoadingGiveSuggestions(true);
    setGiveSuggestionsError(null);
    fetch(`/api/onboarding/${eventId}/suggest-gives`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token,
        occupation: profile.occupation,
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

    // Fetch anonymous inspiration dreams
    setIsLoadingInspirationDreams(true);
    setInspirationDreamsError(null);
    fetch(`/api/onboarding/${eventId}/inspiration-dreams?token=${token}`)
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

  // ── Step 3 → 4: fetch AI tag suggestions ───────────────────────────────────
  const handleGoToReview = async () => {
    setStep(4);
    setIsLoadingTags(true);
    try {
      const res = await fetch(`/api/onboarding/${eventId}/suggest-tags`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          dreams: dreams.map((d) => ({
            description: d.description,
            category: d.category,
          })),
          gives: gives.map((g) => ({
            description: g.description,
            category: g.category,
          })),
        }),
      });
      const json = await res.json();
      if (json.success) {
        setSuggestedDreamTags(json.data.dreamTags ?? []);
        setSuggestedGiveTags(json.data.giveTags ?? []);
      }
    } catch {
      // Non-blocking — proceed without tag suggestions
    } finally {
      setIsLoadingTags(false);
    }
  };

  // ── Final submission ────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    setIsSubmitting(true);
    setSubmitError(null);

    const formData = new FormData();
    formData.append("token", token);
    formData.append(
      "profile",
      JSON.stringify({
        fullName: profile.fullName,
        occupation: profile.occupation,
        personalLink: profile.personalLink,
        oneLiner: profile.oneLiner,
        phone: profile.phone,
      }),
    );
    formData.append("dreams", JSON.stringify(dreams));
    formData.append("gives", JSON.stringify(gives));
    if (profile.photoFile) {
      formData.append("photo", profile.photoFile);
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

      setIsComplete(true);
    } catch {
      setSubmitError("Something went wrong. Please try submitting again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Returning-user submit (single review screen) ───────────────────────────
  const handleReturningSubmit = async (payload: ReviewSubmitPayload) => {
    setIsSubmitting(true);
    setSubmitError(null);

    const formData = new FormData();
    formData.append("token", token);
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
    if (payload.profile.photoFile) {
      formData.append("photo", payload.profile.photoFile);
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
      // Populate completion screen state so StepComplete shows the right counts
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
      setIsComplete(true);
    } catch {
      setSubmitError("Something went wrong. Please try submitting again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Post-submit screen ──────────────────────────────────────────────────────
  if (isComplete) {
    return (
      <StepComplete
        attendeeEmail={attendeeEmail}
        dreamCount={dreams.length}
        giveCount={gives.length}
        eventName={eventName}
      />
    );
  }

  // ── Prior-profile lookup in flight — keep the screen quiet to avoid a flash ─
  if (priorCheck === null) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm">Getting things ready…</p>
        </div>
      </div>
    );
  }

  // ── Returning user: single review screen ───────────────────────────────────
  if (priorCheck.hasPrior && showReview) {
    return (
      <ReturningUserReview
        attendeeEmail={attendeeEmail}
        eventName={eventName}
        priorEventName={priorCheck.priorEventName}
        initialProfile={priorCheck.profile}
        initialDreams={priorCheck.dreams}
        initialGives={priorCheck.gives}
        onSubmit={handleReturningSubmit}
        onStartOver={() => {
          // Seed the full-wizard state with the prior data so the user can
          // keep editing from there if they prefer the step-by-step flow.
          setProfile({
            ...defaultProfile,
            fullName: priorCheck.profile.fullName || attendeeName,
            occupation: priorCheck.profile.occupation,
            personalLink: priorCheck.profile.personalLink,
            oneLiner: priorCheck.profile.oneLiner ?? "",
            phone: priorCheck.profile.phone ?? "",
          });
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
          setShowReview(false);
          setStep(1);
        }}
        isSubmitting={isSubmitting}
        submitError={submitError}
      />
    );
  }

  // ── Render steps ────────────────────────────────────────────────────────────
  if (step === 1) {
    return (
      <StepProfile
        attendeeEmail={attendeeEmail}
        initial={profile}
        onNext={handleProfileNext}
      />
    );
  }

  if (step === 2) {
    return (
      <StepDreams
        eventId={eventId}
        token={token}
        dreams={dreams}
        onAddDream={handleAddDream}
        onRemoveDream={handleRemoveDream}
        onUpdateDream={handleUpdateDream}
        onNext={handleDreamsNext}
        onBack={() => setStep(1)}
        aiSuggestions={suggestedDreams}
        isLoadingSuggestions={isLoadingDreamSuggestions}
        suggestionsError={dreamSuggestionsError}
      />
    );
  }

  if (step === 3) {
    return (
      <StepGives
        eventId={eventId}
        token={token}
        gives={gives}
        inspirationDreams={inspirationDreams}
        isLoadingInspirationDreams={isLoadingInspirationDreams}
        inspirationDreamsError={inspirationDreamsError}
        onAddGive={handleAddGive}
        onRemoveGive={handleRemoveGive}
        onUpdateGive={handleUpdateGive}
        onNext={handleGoToReview}
        onBack={() => setStep(2)}
        aiSuggestions={suggestedGives}
        isLoadingSuggestions={isLoadingGiveSuggestions}
        suggestionsError={giveSuggestionsError}
      />
    );
  }

  return (
    <StepReview
      dreams={dreams}
      gives={gives}
      suggestedDreamTags={suggestedDreamTags}
      suggestedGiveTags={suggestedGiveTags}
      onToggleDreamTag={handleToggleDreamTag}
      onToggleGiveTag={handleToggleGiveTag}
      onSubmit={handleSubmit}
      onBack={() => setStep(3)}
      isSubmitting={isSubmitting}
      submitError={submitError}
      isLoadingTags={isLoadingTags}
    />
  );
}

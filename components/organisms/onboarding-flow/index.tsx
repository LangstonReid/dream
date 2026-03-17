"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { StepProfile, type ProfileData } from "./step-profile";
import { StepDreams, type DreamEntry } from "./step-dreams";
import { StepGives, type GiveEntry } from "./step-gives";
import { StepReview } from "./step-review";

interface SampleDream {
  description: string;
  category: string | null;
}

interface OnboardingFlowProps {
  attendeeId: string;
  token: string;
  eventId: string;
  attendeeName: string;
  attendeeEmail: string;
  eventName: string;
  sampleDreams: SampleDream[];
}

const defaultProfile: ProfileData = {
  fullName: "",
  occupation: "",
  personalLink: "",
  photoFile: null,
  photoPreview: null,
};

export function OnboardingFlow({
  attendeeId,
  token,
  eventId,
  attendeeName,
  attendeeEmail,
  eventName,
  sampleDreams,
}: OnboardingFlowProps) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [profile, setProfile] = useState<ProfileData>({
    ...defaultProfile,
    fullName: attendeeName,
  });
  const [dreams, setDreams] = useState<DreamEntry[]>([]);
  const [gives, setGives] = useState<GiveEntry[]>([]);
  const [suggestedDreamTags, setSuggestedDreamTags] = useState<string[][]>([]);
  const [suggestedGiveTags, setSuggestedGiveTags] = useState<string[][]>([]);
  const [isLoadingTags, setIsLoadingTags] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // ── Dream helpers ───────────────────────────────────────────────────────────
  const handleAddDream = (dream: DreamEntry) =>
    setDreams((prev) => [...prev, dream]);

  const handleRemoveDream = (index: number) =>
    setDreams((prev) => prev.filter((_, i) => i !== index));

  const handleToggleDreamTag = (dreamIndex: number, tag: string) => {
    setDreams((prev) =>
      prev.map((d, i) => {
        if (i !== dreamIndex) return d;
        const has = d.tags.includes(tag);
        return { ...d, tags: has ? d.tags.filter((t) => t !== tag) : [...d.tags, tag] };
      })
    );
  };

  // ── Give helpers ────────────────────────────────────────────────────────────
  const handleAddGive = (give: GiveEntry) =>
    setGives((prev) => [...prev, give]);

  const handleRemoveGive = (index: number) =>
    setGives((prev) => prev.filter((_, i) => i !== index));

  const handleToggleGiveTag = (giveIndex: number, tag: string) => {
    setGives((prev) =>
      prev.map((g, i) => {
        if (i !== giveIndex) return g;
        const has = g.tags.includes(tag);
        return { ...g, tags: has ? g.tags.filter((t) => t !== tag) : [...g.tags, tag] };
      })
    );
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
          dreams: dreams.map((d) => ({ description: d.description, category: d.category })),
          gives:  gives.map((g) => ({ description: g.description, category: g.category })),
        }),
      });
      const json = await res.json();
      if (json.success) {
        setSuggestedDreamTags(json.data.dreamTags ?? []);
        setSuggestedGiveTags(json.data.giveTags ?? []);
      }
    } catch {
      // Non-blocking — proceed without suggestions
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
        fullName:     profile.fullName,
        occupation:   profile.occupation,
        personalLink: profile.personalLink,
      })
    );
    formData.append("dreams", JSON.stringify(dreams));
    formData.append("gives",  JSON.stringify(gives));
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
        setSubmitError(json.message ?? "Something went wrong. Please try submitting again.");
        return;
      }

      toast.success("You're all set! Your profile is live.");
      router.push(`/event/${eventId}/dashboard?token=${token}`);
    } catch {
      setSubmitError("Something went wrong. Please try submitting again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Render steps ────────────────────────────────────────────────────────────
  if (step === 1) {
    return (
      <StepProfile
        attendeeEmail={attendeeEmail}
        initial={profile}
        onNext={(data) => {
          setProfile(data);
          setStep(2);
        }}
      />
    );
  }

  if (step === 2) {
    return (
      <StepDreams
        dreams={dreams}
        onAddDream={handleAddDream}
        onRemoveDream={handleRemoveDream}
        onNext={() => setStep(3)}
        onBack={() => setStep(1)}
      />
    );
  }

  if (step === 3) {
    return (
      <StepGives
        gives={gives}
        sampleDreams={sampleDreams}
        onAddGive={handleAddGive}
        onRemoveGive={handleRemoveGive}
        onNext={handleGoToReview}
        onBack={() => setStep(2)}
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

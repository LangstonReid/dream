"use client";

/**
 * Matching setup: the organizer-editable Suggested Gives and Suggested Dreams
 * (up to three each, shown to attendees as starting points) and the quality
 * calibration that steers how strictly entries are judged.
 *
 * Lifted unchanged out of the old Overview page. It is not rendered anywhere
 * right now: the new Overview has no place for it until the Event setup tiles
 * are wired to real settings, and it moves in there then.
 */

import { useQueryClient } from "@tanstack/react-query";
import { CircleX, Heart, Target, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/atoms/button";
import {
  DREAM_CALIBRATION_DESCRIPTORS,
  DREAM_GIVE_CATEGORIES,
  GIVE_CALIBRATION_DESCRIPTORS,
} from "@/lib/constants";
import { queryKeys } from "@/lib/query-keys";
import type {
  DbQualityCalibration,
  DbSuggestedDream,
  DbSuggestedGive,
} from "@/types/database";
import type { Event } from "@/types/entities";

const emptyGive = (): DbSuggestedGive => ({ description: "", category: "" });
const emptyDream = (): DbSuggestedDream => ({ description: "", category: "" });
const suggestedGiveKeys = [
  "suggested-give-1",
  "suggested-give-2",
  "suggested-give-3",
];
const suggestedDreamKeys = [
  "suggested-dream-1",
  "suggested-dream-2",
  "suggested-dream-3",
];

export function MatchingSetup({ event }: { event: Event }): React.ReactElement {
  const queryClient = useQueryClient();
  const id = event.id;

  // Suggested Gives
  const [suggestedGives, setSuggestedGives] = useState<DbSuggestedGive[]>([
    emptyGive(),
    emptyGive(),
    emptyGive(),
  ]);
  const [isSavingGives, setIsSavingGives] = useState(false);
  const [givesInitialized, setGivesInitialized] = useState(false);

  // Suggested Dreams
  const [suggestedDreams, setSuggestedDreams] = useState<DbSuggestedDream[]>([
    emptyDream(),
    emptyDream(),
    emptyDream(),
  ]);
  const [isSavingDreams, setIsSavingDreams] = useState(false);
  const [dreamsInitialized, setDreamsInitialized] = useState(false);

  // Quality Calibration
  const [calibration, setCalibration] = useState<DbQualityCalibration>({});
  const [isSavingCalibration, setIsSavingCalibration] = useState(false);
  const [calibrationInitialized, setCalibrationInitialized] = useState(false);
  const [dreamDescriptorMode, setDreamDescriptorMode] = useState<
    "preset" | "custom"
  >("preset");
  const [giveDescriptorMode, setGiveDescriptorMode] = useState<
    "preset" | "custom"
  >("preset");

  // Initialize suggested gives from event data
  useEffect(() => {
    if (event && !givesInitialized) {
      const existing = event.suggestedGives ?? [];
      setSuggestedGives([
        existing[0] ?? emptyGive(),
        existing[1] ?? emptyGive(),
        existing[2] ?? emptyGive(),
      ]);
      setGivesInitialized(true);
    }
  }, [event, givesInitialized]);

  // Initialize suggested dreams from event data
  useEffect(() => {
    if (event && !dreamsInitialized) {
      const existing = event.suggestedDreams ?? [];
      setSuggestedDreams([
        existing[0] ?? emptyDream(),
        existing[1] ?? emptyDream(),
        existing[2] ?? emptyDream(),
      ]);
      setDreamsInitialized(true);
    }
  }, [event, dreamsInitialized]);

  // Initialize calibration from event data
  useEffect(() => {
    if (event && !calibrationInitialized) {
      const cal = event.qualityCalibration ?? {};
      setCalibration(cal);
      // Determine descriptor mode
      if (
        cal.dreamDescriptor &&
        !DREAM_CALIBRATION_DESCRIPTORS.includes(cal.dreamDescriptor)
      ) {
        setDreamDescriptorMode("custom");
      }
      if (
        cal.giveDescriptor &&
        !GIVE_CALIBRATION_DESCRIPTORS.includes(cal.giveDescriptor)
      ) {
        setGiveDescriptorMode("custom");
      }
      setCalibrationInitialized(true);
    }
  }, [event, calibrationInitialized]);

  async function handleSaveGives() {
    const filled = suggestedGives.filter((g) => g.description.trim());
    if (filled.length === 0) {
      toast.error("Please fill in at least one Suggested Give.");
      return;
    }
    for (const g of filled) {
      if (!g.category) {
        toast.error("Please select a category for each Suggested Give.");
        return;
      }
    }
    setIsSavingGives(true);
    try {
      const res = await fetch(`/api/events/${id}/suggested-gives`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gives: filled }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Suggested Gives saved.");
        queryClient.invalidateQueries({
          queryKey: queryKeys.events.detail(id),
        });
      } else {
        toast.error(json.message ?? "Failed to save.");
      }
    } catch {
      toast.error("Failed to save Suggested Gives.");
    } finally {
      setIsSavingGives(false);
    }
  }

  async function handleSaveDreams() {
    const filled = suggestedDreams.filter((d) => d.description.trim());
    if (filled.length === 0) {
      toast.error("Please fill in at least one Suggested Dream.");
      return;
    }
    for (const d of filled) {
      if (!d.category) {
        toast.error("Please select a category for each Suggested Dream.");
        return;
      }
    }
    setIsSavingDreams(true);
    try {
      const res = await fetch(`/api/events/${id}/suggested-dreams`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dreams: filled }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Suggested Dreams saved.");
        queryClient.invalidateQueries({
          queryKey: queryKeys.events.detail(id),
        });
      } else {
        toast.error(json.message ?? "Failed to save.");
      }
    } catch {
      toast.error("Failed to save Suggested Dreams.");
    } finally {
      setIsSavingDreams(false);
    }
  }

  async function handleSaveCalibration() {
    setIsSavingCalibration(true);
    try {
      const res = await fetch(`/api/events/${id}/quality-calibration`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ calibration }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Quality calibration saved.");
        queryClient.invalidateQueries({
          queryKey: queryKeys.events.detail(id),
        });
      } else {
        toast.error(json.message ?? "Failed to save.");
      }
    } catch {
      toast.error("Failed to save quality calibration.");
    } finally {
      setIsSavingCalibration(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Suggested Gives */}
      <section
        id="gives"
        className="scroll-mt-24 rounded-xl border border-border-strong bg-surface-2 p-4 sm:p-6"
      >
        <div className="flex items-center gap-2 mb-1">
          <Heart size={15} className="text-primary" />
          <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">
            Suggested Gives
          </h2>
        </div>
        <p className="text-xs text-muted-foreground mb-4">
          Write up to 3 Suggested Gives that will appear as prompts for
          attendees during onboarding.
        </p>
        <div className="space-y-3">
          {suggestedGives.map((give, i) => (
            <div
              key={suggestedGiveKeys[i]}
              className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_10rem]"
            >
              <input
                type="text"
                placeholder={`Suggested Give #${i + 1}`}
                value={give.description}
                onChange={(e) => {
                  const updated = [...suggestedGives];
                  updated[i] = {
                    ...updated[i],
                    description: e.target.value,
                  };
                  setSuggestedGives(updated);
                }}
                className="w-full min-w-0 px-3 py-2 text-sm bg-surface-2 border border-border rounded-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
              />
              <select
                value={give.category}
                onChange={(e) => {
                  const updated = [...suggestedGives];
                  updated[i] = {
                    ...updated[i],
                    category: e.target.value,
                  };
                  setSuggestedGives(updated);
                }}
                className="w-full min-w-0 px-3 py-2 text-sm bg-surface-2 border border-border rounded-sm text-foreground focus:outline-none focus:border-primary transition-colors appearance-none"
              >
                <option value="">Category</option>
                {DREAM_GIVE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={handleSaveGives}
          disabled={isSavingGives}
          className="mt-4 w-full sm:w-auto"
        >
          {isSavingGives ? "Saving…" : "Save Suggested Gives"}
        </Button>
      </section>

      {/* Suggested Dreams */}
      <section
        id="dreams"
        className="scroll-mt-24 rounded-xl border border-border-strong bg-surface-2 p-4 sm:p-6"
      >
        <div className="flex items-center gap-2 mb-1">
          <Users size={15} className="text-primary" />
          <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">
            Suggested Dreams
          </h2>
        </div>
        <p className="text-xs text-muted-foreground mb-4">
          Write up to 3 Suggested Dreams that will appear as prompts for
          attendees during onboarding.
        </p>
        <div className="space-y-3">
          {suggestedDreams.map((dream, i) => (
            <div
              key={suggestedDreamKeys[i]}
              className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_10rem]"
            >
              <input
                type="text"
                placeholder={`Suggested Dream #${i + 1}`}
                value={dream.description}
                onChange={(e) => {
                  const updated = [...suggestedDreams];
                  updated[i] = {
                    ...updated[i],
                    description: e.target.value,
                  };
                  setSuggestedDreams(updated);
                }}
                className="w-full min-w-0 px-3 py-2 text-sm bg-surface-2 border border-border rounded-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
              />
              <select
                value={dream.category}
                onChange={(e) => {
                  const updated = [...suggestedDreams];
                  updated[i] = {
                    ...updated[i],
                    category: e.target.value,
                  };
                  setSuggestedDreams(updated);
                }}
                className="w-full min-w-0 px-3 py-2 text-sm bg-surface-2 border border-border rounded-sm text-foreground focus:outline-none focus:border-primary transition-colors appearance-none"
              >
                <option value="">Category</option>
                {DREAM_GIVE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={handleSaveDreams}
          disabled={isSavingDreams}
          className="mt-4 w-full sm:w-auto"
        >
          {isSavingDreams ? "Saving…" : "Save Suggested Dreams"}
        </Button>
      </section>

      {/* Quality Calibration */}
      <section className="rounded-xl border border-border-strong bg-surface-2 p-4 sm:p-6">
        <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground mb-1">
          Quality Calibration{" "}
          <span className="font-normal normal-case tracking-normal text-muted-foreground/60">
            (optional)
          </span>
        </h2>
        <p className="text-xs text-muted-foreground mb-6">
          Set the bar for your community. Show attendees what a vague vs ideal
          Dream and Give looks like.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Dream Range */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Dream Range
            </p>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <CircleX size={11} className="text-danger-fg" /> Too vague
              </p>
              <input
                type="text"
                placeholder="e.g. I want to grow my business"
                value={calibration.dreamLow ?? ""}
                onChange={(e) =>
                  setCalibration({
                    ...calibration,
                    dreamLow: e.target.value,
                  })
                }
                className="w-full px-3 py-2 text-sm bg-surface-2 border border-border rounded-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
              />
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Target size={11} className="text-primary" /> This is the goal
              </p>
              <input
                type="text"
                placeholder="e.g. Warm intros to Series B founders"
                value={calibration.dreamHigh ?? ""}
                onChange={(e) =>
                  setCalibration({
                    ...calibration,
                    dreamHigh: e.target.value,
                  })
                }
                className="w-full px-3 py-2 text-sm bg-surface-2 border border-border rounded-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
              />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">
                What makes a good Dream?
              </p>
              <div className="space-y-1.5">
                {DREAM_CALIBRATION_DESCRIPTORS.map((desc) => (
                  <label
                    key={desc}
                    className="flex items-start gap-2 cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="dreamDescriptor"
                      checked={
                        dreamDescriptorMode === "preset" &&
                        calibration.dreamDescriptor === desc
                      }
                      onChange={() => {
                        setDreamDescriptorMode("preset");
                        setCalibration({
                          ...calibration,
                          dreamDescriptor: desc,
                        });
                      }}
                      className="mt-0.5 accent-primary"
                    />
                    <span className="text-xs text-foreground leading-snug">
                      {desc}
                    </span>
                  </label>
                ))}
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="dreamDescriptor"
                    checked={dreamDescriptorMode === "custom"}
                    onChange={() => setDreamDescriptorMode("custom")}
                    className="mt-0.5 accent-primary"
                  />
                  <span className="text-xs text-foreground">Custom</span>
                </label>
                {dreamDescriptorMode === "custom" && (
                  <textarea
                    placeholder="Describe what makes a good Dream for your event..."
                    value={
                      !DREAM_CALIBRATION_DESCRIPTORS.includes(
                        calibration.dreamDescriptor ?? "",
                      )
                        ? (calibration.dreamDescriptor ?? "")
                        : ""
                    }
                    onChange={(e) =>
                      setCalibration({
                        ...calibration,
                        dreamDescriptor: e.target.value,
                      })
                    }
                    rows={2}
                    className="w-full px-3 py-2 text-sm bg-surface-2 border border-border rounded-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors resize-none"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Give Range */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Give Range
            </p>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <CircleX size={11} className="text-danger-fg" /> Too vague
              </p>
              <input
                type="text"
                placeholder="e.g. I can offer advice"
                value={calibration.giveLow ?? ""}
                onChange={(e) =>
                  setCalibration({
                    ...calibration,
                    giveLow: e.target.value,
                  })
                }
                className="w-full px-3 py-2 text-sm bg-surface-2 border border-border rounded-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
              />
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Target size={11} className="text-primary" /> This is the goal
              </p>
              <input
                type="text"
                placeholder="e.g. Direct intros to my portfolio CEOs"
                value={calibration.giveHigh ?? ""}
                onChange={(e) =>
                  setCalibration({
                    ...calibration,
                    giveHigh: e.target.value,
                  })
                }
                className="w-full px-3 py-2 text-sm bg-surface-2 border border-border rounded-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
              />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">
                What makes a good Give?
              </p>
              <div className="space-y-1.5">
                {GIVE_CALIBRATION_DESCRIPTORS.map((desc) => (
                  <label
                    key={desc}
                    className="flex items-start gap-2 cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="giveDescriptor"
                      checked={
                        giveDescriptorMode === "preset" &&
                        calibration.giveDescriptor === desc
                      }
                      onChange={() => {
                        setGiveDescriptorMode("preset");
                        setCalibration({
                          ...calibration,
                          giveDescriptor: desc,
                        });
                      }}
                      className="mt-0.5 accent-primary"
                    />
                    <span className="text-xs text-foreground leading-snug">
                      {desc}
                    </span>
                  </label>
                ))}
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="giveDescriptor"
                    checked={giveDescriptorMode === "custom"}
                    onChange={() => setGiveDescriptorMode("custom")}
                    className="mt-0.5 accent-primary"
                  />
                  <span className="text-xs text-foreground">Custom</span>
                </label>
                {giveDescriptorMode === "custom" && (
                  <textarea
                    placeholder="Describe what makes a good Give for your event..."
                    value={
                      !GIVE_CALIBRATION_DESCRIPTORS.includes(
                        calibration.giveDescriptor ?? "",
                      )
                        ? (calibration.giveDescriptor ?? "")
                        : ""
                    }
                    onChange={(e) =>
                      setCalibration({
                        ...calibration,
                        giveDescriptor: e.target.value,
                      })
                    }
                    rows={2}
                    className="w-full px-3 py-2 text-sm bg-surface-2 border border-border rounded-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors resize-none"
                  />
                )}
              </div>
            </div>
          </div>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={handleSaveCalibration}
          disabled={isSavingCalibration}
          className="mt-4 w-full sm:w-auto"
        >
          {isSavingCalibration ? "Saving…" : "Save Quality Calibration"}
        </Button>
      </section>
    </div>
  );
}

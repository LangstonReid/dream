"use client";

import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  AlertTriangle,
  Archive,
  Calendar,
  CircleX,
  Heart,
  ImageIcon,
  MapPin,
  Palette,
  Share2,
  Sparkles,
  Target,
  User,
  Users,
} from "lucide-react";
import Link from "next/link";
import {
  notFound,
  useParams,
  useRouter,
  useSearchParams,
} from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { UrlGatedCelebration } from "@/components/atoms/celebration";
import { EventCategoryBadge } from "@/components/atoms/event-category-badge/event-category-badge";
import { Modal } from "@/components/atoms/modal";
import { EditEventModal } from "@/components/organisms/edit-event-modal/edit-event-modal";
import { EventActivityFeed } from "@/components/organisms/event-activity-feed/event-activity-feed";
import { EventStatsGrid } from "@/components/organisms/event-stats-grid/event-stats-grid";
import {
  DREAM_CALIBRATION_DESCRIPTORS,
  DREAM_GIVE_CATEGORIES,
  GIVE_CALIBRATION_DESCRIPTORS,
} from "@/lib/constants";
import { useAttendees } from "@/lib/hooks/use-attendees";
import { useAuth } from "@/lib/hooks/use-auth";
import {
  useArchiveEvent,
  useDeleteEvent,
  useEvent,
  useEventsByOrganizer,
} from "@/lib/hooks/use-events";
import { queryKeys } from "@/lib/query-keys";
import type {
  DbQualityCalibration,
  DbSuggestedDream,
  DbSuggestedGive,
} from "@/types/database";

async function copyShareLink(eventId: string): Promise<void> {
  const url = `${window.location.origin}/event/${eventId}/join`;
  try {
    await navigator.clipboard.writeText(url);
    toast.success("Invite link copied to clipboard.");
  } catch {
    toast.error("Could not copy link. Please try again.");
  }
}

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

export default function EventDetailPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: event, isLoading, isError } = useEvent(id);
  const { data: attendees = [] } = useAttendees(id);
  const { user } = useAuth();
  const { data: organizerEvents = [] } = useEventsByOrganizer(user?.id);
  // First-publish detection: this is the organizer's only active event right now.
  const isFirstActiveEvent =
    organizerEvents.filter((e) => e.status === "active").length === 1 &&
    event?.status === "active";
  const { mutate: deleteEvent, isPending: isDeleting } = useDeleteEvent();
  const { mutate: archiveEvent, isPending: isArchiving } = useArchiveEvent();
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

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

  function handleDelete() {
    deleteEvent(id, {
      onSuccess: () => router.push("/dashboard"),
    });
  }

  function handleArchive() {
    archiveEvent(id, {
      onSuccess: ({ message }) => {
        setArchiveOpen(false);
        toast.success(message);
      },
      onError: (err) => {
        toast.error(
          err instanceof Error ? err.message : "Failed to archive event.",
        );
      },
    });
  }

  useEffect(() => {
    if (searchParams.get("payment") === "success") {
      queryClient.invalidateQueries({ queryKey: queryKeys.events.detail(id) });
    }
  }, [id, searchParams, queryClient]);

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

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto animate-pulse space-y-4">
        <div className="h-48 bg-black/5 rounded-xl" />
        <div className="h-8 w-32 bg-black/5 rounded" />
        <div className="h-12 w-2/3 bg-black/5 rounded" />
        <div className="h-4 w-1/3 bg-black/5 rounded" />
      </div>
    );
  }

  if (isError || !event) {
    notFound();
  }

  return (
    <div className="mx-auto w-full max-w-5xl min-w-0">
      <UrlGatedCelebration
        param="first"
        title={`${event.name} is live`}
        subtitle="Invite your attendees and let the matching engine do the work."
        alsoStrip={["payment"]}
        enabled={isFirstActiveEvent}
      />
      {/* ── Breadcrumbs ────────────────────────────────────────────────── */}
      <div className="mb-5">
        <Link
          href="/dashboard"
          className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-2"
        >
          ← Back to Events
        </Link>
      </div>

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-10 pb-8 border-b border-border">
        <div className="min-w-0">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent mb-2 break-words">
            {event.name}
          </h1>
          {event.hostName && (
            <p className="text-sm text-muted-foreground mb-3">
              Hosted by{" "}
              <span className="font-medium text-foreground">
                {event.hostName}
              </span>
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Badge variant={event.status === "active" ? "success" : "warning"}>
              {event.status}
            </Badge>
            {event.category && (
              <EventCategoryBadge category={event.category} size="md" />
            )}
          </div>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
          <Button
            variant="primary"
            onClick={() => copyShareLink(id)}
            className="flex w-full items-center justify-center gap-1.5 sm:w-auto"
          >
            <Share2 size={14} />
            Share Invite Link
          </Button>
          <Button
            variant="outline"
            onClick={() => setEditOpen(true)}
            className="w-full sm:w-auto"
          >
            Edit Event
          </Button>
          {event.status === "active" && (
            <Button
              variant="outline"
              onClick={() => setArchiveOpen(true)}
              className="flex w-full items-center justify-center gap-1.5 sm:w-auto"
            >
              <Archive size={14} />
              Archive Event
            </Button>
          )}
          {confirmDelete ? (
            <>
              <Button
                variant="outline"
                onClick={() => setConfirmDelete(false)}
                disabled={isDeleting}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button
                variant="outline"
                onClick={handleDelete}
                disabled={isDeleting}
                className="w-full text-red-600 border-red-200 hover:bg-red-50 sm:w-auto"
              >
                {isDeleting ? "Deleting…" : "Confirm Delete"}
              </Button>
            </>
          ) : (
            <Button
              variant="outline"
              className="w-full text-red-500 hover:bg-red-50 hover:border-red-200 sm:w-auto"
              onClick={() => setConfirmDelete(true)}
            >
              Delete Event
            </Button>
          )}
          {!event.paymentCompleted && (
            <Link
              href={`/dashboard/events/${event.id}/payment`}
              className="w-full sm:w-auto"
            >
              <Button variant="outline" className="w-full sm:w-auto">
                Activate Event
              </Button>
            </Link>
          )}
        </div>
      </div>

      <EditEventModal
        event={event}
        attendeeCount={attendees.length}
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
      />

      {/* ── Archive confirmation modal ───────────────────────────────── */}
      <Modal
        isOpen={archiveOpen}
        onClose={() => {
          if (!isArchiving) setArchiveOpen(false);
        }}
        maxWidth="max-w-md"
      >
        <div className="space-y-5">
          <div className="flex items-start gap-3">
            <div className="shrink-0 w-10 h-10 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center">
              <AlertTriangle size={18} className="text-amber-600" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-base font-semibold text-foreground">
                Archive this event?
              </h3>
              <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                Are you sure you want to archive{" "}
                <span className="font-medium text-foreground">
                  {event.name}
                </span>
                ? It will become read-only and no new matches or registrations
                will be accepted. Existing attendees can still view their
                dashboards and see their matches.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button
              variant="outline"
              onClick={() => setArchiveOpen(false)}
              disabled={isArchiving}
            >
              Cancel
            </Button>
            <button
              type="button"
              onClick={handleArchive}
              disabled={isArchiving}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Archive size={14} />
              {isArchiving ? "Archiving…" : "Archive Event"}
            </button>
          </div>
        </div>
      </Modal>

      {/* ── Analytics ──────────────────────────────────────────────────── */}
      <div className="mb-8">
        <EventStatsGrid eventId={id} />
      </div>

      {/* ── Content Grid ───────────────────────────────────────────────── */}
      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
        {/* Left Column */}
        <div className="min-w-0 space-y-6 lg:col-span-2">
          {/* About */}
          <section className="bg-white border border-border rounded-xl p-4 sm:p-6">
            <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground mb-3">
              About this Event
            </h2>
            <p className="text-foreground leading-relaxed whitespace-pre-wrap">
              {event.description || "No description provided for this event."}
            </p>
          </section>

          {/* Suggested Gives */}
          <section className="bg-white border border-border rounded-xl p-4 sm:p-6">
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
                    className="w-full min-w-0 px-3 py-2 text-sm bg-black/[0.03] border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
                  />
                  <select
                    value={give.category}
                    onChange={(e) => {
                      const updated = [...suggestedGives];
                      updated[i] = { ...updated[i], category: e.target.value };
                      setSuggestedGives(updated);
                    }}
                    className="w-full min-w-0 px-3 py-2 text-sm bg-black/[0.03] border border-border rounded-lg text-foreground focus:outline-none focus:border-primary transition-colors appearance-none"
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
          <section className="bg-white border border-border rounded-xl p-4 sm:p-6">
            <div className="flex items-center gap-2 mb-1">
              <Sparkles size={15} className="text-primary" />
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
                    className="w-full min-w-0 px-3 py-2 text-sm bg-black/[0.03] border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
                  />
                  <select
                    value={dream.category}
                    onChange={(e) => {
                      const updated = [...suggestedDreams];
                      updated[i] = { ...updated[i], category: e.target.value };
                      setSuggestedDreams(updated);
                    }}
                    className="w-full min-w-0 px-3 py-2 text-sm bg-black/[0.03] border border-border rounded-lg text-foreground focus:outline-none focus:border-primary transition-colors appearance-none"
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
          <section className="bg-white border border-border rounded-xl p-4 sm:p-6">
            <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground mb-1">
              Quality Calibration{" "}
              <span className="font-normal normal-case tracking-normal text-muted-foreground/60">
                (optional)
              </span>
            </h2>
            <p className="text-xs text-muted-foreground mb-6">
              Set the bar for your community. Show attendees what a vague vs
              ideal Dream and Give looks like.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Dream Range */}
              <div className="space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Dream Range
                </p>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <CircleX size={11} className="text-red-400" /> Too vague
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
                    className="w-full px-3 py-2 text-sm bg-black/[0.03] border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
                  />
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <Target size={11} className="text-primary" /> This is the
                    goal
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
                    className="w-full px-3 py-2 text-sm bg-black/[0.03] border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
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
                        className="w-full px-3 py-2 text-sm bg-black/[0.03] border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors resize-none"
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
                    <CircleX size={11} className="text-red-400" /> Too vague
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
                    className="w-full px-3 py-2 text-sm bg-black/[0.03] border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
                  />
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <Target size={11} className="text-primary" /> This is the
                    goal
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
                    className="w-full px-3 py-2 text-sm bg-black/[0.03] border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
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
                        className="w-full px-3 py-2 text-sm bg-black/[0.03] border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors resize-none"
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

          {/* Activity Feed */}
          <EventActivityFeed eventId={id} />

          {/* Attendees Overview */}
          <section className="bg-white border border-border rounded-xl p-4 sm:p-6">
            <div className="flex flex-col gap-3 mb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">
                  Attendees
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {attendees.length === 0
                    ? "No attendees yet"
                    : `${attendees.length} invited`}
                </p>
              </div>
              <Link
                href={`/dashboard/events/${id}/members`}
                className="w-full sm:w-auto"
              >
                <Button
                  variant="outline"
                  size="sm"
                  className="flex w-full items-center justify-center gap-1.5 sm:w-auto"
                >
                  <Users size={15} />
                  {attendees.length === 0 ? "Manage Attendees" : "View All"}
                </Button>
              </Link>
            </div>

            {attendees.length === 0 ? (
              <div className="text-center py-6 text-muted-foreground">
                <p className="text-sm italic">No attendees yet.</p>
              </div>
            ) : (
              <div className="space-y-1">
                {attendees.slice(0, 5).map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-3 py-2 border-b border-border/50 last:border-0"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">
                        {a.name}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {a.email}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {format(new Date(a.invitedAt), "MMM d")}
                    </span>
                  </div>
                ))}
                {attendees.length > 5 && (
                  <Link
                    href={`/dashboard/events/${id}/members`}
                    className="block pt-2"
                  >
                    <p className="text-xs text-primary hover:underline text-center">
                      +{attendees.length - 5} more — View all attendees
                    </p>
                  </Link>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Right Column — Event Details */}
        <div className="min-w-0">
          <div className="bg-white border border-border rounded-xl p-4 sm:p-6">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-5">
              Event Details
            </h2>

            <div className="space-y-4">
              {/* Status */}
              <div className="flex items-start gap-3">
                <span className="text-xs text-muted-foreground w-20 shrink-0 pt-0.5">
                  Status
                </span>
                <Badge
                  variant={event.status === "active" ? "success" : "warning"}
                >
                  {event.status}
                </Badge>
              </div>

              {/* Host */}
              {event.hostName && (
                <div className="flex items-start gap-3 border-t border-border/50 pt-4">
                  <User
                    size={13}
                    className="text-muted-foreground shrink-0 mt-0.5"
                  />
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">
                      Host
                    </p>
                    <p className="text-sm font-medium text-foreground">
                      {event.hostName}
                    </p>
                  </div>
                </div>
              )}

              {/* Event Date */}
              <div className="flex items-start gap-3 border-t border-border/50 pt-4">
                <Calendar
                  size={13}
                  className="text-muted-foreground shrink-0 mt-0.5"
                />
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">
                    Event Date
                  </p>
                  <p className="text-sm font-medium text-foreground">
                    {event.eventDate ? (
                      format(new Date(event.eventDate), "PPP")
                    ) : (
                      <span className="text-muted-foreground/50 italic font-normal text-xs">
                        Not set
                      </span>
                    )}
                  </p>
                </div>
              </div>

              {/* Location */}
              <div className="flex items-start gap-3 border-t border-border/50 pt-4">
                <MapPin
                  size={13}
                  className="text-muted-foreground shrink-0 mt-0.5"
                />
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">
                    Location
                  </p>
                  <p className="text-sm font-medium text-foreground">
                    {event.location ?? (
                      <span className="text-muted-foreground/50 italic font-normal text-xs">
                        Not set
                      </span>
                    )}
                  </p>
                </div>
              </div>

              {/* Category */}
              <div className="flex items-start gap-3 border-t border-border/50 pt-4">
                <span className="text-xs text-muted-foreground w-20 shrink-0 pt-0.5">
                  Type
                </span>
                {event.category ? (
                  <EventCategoryBadge category={event.category} />
                ) : (
                  <span className="text-muted-foreground/50 italic font-normal text-xs">
                    Uncategorized
                  </span>
                )}
              </div>

              {/* Capacity */}
              <div className="flex items-start gap-3 border-t border-border/50 pt-4">
                <Users
                  size={13}
                  className="text-muted-foreground shrink-0 mt-0.5"
                />
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">
                    Capacity
                  </p>
                  <p className="text-sm font-medium text-foreground">
                    {event.attendeeCap ? (
                      `${event.attendeeCap.toLocaleString()} attendees`
                    ) : (
                      <span className="text-muted-foreground/50 italic font-normal text-xs">
                        Unlimited
                      </span>
                    )}
                  </p>
                </div>
              </div>

              {/* Cover Image */}
              {event.coverImageUrl && (
                <div className="border-t border-border/50 pt-4">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <ImageIcon size={11} />
                    Cover Image
                  </p>
                  <img
                    src={event.coverImageUrl}
                    alt={event.name}
                    className="w-full h-36 object-cover rounded-xl border border-border/50"
                  />
                </div>
              )}

              {/* Accent Color */}
              {event.accentColor && (
                <div className="flex items-start gap-3 border-t border-border/50 pt-4">
                  <Palette
                    size={13}
                    className="text-muted-foreground shrink-0 mt-0.5"
                  />
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">
                      Brand Color
                    </p>
                    <div className="flex items-center gap-2">
                      <span
                        className="w-4 h-4 rounded-full border border-black/10 shrink-0"
                        style={{ backgroundColor: event.accentColor }}
                      />
                      <span className="text-xs font-mono text-foreground">
                        {event.accentColor}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Created */}
              <div className="flex items-start gap-3 border-t border-border/50 pt-4">
                <span className="text-xs text-muted-foreground w-20 shrink-0 pt-0.5">
                  Created
                </span>
                <p className="text-sm font-medium text-foreground">
                  {format(new Date(event.createdAt), "PPP")}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

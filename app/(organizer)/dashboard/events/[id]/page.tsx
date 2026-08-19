"use client";

import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  AlertTriangle,
  Archive,
  Calendar,
  Check,
  CircleX,
  Heart,
  ImageIcon,
  MapPin,
  Palette,
  Pencil,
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
import type { AISuggestion } from "@/app/api/events/[id]/admin/ai-suggestions/route";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { UrlGatedCelebration } from "@/components/atoms/celebration";
import { EventCategoryBadge } from "@/components/atoms/event-category-badge/event-category-badge";
import { Modal } from "@/components/atoms/modal";
import { EventQuickStats } from "@/components/molecules/event-quick-stats/event-quick-stats";
import { EditEventModal } from "@/components/organisms/edit-event-modal/edit-event-modal";
import { EventActivityFeed } from "@/components/organisms/event-activity-feed/event-activity-feed";
import { EventStatsGrid } from "@/components/organisms/event-stats-grid/event-stats-grid";
import { OrganizerEventHeader } from "@/components/organisms/organizer-event-header/organizer-event-header";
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
  useEventStats,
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

function formatCategoryLabel(category: string | null | undefined): string {
  if (!category) return "Event";
  return category
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

function statValue(value: number | undefined): string {
  return typeof value === "number" ? value.toLocaleString() : "--";
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A";
  return parts
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function formatLensLabel(lens: AISuggestion["triggeringLens"]): string {
  return String(lens)
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.toUpperCase())
    .join(" + ");
}

function shortText(value: string, limit = 74): string {
  if (value.length <= limit) return value;
  return `${value.slice(0, limit).trim()}...`;
}

export default function EventDetailPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: event, isLoading, isError } = useEvent(id);
  const { data: attendees = [] } = useAttendees(id);
  const { data: stats, isLoading: statsLoading } = useEventStats(id);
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
  const [aiSuggestions, setAiSuggestions] = useState<AISuggestion[]>([]);
  const [isLoadingAiSuggestions, setIsLoadingAiSuggestions] = useState(true);
  const [processingSuggestionIds, setProcessingSuggestionIds] = useState<
    Set<string>
  >(new Set());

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

  function handleRefresh() {
    queryClient.invalidateQueries({ queryKey: queryKeys.events.detail(id) });
    queryClient.invalidateQueries({ queryKey: queryKeys.events.stats(id) });
    queryClient.invalidateQueries({
      queryKey: queryKeys.attendees.byEvent(id),
    });
    queryClient.invalidateQueries({
      queryKey: queryKeys.events.activity(id, "all"),
    });
    toast.success("Event dashboard refreshed.");
  }

  useEffect(() => {
    let cancelled = false;

    async function loadSuggestions() {
      setIsLoadingAiSuggestions(true);
      try {
        const response = await fetch(`/api/events/${id}/admin/ai-suggestions`);
        const json = (await response.json()) as {
          success: boolean;
          data?: AISuggestion[];
        };
        if (!cancelled && json.success) {
          setAiSuggestions(json.data ?? []);
        }
      } catch {
        if (!cancelled) setAiSuggestions([]);
      } finally {
        if (!cancelled) setIsLoadingAiSuggestions(false);
      }
    }

    loadSuggestions();

    return () => {
      cancelled = true;
    };
  }, [id]);

  function removeSuggestion(suggestionId: string) {
    setAiSuggestions((current) =>
      current.filter((suggestion) => suggestion.id !== suggestionId),
    );
  }

  function invalidateSuggestionStats() {
    queryClient.invalidateQueries({ queryKey: queryKeys.events.stats(id) });
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.matches(id) });
    queryClient.invalidateQueries({ queryKey: queryKeys.matches.byEvent(id) });
    if (user?.id) {
      queryClient.invalidateQueries({
        queryKey: queryKeys.events.organizerStats(user.id),
      });
    }
  }

  async function handleAcceptSuggestion(suggestion: AISuggestion) {
    setProcessingSuggestionIds((current) =>
      new Set(current).add(suggestion.id),
    );
    try {
      const response = await fetch(
        `/api/events/${id}/admin/ai-suggestions/accept`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ suggestionId: suggestion.id }),
        },
      );
      const json = (await response.json()) as {
        success: boolean;
        message?: string;
      };
      if (!json.success) {
        throw new Error(json.message ?? "Failed to accept suggestion.");
      }
      removeSuggestion(suggestion.id);
      invalidateSuggestionStats();
      toast.success("Match accepted.");
    } catch (acceptError) {
      toast.error(
        acceptError instanceof Error
          ? acceptError.message
          : "Failed to accept suggestion.",
      );
    } finally {
      setProcessingSuggestionIds((current) => {
        const next = new Set(current);
        next.delete(suggestion.id);
        return next;
      });
    }
  }

  async function handleDenySuggestion(suggestion: AISuggestion) {
    setProcessingSuggestionIds((current) =>
      new Set(current).add(suggestion.id),
    );
    try {
      const response = await fetch(
        `/api/events/${id}/admin/ai-suggestions/deny`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ suggestionId: suggestion.id }),
        },
      );
      const json = (await response.json()) as {
        success: boolean;
        message?: string;
      };
      if (!json.success) {
        throw new Error(json.message ?? "Failed to deny suggestion.");
      }
      removeSuggestion(suggestion.id);
      invalidateSuggestionStats();
      toast.success("Suggestion denied.");
    } catch (denyError) {
      toast.error(
        denyError instanceof Error
          ? denyError.message
          : "Failed to deny suggestion.",
      );
    } finally {
      setProcessingSuggestionIds((current) => {
        const next = new Set(current);
        next.delete(suggestion.id);
        return next;
      });
    }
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
        <div className="h-48 bg-surface-2 rounded-xl" />
        <div className="h-8 w-32 bg-surface-2 rounded" />
        <div className="h-12 w-2/3 bg-surface-2 rounded" />
        <div className="h-4 w-1/3 bg-surface-2 rounded" />
      </div>
    );
  }

  if (isError || !event) {
    notFound();
  }

  const eventDateLabel = event.eventDate
    ? format(new Date(event.eventDate), "MMMM d, yyyy")
    : "Date not set";
  const compactDateLabel = event.eventDate
    ? format(new Date(event.eventDate), "MMM d, yyyy")
    : "Date not set";
  const categoryLabel = formatCategoryLabel(event.category);
  const statusLabel =
    event.status === "active"
      ? "Published"
      : event.status === "archived"
        ? "Archived"
        : "Draft";
  const eventMeta = [
    compactDateLabel,
    event.location,
    event.attendeeCap ? `${event.attendeeCap.toLocaleString()} Capacity` : null,
  ]
    .filter(Boolean)
    .join(" • ");
  const configurationRows = [
    { label: "Name", value: event.name },
    { label: "Date", value: eventDateLabel },
    { label: "Type", value: categoryLabel },
    { label: "Location", value: event.location ?? "Not set" },
    {
      label: "Capacity",
      value: event.attendeeCap
        ? event.attendeeCap.toLocaleString()
        : "Unlimited",
    },
    { label: "Status", value: statusLabel },
    {
      label: "Created",
      value: format(new Date(event.createdAt), "MMM d, yyyy"),
    },
  ];
  const attendeesComplete = event.attendeeCap
    ? Math.min(100, Math.round((attendees.length / event.attendeeCap) * 100))
    : attendees.length > 0
      ? 100
      : 0;
  const matchCount = stats?.matchesCreated ?? 0;
  const matchProgress = attendees.length
    ? Math.min(100, Math.round((matchCount / attendees.length) * 100))
    : 0;
  const topAiSuggestions = [...aiSuggestions]
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 3);
  const eventReadiness =
    event.status === "archived"
      ? {
          Icon: Archive,
          label: "Event Archived",
          message: "Event is read-only",
          note: "No new invitations or matches",
          iconClassName: "text-muted-foreground",
          noteClassName: "text-muted-foreground",
          iconWrapClassName: "bg-surface",
        }
      : !event.paymentCompleted
        ? {
            Icon: AlertTriangle,
            label: "Activation Needed",
            message: "Payment is not completed",
            note: "Activate event before inviting attendees",
            iconClassName: "text-warning-fg",
            noteClassName: "text-warning-fg",
            iconWrapClassName: "border-warning-bd bg-warning-bg",
          }
        : event.status === "active"
          ? {
              Icon: Check,
              label: "Event Details",
              message: "All customization saved",
              note: "Ready to invite attendees",
              iconClassName: "text-primary",
              noteClassName: "text-primary",
              iconWrapClassName: "bg-surface",
            }
          : {
              Icon: AlertTriangle,
              label: "Draft Event",
              message: "Event is not published yet",
              note: "Publish before inviting attendees",
              iconClassName: "text-warning-fg",
              noteClassName: "text-warning-fg",
              iconWrapClassName: "border-warning-bd bg-warning-bg",
            };
  const EventReadinessIcon = eventReadiness.Icon;

  return (
    <div className="min-h-screen w-full min-w-0 bg-background pb-12">
      <UrlGatedCelebration
        param="first"
        title={`${event.name} is live`}
        subtitle="Invite your attendees and let the matching engine do the work."
        alsoStrip={["payment"]}
        enabled={isFirstActiveEvent}
      />
      <OrganizerEventHeader
        eventId={id}
        eventName={event.name}
        eventDateLabel={eventDateLabel}
        status={event.status}
        activeTab="overview"
      />

      <main className="mx-auto w-full max-w-[1320px] px-5 py-6 sm:px-8">
        <section
          id="overview"
          className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_280px]"
        >
          <div className="min-w-0 space-y-6">
            <div className="overflow-hidden rounded-lg border border-border-strong bg-surface shadow-sm">
              <div className="flex min-h-[310px] flex-col items-center justify-center gap-5 bg-surface px-5 py-10 text-center">
                <div className="flex h-20 w-20 items-center justify-center rounded-full border border-border-strong bg-surface-2 shadow-md">
                  <Calendar size={34} className="text-primary" />
                </div>
                <div className="space-y-3">
                  <h2 className="break-words text-[36px] font-normal leading-tight tracking-normal text-heading sm:text-[56px]">
                    {event.name}
                  </h2>
                  <p className="text-sm text-muted-foreground sm:text-base">
                    {eventMeta || "Event details are not set yet"}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    {event.category ? (
                      <EventCategoryBadge category={event.category} size="md" />
                    ) : (
                      <span className="inline-flex rounded-full border border-primary/35 px-4 py-1.5 text-sm text-primary">
                        {categoryLabel}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    <Check size={14} className="mr-1 inline text-primary" />
                    Event created and customized
                    {attendees.length > 0
                      ? ` • ${attendees.length.toLocaleString()} attendees joined`
                      : " • Waiting for attendees"}
                  </p>
                </div>
              </div>
            </div>

            {(isLoadingAiSuggestions || topAiSuggestions.length > 0) && (
              <section className="overflow-hidden rounded-lg border border-border-strong bg-surface-2 shadow-sm">
                <div className="flex flex-col gap-3 border-b border-border-strong px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <Sparkles size={15} className="text-foreground" />
                    <h2 className="text-base font-semibold text-foreground">
                      AI Match Suggestions
                    </h2>
                    <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-2 text-xs font-bold text-white">
                      {topAiSuggestions.length}
                    </span>
                  </div>
                  {!isLoadingAiSuggestions && (
                    <p className="text-sm italic text-muted-foreground">
                      Top 3 by confidence - accept or skip
                    </p>
                  )}
                </div>

                <div className="divide-y divide-border-strong">
                  {isLoadingAiSuggestions
                    ? [0, 1, 2].map((row) => (
                        <div
                          key={row}
                          className="grid animate-pulse gap-4 px-4 py-4 lg:grid-cols-[3.25rem_minmax(0,1fr)_1.25rem_minmax(0,1fr)_minmax(12rem,1.35fr)_10rem] lg:items-center"
                        >
                          <div className="h-11 w-11 rounded-full bg-surface-2" />
                          <div className="flex items-center gap-2">
                            <div className="h-9 w-9 rounded-full bg-surface-2" />
                            <div className="min-w-0 flex-1 space-y-2">
                              <div className="h-3 w-28 rounded bg-surface-2" />
                              <div className="h-2.5 w-16 rounded bg-surface-2" />
                            </div>
                          </div>
                          <div className="hidden h-3 w-3 rounded bg-surface-2 lg:block" />
                          <div className="flex items-center gap-2">
                            <div className="h-9 w-9 rounded-full bg-surface-2" />
                            <div className="min-w-0 flex-1 space-y-2">
                              <div className="h-3 w-28 rounded bg-surface-2" />
                              <div className="h-2.5 w-16 rounded bg-surface-2" />
                            </div>
                          </div>
                          <div className="space-y-2">
                            <div className="h-3 w-full rounded bg-surface-2" />
                            <div className="h-3 w-3/4 rounded bg-surface-2" />
                          </div>
                          <div className="flex gap-2">
                            <div className="h-9 flex-1 rounded-md bg-surface-2" />
                            <div className="h-9 flex-1 rounded-md bg-surface-2" />
                          </div>
                        </div>
                      ))
                    : topAiSuggestions.map((suggestion) => {
                        const isProcessing = processingSuggestionIds.has(
                          suggestion.id,
                        );

                        return (
                          <div
                            key={suggestion.id}
                            className="grid gap-4 px-4 py-4 lg:grid-cols-[3.25rem_minmax(0,1fr)_1.25rem_minmax(0,1fr)_minmax(12rem,1.35fr)_auto] lg:items-center"
                          >
                            <div className="flex items-center gap-4 lg:block">
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[3px] border-primary bg-surface text-sm font-semibold text-primary">
                                {Math.round(suggestion.confidence)}
                              </div>
                              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground lg:hidden">
                                Score
                              </span>
                            </div>

                            <div className="flex min-w-0 items-center gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#c1845a] text-xs font-semibold text-white ring-2 ring-surface">
                                {initials(suggestion.attendeeBName)}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-foreground">
                                  {suggestion.attendeeBName}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  Dreamer
                                </p>
                              </div>
                            </div>

                            <span className="hidden text-center text-muted-foreground/50 lg:block">
                              →
                            </span>

                            <div className="flex min-w-0 items-center gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#a99ca1] text-xs font-semibold text-white ring-2 ring-surface">
                                {initials(suggestion.attendeeAName)}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-foreground">
                                  {suggestion.attendeeAName}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  Giver
                                </p>
                              </div>
                            </div>

                            <div className="min-w-0">
                              <p className="text-sm leading-relaxed text-muted-foreground">
                                {shortText(
                                  suggestion.oneLineExplanation ||
                                    suggestion.reasoning ||
                                    suggestion.attendeeAGive,
                                )}
                              </p>
                              <p className="mt-1 text-xs font-bold uppercase tracking-[0.12em] text-primary">
                                {formatLensLabel(suggestion.triggeringLens)}
                              </p>
                            </div>

                            <div className="flex flex-col gap-2 sm:flex-row lg:justify-end">
                              <Button
                                variant="primary"
                                onClick={() =>
                                  handleAcceptSuggestion(suggestion)
                                }
                                disabled={isProcessing}
                                className="h-9 w-full px-4 text-sm sm:w-auto"
                              >
                                {isProcessing ? "Saving..." : "Accept"}
                              </Button>
                              <Button
                                variant="outline"
                                onClick={() => handleDenySuggestion(suggestion)}
                                disabled={isProcessing}
                                className="h-9 w-full bg-surface px-4 text-sm sm:w-auto"
                              >
                                Deny
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                </div>
              </section>
            )}

            <div className="flex flex-col gap-3 rounded-lg border border-border-strong bg-surface-2 p-4 shadow-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
                  Event Actions
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Existing organizer controls are still available here.
                </p>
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
                  className="flex w-full items-center justify-center gap-1.5 sm:w-auto"
                >
                  <Pencil size={14} />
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
                      className="w-full border-danger-bd text-danger-fg hover:bg-danger-bg sm:w-auto"
                    >
                      {isDeleting ? "Deleting…" : "Confirm Delete"}
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="outline"
                    className="w-full text-danger-fg hover:border-danger-bd hover:bg-danger-bg sm:w-auto"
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
          </div>

          <EventQuickStats
            className="xl:sticky xl:top-[120px]"
            onRefresh={handleRefresh}
            items={[
              { label: "Attendees", value: attendees.length.toLocaleString() },
              {
                label: "Matches",
                value: statsLoading ? "--" : statValue(stats?.matchesCreated),
              },
              { label: "Dreams", value: statValue(stats?.dreamsSubmitted) },
              { label: "Gives", value: statValue(stats?.givesOffered) },
            ]}
          />
        </section>

        <section className="mt-8 grid gap-5 md:grid-cols-3">
          <div className="rounded-lg border border-border-strong bg-surface-2 p-6 shadow-sm">
            <p className="text-5xl font-semibold leading-none text-primary">
              {attendees.length.toLocaleString()}
            </p>
            <p className="mt-3 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Attendees
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              Invitations sent: {statValue(stats?.invitesSent)} • Joined:{" "}
              {attendees.length.toLocaleString()}
            </p>
            <div className="mt-5 flex items-center gap-3">
              <div className="h-1.5 flex-1 rounded-full bg-surface-2">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${attendeesComplete}%` }}
                />
              </div>
              <span className="text-sm text-muted-foreground">
                {attendeesComplete}% Complete
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-border-strong bg-surface-2 p-6 shadow-sm">
            <p className="text-5xl font-semibold leading-none text-primary">
              {statValue(stats?.matchesCreated)}
            </p>
            <p className="mt-3 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Matches
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              Created: {statValue(stats?.matchesCreated)} • Accepted:{" "}
              {statValue(stats?.acceptances)}
            </p>
            <div className="mt-5 flex items-center gap-3">
              <div className="h-1.5 flex-1 rounded-full bg-surface-2">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${matchProgress}%` }}
                />
              </div>
              <span className="text-sm text-muted-foreground">
                {matchProgress}% Complete
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-border-strong bg-surface-2 p-6 shadow-sm">
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-full border border-border-strong ${eventReadiness.iconWrapClassName}`}
            >
              <EventReadinessIcon
                size={26}
                className={eventReadiness.iconClassName}
              />
            </div>
            <p className="mt-3 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              {eventReadiness.label}
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              {eventReadiness.message}
            </p>
            <p
              className={`mt-5 text-sm italic ${eventReadiness.noteClassName}`}
            >
              <EventReadinessIcon size={14} className="mr-2 inline" />
              {eventReadiness.note}
            </p>
          </div>
        </section>

        <section className="mt-8 grid items-start gap-6 lg:grid-cols-2">
          <div className="self-start overflow-hidden rounded-lg border border-border-strong bg-surface-2 shadow-sm">
            <div className="border-b border-border-strong px-5 py-4">
              <div className="flex items-center gap-2">
                <Sparkles size={15} className="text-primary" />
                <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  Event Configuration
                </h2>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Core setup details for this event.
              </p>
            </div>

            <dl className="divide-y divide-border-strong px-5">
              {configurationRows.map((row) => (
                <div
                  key={row.label}
                  className="grid gap-2 py-3.5 text-sm sm:grid-cols-[8rem_minmax(0,1fr)] sm:items-center"
                >
                  <dt className="text-muted-foreground">{row.label}</dt>
                  <dd className="min-w-0 break-words font-medium text-foreground sm:text-right">
                    {row.label === "Status" ? (
                      <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                        {row.value}
                      </span>
                    ) : (
                      row.value
                    )}
                  </dd>
                </div>
              ))}
            </dl>

            <Button
              variant="outline"
              onClick={() => setEditOpen(true)}
              className="m-5 flex w-[calc(100%-2.5rem)] items-center justify-center gap-2 !border !border-primary/60 bg-surface text-sm text-primary hover:bg-primary/10 sm:w-auto"
            >
              <Pencil size={14} />
              Edit Event Details
            </Button>
          </div>

          <div className="rounded-lg border border-border-strong bg-surface-2 p-6 shadow-sm">
            <h2 className="mb-5 border-b border-border-strong pb-3 text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Brand Customization
            </h2>
            <p className="text-sm text-muted-foreground">Your brand colors:</p>
            <div className="mt-4 flex flex-wrap gap-5">
              <div>
                <span
                  className="block h-12 w-12 rounded-full border border-border"
                  style={{ backgroundColor: event.accentColor ?? "#c47f50" }}
                />
                <p className="mt-2 text-xs text-muted-foreground">Primary</p>
                <p className="text-xs font-mono text-foreground">
                  {event.accentColor ?? "#c47f50"}
                </p>
              </div>
            </div>

            <div className="mt-6">
              <p className="text-sm text-muted-foreground">Your event logo:</p>
              <div className="mt-3 flex h-24 w-24 items-center justify-center overflow-hidden rounded-lg border border-dashed border-border-strong bg-surface text-center text-xs text-muted-foreground">
                {event.logoUrl ? (
                  // biome-ignore lint/performance/noImgElement: Organizer-uploaded logo URLs are dynamic event data.
                  <img
                    src={event.logoUrl}
                    alt={`${event.name} logo`}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  "No logo"
                )}
              </div>
            </div>

            <div className="mt-6">
              <p className="text-sm text-muted-foreground">
                Attendee portal preview:
              </p>
              <Link
                href={`/event/${event.id}/join`}
                className="mt-2 inline-flex break-all text-sm font-medium text-primary hover:underline"
              >
                dream.app/e/{event.id.slice(0, 8)}
              </Link>
            </div>

            <Button
              variant="outline"
              onClick={() => setEditOpen(true)}
              className="mt-7 flex w-full items-center justify-center gap-2 sm:w-auto"
            >
              <Palette size={14} />
              Edit Branding
            </Button>
          </div>
        </section>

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
              <div className="shrink-0 w-10 h-10 rounded-full bg-warning-bg border border-warning-bd flex items-center justify-center">
                <AlertTriangle size={18} className="text-warning-fg" />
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
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-sm bg-warning-fg text-primary-foreground text-sm font-semibold hover:opacity-90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Archive size={14} />
                {isArchiving ? "Archiving…" : "Archive Event"}
              </button>
            </div>
          </div>
        </Modal>

        {/* ── Analytics ──────────────────────────────────────────────────── */}
        <div id="analytics" className="mb-8 scroll-mt-24">
          <EventStatsGrid eventId={id} />
        </div>

        {/* ── Content Grid ───────────────────────────────────────────────── */}
        <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
          {/* Left Column */}
          <div className="min-w-0 space-y-6 lg:col-span-2">
            {/* About */}
            <section className="rounded-xl border border-border-strong bg-surface-2 p-4 sm:p-6">
              <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground mb-3">
                About this Event
              </h2>
              <p className="text-foreground leading-relaxed whitespace-pre-wrap">
                {event.description || "No description provided for this event."}
              </p>
            </section>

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

            {/* Activity Feed */}
            <EventActivityFeed eventId={id} />

            {/* Attendees Overview */}
            <section className="rounded-xl border border-border-strong bg-surface-2 p-4 sm:p-6">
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
            <div className="rounded-xl border border-border-strong bg-surface-2 p-4 sm:p-6">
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
                    {/* biome-ignore lint/performance/noImgElement: Organizer-uploaded cover URLs are dynamic event data. */}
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
                          className="h-4 w-4 shrink-0 rounded-full border border-border"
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
      </main>
    </div>
  );
}

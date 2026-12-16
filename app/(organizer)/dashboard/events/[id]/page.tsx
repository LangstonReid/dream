"use client";

/**
 * The Overview: the organizer's control room.
 *
 * What needs deciding comes first (match suggestions), the controls and health
 * numbers sit beside it, then the Event setup tiles, then the activity log
 * beside the organizer's own dashboard appearance.
 *
 * The Event setup editor saves Look and Words to the event. Its other sections
 * and the appearance panel are interface only for now: they are held in this
 * page's state and are not saved anywhere yet.
 */

import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import {
  notFound,
  useParams,
  useRouter,
  useSearchParams,
} from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import type { AISuggestion } from "@/app/api/events/[id]/admin/ai-suggestions/route";
import { UrlGatedCelebration } from "@/components/atoms/celebration";
import { BulkAcceptPanel } from "@/components/organisms/bulk-accept-panel/bulk-accept-panel";
import { EditEventModal } from "@/components/organisms/edit-event-modal/edit-event-modal";
import { EventSetupModal } from "@/components/organisms/event-setup/modal";
import { EventSetupTiles } from "@/components/organisms/event-setup/tiles";
import { MatchingRunPanel } from "@/components/organisms/matching-run-panel/matching-run-panel";
import { OrganizerAppearanceControls } from "@/components/organisms/organizer-appearance-controls";
import { ActivityCard } from "@/components/organisms/overview/activity-card";
import { ControlsCard } from "@/components/organisms/overview/controls-card";
import { SuggestionsCard } from "@/components/organisms/overview/suggestions-card";
import { eventClosed } from "@/lib/copy/event-closed";
import { eventSetup as setupCopy } from "@/lib/copy/event-setup";
import { useAttendees } from "@/lib/hooks/use-attendees";
import { useAuth } from "@/lib/hooks/use-auth";
import {
  useAiSuggestions,
  useCloseEvent,
  useDeleteEvent,
  useEvent,
  useEventActivity,
  useEventStats,
  useEventsByOrganizer,
} from "@/lib/hooks/use-events";
import { AppearanceProvider } from "@/lib/organizer/appearance";
import { applyCustomization } from "@/lib/organizer/customization";
import {
  loadPublished,
  publishSetup,
} from "@/lib/organizer/customization-client";
import {
  defaultSetup,
  type EventSetup,
  type SetupSection,
} from "@/lib/organizer/setup-defaults";
import { suggestedGivesFromEvent } from "@/lib/organizer/suggested-gives";
import { queryKeys } from "@/lib/query-keys";

async function postSuggestionDecision(
  eventId: string,
  decision: "accept" | "deny",
  suggestionId: string,
): Promise<void> {
  const res = await fetch(
    `/api/events/${eventId}/admin/ai-suggestions/${decision}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ suggestionId }),
    },
  );
  const json = (await res.json()) as { success: boolean; message?: string };
  if (!json.success) {
    throw new Error(json.message ?? "Could not save that decision.");
  }
}

function OverviewPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const { data: event, isLoading, isError } = useEvent(id);
  const { data: organizerEvents = [] } = useEventsByOrganizer(user?.id);
  const { data: attendees = [] } = useAttendees(id);
  const { data: stats } = useEventStats(id);
  const { data: activity = [], dataUpdatedAt } = useEventActivity(id);
  const { mutate: deleteEvent, isPending: isDeleting } = useDeleteEvent();
  const { mutate: closeEvent, isPending: isClosing } = useCloseEvent();

  const [editOpen, setEditOpen] = useState(false);
  const [setup, setSetup] = useState<EventSetup | null>(null);
  const [setupOpen, setSetupOpen] = useState(false);
  const [setupSection, setSetupSection] = useState<SetupSection>("details");
  // True when the saved customization could not be read. Saving then would
  // publish the defaults over it, so the editor refuses until a reload.
  const loadFailed = useRef(false);

  // The celebration is for a first published event, not every visit.
  const isFirstActiveEvent =
    organizerEvents.filter((e) => e.status === "active").length === 1 &&
    event?.status === "active";

  const suggestionsQuery = useAiSuggestions(id);
  const suggestions = suggestionsQuery.data ?? [];
  const loadingSuggestions = suggestionsQuery.isLoading;
  const loadSuggestions = useCallback(async (): Promise<void> => {
    await suggestionsQuery.refetch();
  }, [suggestionsQuery.refetch]);

  // Seed the setup from the event, then lay the published Look and Words over
  // it. The other sections are not stored yet, so they live in this page.
  useEffect(() => {
    if (!event || setup) return;
    let cancelled = false;
    const base = defaultSetup({
      name: event.name,
      slug: event.id,
      primary: event.accentColor,
      logoUrl: event.logoUrl,
      location: event.location,
      capacity: event.attendeeCap,
      description: event.description,
      hostName: event.hostName,
      suggestedGives: suggestedGivesFromEvent(event.suggestedGives),
    });
    void loadPublished(event.id).then((result) => {
      if (cancelled) return;
      loadFailed.current = result.status === "failed";
      setSetup(
        applyCustomization(
          base,
          result.status === "loaded" ? result.published : null,
        ),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [event, setup]);

  // Stripe sends the organizer back here with ?payment=success.
  useEffect(() => {
    if (searchParams.get("payment") === "success") {
      queryClient.invalidateQueries({ queryKey: queryKeys.events.detail(id) });
    }
  }, [id, searchParams, queryClient]);

  const health = useMemo(
    () => [
      { label: "Attendees", value: attendees.length.toLocaleString("en-US") },
      {
        label: "Dreams shared",
        value: (stats?.dreamsSubmitted ?? 0).toLocaleString("en-US"),
      },
      {
        label: "Gives shared",
        value: (stats?.givesOffered ?? 0).toLocaleString("en-US"),
      },
      {
        label: "Matches",
        value: (stats?.matchesCreated ?? 0).toLocaleString("en-US"),
      },
      {
        label: "Created",
        value: event?.createdAt
          ? new Date(event.createdAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })
          : "",
      },
    ],
    [attendees.length, stats, event?.createdAt],
  );

  function refreshCounts() {
    queryClient.invalidateQueries({ queryKey: queryKeys.events.detail(id) });
    queryClient.invalidateQueries({ queryKey: queryKeys.events.stats(id) });
    queryClient.invalidateQueries({
      queryKey: queryKeys.attendees.byEvent(id),
    });
    queryClient.invalidateQueries({
      queryKey: queryKeys.events.activity(id, "all"),
    });
  }

  function refreshAfterDecision() {
    queryClient.invalidateQueries({ queryKey: queryKeys.events.stats(id) });
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.matches(id) });
    queryClient.invalidateQueries({ queryKey: queryKeys.matches.byEvent(id) });
    if (user?.id) {
      queryClient.invalidateQueries({
        queryKey: queryKeys.events.organizerStats(user.id),
      });
    }
  }

  async function acceptSuggestion(suggestion: AISuggestion): Promise<void> {
    await postSuggestionDecision(id, "accept", suggestion.id);
    queryClient.setQueryData<AISuggestion[]>(
      queryKeys.events.aiSuggestions(id),
      (current) => (current ?? []).filter((s) => s.id !== suggestion.id),
    );
    refreshAfterDecision();
  }

  async function skipSuggestion(suggestion: AISuggestion): Promise<void> {
    await postSuggestionDecision(id, "deny", suggestion.id);
    queryClient.setQueryData<AISuggestion[]>(
      queryKeys.events.aiSuggestions(id),
      (current) => (current ?? []).filter((s) => s.id !== suggestion.id),
    );
    refreshAfterDecision();
  }

  if (isLoading || (event && !setup)) {
    return (
      <div className="min-h-screen bg-background">
        <div className="h-16 border-b border-border bg-surface" />
        <div className="mx-auto grid max-w-[1440px] gap-4 p-4 sm:p-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:p-8">
          {[0, 1, 2, 3].map((block) => (
            <div
              key={block}
              className="h-[300px] rounded-lg border border-border bg-surface motion-safe:animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (isError || !event) notFound();

  const inviteUrl = `${window.location.origin}/event/${event.id}/join`;
  const needsActivation =
    !event.paymentCompleted && event.status !== "archived";

  return (
    <div className="min-h-screen bg-background">
      <UrlGatedCelebration
        param="first"
        title={`${event.name} is live`}
        subtitle="Invite your attendees and let the matching engine do the work."
        alsoStrip={["payment"]}
        enabled={isFirstActiveEvent}
      />

      <main className="mx-auto max-w-[1440px] space-y-4 p-4 sm:p-6 lg:p-8">
        {needsActivation && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning-bd bg-warning-bg px-5 py-3.5">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-warning-fg">
              <AlertTriangle size={16} aria-hidden="true" />
              Payment is not completed. Activate this event before inviting
              attendees.
            </p>
            <Link
              href={`/dashboard/events/${event.id}/payment`}
              className="rounded-sm bg-primary px-3 py-1.5 text-[12px] font-bold text-primary-foreground transition hover:opacity-90"
            >
              Activate event
            </Link>
          </div>
        )}

        <BulkAcceptPanel eventId={id} />
        <MatchingRunPanel eventId={id} />

        {/* What needs deciding, and what to do about the event. */}
        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
          <div data-tour="suggestions" className="min-w-0">
            <SuggestionsCard
              eventId={id}
              suggestions={suggestions}
              loading={loadingSuggestions}
              onAccept={acceptSuggestion}
              onSkip={skipSuggestion}
              onRefresh={loadSuggestions}
            />
          </div>
          <ControlsCard
            eventId={id}
            eventName={event.name}
            inviteUrl={inviteUrl}
            health={health}
            updatedAt={new Date(dataUpdatedAt || Date.now()).toISOString()}
            canClose={event.status === "active"}
            onEdit={() => setEditOpen(true)}
            onRefresh={() => {
              refreshCounts();
              toast.success("Counts refreshed.");
            }}
            onCloseEvent={() =>
              closeEvent(id, {
                onSuccess: ({ message }) => toast.success(message),
                onError: (err) =>
                  toast.error(
                    err instanceof Error
                      ? err.message
                      : eventClosed.toast.failed,
                  ),
              })
            }
            onDelete={() =>
              deleteEvent(id, {
                onSuccess: () => router.push("/dashboard"),
                onError: () => toast.error("Could not delete this event."),
              })
            }
            isClosing={isClosing}
            isDeleting={isDeleting}
          />
        </div>

        {/* Everything the attendee will see. */}
        {setup && (
          <EventSetupTiles
            setup={setup}
            portalUrl={inviteUrl}
            justSaved={0}
            onOpen={(section) => {
              setSetupSection(section);
              setSetupOpen(true);
            }}
          />
        )}

        {/* What is happening, and how the organizer sees it. */}
        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
          <ActivityCard
            rows={activity}
            eventId={id}
            live
            onOpenMatch={() => router.push(`/dashboard/events/${id}/matches`)}
            onOpenAttendee={() =>
              router.push(`/dashboard/events/${id}/members`)
            }
            footer={
              <Link
                href={`/dashboard/events/${id}/activity`}
                className="text-[12px] font-semibold text-primary underline underline-offset-4"
              >
                View full log
              </Link>
            }
          />

          <section className="rounded-lg border border-border bg-surface p-5">
            <h2 className="text-[15px] font-bold text-heading">
              Your dashboard
            </h2>
            <p className="mt-0.5 text-[12px] leading-snug text-muted-foreground">
              Yours only. Attendees always see the event's own brand.
            </p>
            <div className="mt-4">
              <OrganizerAppearanceControls />
            </div>
          </section>
        </div>
      </main>

      {setup && (
        <EventSetupModal
          open={setupOpen}
          eventId={id}
          saved={setup}
          initialSection={setupSection}
          suggestionScores={suggestions.map((s) => s.helpfulnessScore)}
          onClose={() => setSetupOpen(false)}
          onSave={async (next) => {
            if (loadFailed.current)
              return { ok: false, message: setupCopy.save.not_loaded };
            const result = await publishSetup(id, next);
            if (result.ok) {
              setSetup(result.setup);
              void queryClient.invalidateQueries({
                queryKey: queryKeys.events.detail(id),
              });
            }
            return result;
          }}
        />
      )}

      <EditEventModal
        event={event}
        attendeeCount={attendees.length}
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
      />
    </div>
  );
}

export default function EventOverviewPage(): React.ReactElement {
  return (
    <AppearanceProvider>
      <OverviewPage />
    </AppearanceProvider>
  );
}

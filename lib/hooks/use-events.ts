"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import type { AISuggestion } from "@/app/api/events/[id]/admin/ai-suggestions/route";
import {
  type EventActivityItem,
  type EventStats,
  eventsApi,
  type OrganizerActivityItem,
  type OrganizerEventStatsMap,
} from "@/lib/api/events";
import { queryKeys } from "@/lib/query-keys";
import type {
  CreateEventInput,
  Event,
  UpdateEventInput,
} from "@/types/entities";

export type {
  EventStats,
  EventActivityItem,
  OrganizerActivityItem,
  OrganizerEventStatsMap,
};

// ─── Queries ──────────────────────────────────────────────────────────────────

export function useEvent(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.events.detail(id!),
    queryFn: () => eventsApi.getEvent(id!),
    enabled: !!id,
  });
}

export function useEventsByOrganizer(organizerId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.events.byOrganizer(organizerId!),
    queryFn: () => eventsApi.getEventsByOrganizer(organizerId!),
    enabled: !!organizerId,
  });
}

export function useEventsByTenant(tenantId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.events.byTenant(tenantId!),
    queryFn: () => eventsApi.getEventsByTenant(tenantId!),
    enabled: !!tenantId,
  });
}

// ─── Per-event analytics + activity feed (polled) ─────────────────────────────

const EVENT_POLL_INTERVAL_MS = 10_000;

export function useEventStats(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.events.stats(id!),
    queryFn: () => eventsApi.getEventStats(id!),
    enabled: !!id,
    refetchInterval: EVENT_POLL_INTERVAL_MS,
  });
}

/** People still under 3 matches after the latest run (FR-MAT-4). */
export function useNeedsManualMatch(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.events.needsManualMatch(id!),
    queryFn: () => eventsApi.getNeedsManualMatch(id!),
    enabled: !!id,
  });
}

/** Ready attendees and runs left, for the matching start button. */
export function useMatchingReadiness(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.events.matchingReadiness(id!),
    queryFn: () => eventsApi.getMatchingReadiness(id!),
    enabled: !!id,
    refetchInterval: EVENT_POLL_INTERVAL_MS,
  });
}

export function useEventDemographics(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.events.demographics(id!),
    queryFn: () => eventsApi.getEventDemographics(id!),
    enabled: !!id,
  });
}

export function useOrganizerEventStats(organizerId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.events.organizerStats(organizerId!),
    queryFn: () => eventsApi.getOrganizerEventStats(organizerId!),
    enabled: !!organizerId,
    refetchInterval: 15_000,
  });
}

export function useEventActivity(
  id: string | undefined,
  action: string = "all",
) {
  return useQuery({
    queryKey: queryKeys.events.activity(id!, action),
    queryFn: () => eventsApi.getEventActivity(id!, action),
    enabled: !!id,
    refetchInterval: EVENT_POLL_INTERVAL_MS,
  });
}

export function useOrganizerActivity(enabled: boolean = true) {
  return useQuery({
    queryKey: queryKeys.events.organizerActivity,
    queryFn: () => eventsApi.getOrganizerActivity(),
    enabled,
    refetchInterval: EVENT_POLL_INTERVAL_MS,
  });
}

/**
 * Match suggestions waiting on the organizer. Cached, so coming back to the
 * Overview shows them at once and refreshes in the background.
 */
export function useAiSuggestions(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.events.aiSuggestions(id!),
    queryFn: async (): Promise<AISuggestion[]> => {
      const res = await fetch(`/api/events/${id}/admin/ai-suggestions`);
      const json = (await res.json()) as {
        success: boolean;
        data?: AISuggestion[];
      };
      return json.success ? (json.data ?? []) : [];
    },
    enabled: !!id,
    staleTime: 30 * 1000,
  });
}

// ─── Mutations ────────────────────────────────────────────────────────────────

export function useCreateEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateEventInput) => eventsApi.createEvent(input),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.events.byOrganizer(variables.organizerId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
    },
  });
}

export function useUpdateEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateEventInput }) =>
      eventsApi.updateEvent({ id, input }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.events.detail(updated.id),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.events.byOrganizer(updated.organizerId),
      });
    },
  });
}

export function useActivateEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, intentId }: { id: string; intentId: string }) =>
      eventsApi.activateEvent(id, intentId),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.events.detail(updated.id),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.events.byOrganizer(updated.organizerId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
    },
  });
}

export function useCloseEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => eventsApi.closeEvent(id),
    onSuccess: ({ event }) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.events.detail(event.id),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.events.byOrganizer(event.organizerId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
    },
  });
}

export function useDeleteEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => eventsApi.deleteEvent(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
      queryClient.removeQueries({ queryKey: queryKeys.events.detail(id) });
    },
  });
}

// ─── Sidebar event selector (UI state + server state combined) ─────────────────

interface UseEventsReturn {
  events: Event[];
  loading: boolean;
  selectedEvent: Event | null;
  setSelectedEvent: (event: Event) => void;
}

/**
 * Convenience hook for the sidebar event selector.
 * Wraps useEventsByOrganizer and persists the selected event to sessionStorage.
 */
export function useEvents(organizerId: string | undefined): UseEventsReturn {
  const { data: events = [], isLoading } = useEventsByOrganizer(organizerId);

  const getInitialSelected = (): Event | null => {
    if (events.length === 0) return null;
    if (typeof window === "undefined") return events[0];
    const savedId = sessionStorage.getItem("selectedEventId");
    return events.find((e) => e.id === savedId) ?? events[0];
  };

  const [selectedEvent, setSelectedEventState] = useState<Event | null>(
    getInitialSelected,
  );

  // Sync selection when events load
  if (!selectedEvent && events.length > 0) {
    const savedId =
      typeof window !== "undefined"
        ? sessionStorage.getItem("selectedEventId")
        : null;
    const initial = events.find((e) => e.id === savedId) ?? events[0];
    setSelectedEventState(initial);
  }

  const setSelectedEvent = useCallback((event: Event) => {
    setSelectedEventState(event);
    if (typeof window !== "undefined") {
      sessionStorage.setItem("selectedEventId", event.id);
    }
  }, []);

  return { events, loading: isLoading, selectedEvent, setSelectedEvent };
}

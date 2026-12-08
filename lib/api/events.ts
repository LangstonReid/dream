import type { EventActivityItem } from "@/app/api/events/[id]/activity/route";
import type { NeedsManualMatch } from "@/app/api/events/[id]/admin/needs-manual-match/route";
import type { EventDemographics } from "@/app/api/events/[id]/demographics/route";
import type { EventStats } from "@/app/api/events/[id]/stats/route";
import type { OrganizerActivityItem } from "@/app/api/events/activity/route";
import type { OrganizerEventStatsMap } from "@/app/api/events/organizer-stats/route";
import type { RunAllowance } from "@/lib/ai-matching/run-allowance";
import { eventClosed } from "@/lib/copy/event-closed";
import type { ApiResponse } from "@/types";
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

async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  const json: ApiResponse<T> = await res.json();
  if (!json.success) throw new Error(json.message ?? "Request failed");
  return json.data as T;
}

export const eventsApi = {
  getEvent: (id: string) => apiFetch<Event>(`/api/events/${id}`),

  getEventsByOrganizer: (organizerId: string) =>
    apiFetch<Event[]>(`/api/events?organizerId=${organizerId}`),

  getEventsByTenant: (tenantId: string) =>
    apiFetch<Event[]>(`/api/events?tenantId=${tenantId}`),

  createEvent: (input: CreateEventInput) =>
    apiFetch<Event>("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),

  updateEvent: ({ id, input }: { id: string; input: UpdateEventInput }) =>
    apiFetch<Event>(`/api/events/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),

  deleteEvent: (id: string) =>
    apiFetch<null>(`/api/events/${id}`, { method: "DELETE" }),

  activateEvent: (id: string, intentId: string) =>
    apiFetch<Event>(`/api/events/${id}/activate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ intentId }),
    }),

  getEventStats: (id: string) =>
    apiFetch<EventStats>(`/api/events/${id}/stats`),

  getNeedsManualMatch: (id: string) =>
    apiFetch<NeedsManualMatch[]>(`/api/events/${id}/admin/needs-manual-match`),

  getMatchingReadiness: (id: string) =>
    apiFetch<RunAllowance>(`/api/events/${id}/matching-readiness`),

  getEventDemographics: (id: string) =>
    apiFetch<EventDemographics>(`/api/events/${id}/demographics`),

  getOrganizerEventStats: (organizerId: string) =>
    apiFetch<OrganizerEventStatsMap>(
      `/api/events/organizer-stats?organizerId=${organizerId}`,
    ),

  getEventActivity: (id: string, action?: string) => {
    const qs =
      action && action !== "all" ? `?action=${encodeURIComponent(action)}` : "";
    return apiFetch<EventActivityItem[]>(`/api/events/${id}/activity${qs}`);
  },

  getOrganizerActivity: () =>
    apiFetch<OrganizerActivityItem[]>(`/api/events/activity`),

  closeEvent: async (id: string) => {
    const res = await fetch(`/api/events/${id}/close`, { method: "POST" });
    const json = (await res.json()) as ApiResponse<Event>;
    if (!json.success || !json.data) {
      throw new Error(json.message ?? eventClosed.toast.failed);
    }
    return {
      event: json.data,
      message: json.message ?? eventClosed.toast.closed,
    };
  },

  createPaymentIntent: (eventId: string) =>
    apiFetch<{ clientSecret: string }>("/api/stripe/create-payment-intent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId }),
    }),

  validateCoupon: ({ code, eventId }: { code: string; eventId: string }) =>
    apiFetch<{ activated: boolean }>("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, eventId }),
    }),
};

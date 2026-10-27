import type { AttendeeDetail } from "@/app/api/events/[id]/attendees/[attendeeId]/route";
import type { ApiResponse } from "@/types";
import type { Attendee } from "@/types/entities";

async function apiFetch<T>(
  url: string,
  options?: RequestInit,
): Promise<{ data: T | null; message?: string }> {
  const res = await fetch(url, options);
  const json: ApiResponse<T> = await res.json();
  if (!json.success && res.status !== 207)
    throw new Error(json.message ?? "Request failed");
  return { data: json.data, message: json.message };
}

export const attendeesApi = {
  getByEvent: (eventId: string) =>
    apiFetch<Attendee[]>(`/api/events/${eventId}/attendees`),

  getDetail: (eventId: string, attendeeId: string) =>
    apiFetch<AttendeeDetail>(`/api/events/${eventId}/attendees/${attendeeId}`),

  add: (eventId: string, input: { name: string; email: string }) =>
    apiFetch<Attendee>(`/api/events/${eventId}/attendees`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),

  resend: (eventId: string, attendeeId: string) =>
    apiFetch<Attendee>(
      `/api/events/${eventId}/attendees/${attendeeId}/resend`,
      {
        method: "POST",
      },
    ),

  remove: (eventId: string, attendeeId: string) =>
    apiFetch<null>(`/api/events/${eventId}/attendees/${attendeeId}`, {
      method: "DELETE",
    }),

  bulkAdd: (eventId: string, attendees: { name: string; email: string }[]) =>
    apiFetch<{ added: number; skipped: number; total: number }>(
      `/api/events/${eventId}/attendees/bulk`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attendees }),
      },
    ),
};

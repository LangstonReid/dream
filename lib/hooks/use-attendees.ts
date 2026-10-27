"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { attendeesApi } from "@/lib/api/attendees";
import { queryKeys } from "@/lib/query-keys";

export function useAttendees(eventId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.attendees.byEvent(eventId!),
    queryFn: () => attendeesApi.getByEvent(eventId!),
    enabled: !!eventId,
    select: (res) => res.data ?? [],
  });
}

/** One attendee with their profile, dreams and gives. Fetched when opened. */
export function useAttendeeDetail(
  eventId: string | undefined,
  attendeeId: string | null,
) {
  return useQuery({
    queryKey: queryKeys.attendees.detail(eventId!, attendeeId!),
    queryFn: () => attendeesApi.getDetail(eventId!, attendeeId!),
    enabled: !!eventId && !!attendeeId,
    select: (res) => res.data,
  });
}

export function useAddAttendee(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; email: string }) =>
      attendeesApi.add(eventId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.attendees.byEvent(eventId),
      });
    },
  });
}

export function useResendInvite(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (attendeeId: string) =>
      attendeesApi.resend(eventId, attendeeId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.attendees.byEvent(eventId),
      });
    },
  });
}

export function useDeleteAttendee(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (attendeeId: string) =>
      attendeesApi.remove(eventId, attendeeId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.attendees.byEvent(eventId),
      });
    },
  });
}

export function useBulkInvite(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (attendees: { name: string; email: string }[]) =>
      attendeesApi.bulkAdd(eventId, attendees),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.attendees.byEvent(eventId),
      });
    },
  });
}

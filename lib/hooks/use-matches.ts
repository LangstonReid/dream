"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { matchesApi } from "@/lib/api/matches";
import { queryKeys } from "@/lib/query-keys";
import type { CreateMatchInput, MatchStatus } from "@/types/entities";

// ─── Queries ──────────────────────────────────────────────────────────────────

export function useMatch(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.matches.detail(id!),
    queryFn: () => matchesApi.getMatch(id!),
    enabled: !!id,
  });
}

export function useMatchesByEvent(eventId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.matches.byEvent(eventId!),
    queryFn: () => matchesApi.getMatchesByEvent(eventId!),
    enabled: !!eventId,
  });
}

export function useMatchesByUser(userId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.matches.byUser(userId!),
    queryFn: () => matchesApi.getMatchesByUser(userId!),
    enabled: !!userId,
  });
}

// ─── Mutations ────────────────────────────────────────────────────────────────

export function useCreateMatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateMatchInput) => matchesApi.createMatch(input),
    onSuccess: (created) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.matches.byEvent(created.eventId),
      });
    },
  });
}

export function useUpdateMatchStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: MatchStatus }) =>
      matchesApi.updateMatchStatus({ id, status }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.matches.detail(updated.id),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.matches.byEvent(updated.eventId),
      });
    },
  });
}

export function useDeleteMatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => matchesApi.deleteMatch(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.matches.all });
    },
  });
}

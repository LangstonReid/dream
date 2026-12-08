"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { givesApi } from "@/lib/api/gives";
import { queryKeys } from "@/lib/query-keys";
import type { CreateGiveInput, UpdateGiveInput } from "@/types/entities";

// ─── Queries ──────────────────────────────────────────────────────────────────

export function useGive(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.gives.detail(id!),
    queryFn: () => givesApi.getGive(id!),
    enabled: !!id,
  });
}

export function useGivesByEvent(eventId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.gives.byEvent(eventId!),
    queryFn: () => givesApi.getGivesByEvent(eventId!),
    enabled: !!eventId,
  });
}

export function useGivesByUser(userId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.gives.byUser(userId!),
    queryFn: () => givesApi.getGivesByUser(userId!),
    enabled: !!userId,
  });
}

// ─── Mutations ────────────────────────────────────────────────────────────────

export function useCreateGive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateGiveInput) => givesApi.createGive(input),
    onSuccess: (created) => {
      if (created.eventId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.gives.byEvent(created.eventId),
        });
      }
      if (created.userId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.gives.byUser(created.userId),
        });
      }
    },
  });
}

export function useUpdateGive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateGiveInput }) =>
      givesApi.updateGive({ id, input }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.gives.detail(updated.id),
      });
      if (updated.eventId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.gives.byEvent(updated.eventId),
        });
      }
    },
  });
}

export function useDeleteGive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => givesApi.deleteGive(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.gives.all });
    },
  });
}

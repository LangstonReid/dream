"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { dreamsApi } from "@/lib/api/dreams";
import { queryKeys } from "@/lib/query-keys";
import type { CreateDreamInput, UpdateDreamInput } from "@/types/entities";

// ─── Queries ──────────────────────────────────────────────────────────────────

export function useDream(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.dreams.detail(id!),
    queryFn: () => dreamsApi.getDream(id!),
    enabled: !!id,
  });
}

export function useDreamsByEvent(eventId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.dreams.byEvent(eventId!),
    queryFn: () => dreamsApi.getDreamsByEvent(eventId!),
    enabled: !!eventId,
  });
}

export function useDreamsByUser(userId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.dreams.byUser(userId!),
    queryFn: () => dreamsApi.getDreamsByUser(userId!),
    enabled: !!userId,
  });
}

// ─── Mutations ────────────────────────────────────────────────────────────────

export function useCreateDream() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateDreamInput) => dreamsApi.createDream(input),
    onSuccess: (created) => {
      if (created.eventId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.dreams.byEvent(created.eventId),
        });
      }
      if (created.userId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.dreams.byUser(created.userId),
        });
      }
    },
  });
}

export function useUpdateDream() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateDreamInput }) =>
      dreamsApi.updateDream({ id, input }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.dreams.detail(updated.id),
      });
      if (updated.eventId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.dreams.byEvent(updated.eventId),
        });
      }
    },
  });
}

export function useDeleteDream() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => dreamsApi.deleteDream(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.dreams.all });
    },
  });
}

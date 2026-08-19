"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AdminActivityItem } from "@/app/api/admin/activity/route";
import type {
  MatchEmailStatus,
  MatchEmailStatusMap,
} from "@/app/api/events/[id]/admin/matches/email-statuses/route";
import { queryKeys } from "@/lib/query-keys";
import type {
  ManualMatchBatchResult,
  ManualMatchingData,
} from "@/lib/services";
import type { ApiResponse } from "@/types";
import type { AttendeeWithDetails, Match, MatchStatus } from "@/types/entities";

export type { MatchEmailStatus, MatchEmailStatusMap, AdminActivityItem };

const ADMIN_POLL_INTERVAL_MS = 10_000;

// ─── Super-admin global stats ─────────────────────────────────────────────────

interface AdminStatsResponse {
  totalUsers: number;
  activeEvents: number;
  totalMatches: number;
  totalAttendees: number;
  recentUsers: {
    id: string;
    name: string | null;
    email: string;
    userRole: string;
    createdAt: string;
  }[];
  recentEvents: {
    id: string;
    name: string;
    status: string;
    attendeeCount: number;
    createdAt: string;
  }[];
}

export function useAdminStats(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.admin.stats,
    queryFn: async (): Promise<AdminStatsResponse> => {
      const res = await fetch("/api/admin/stats");
      const json = (await res.json()) as ApiResponse<AdminStatsResponse>;
      if (!json.success || !json.data) {
        throw new Error(json.message ?? "Could not load stats.");
      }
      return json.data;
    },
    enabled,
    refetchInterval: ADMIN_POLL_INTERVAL_MS,
  });
}

// ─── Super-admin global activity feed ─────────────────────────────────────────

export function useAdminActivity(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.admin.activity,
    queryFn: async (): Promise<AdminActivityItem[]> => {
      const res = await fetch("/api/admin/activity");
      const json = (await res.json()) as ApiResponse<AdminActivityItem[]>;
      if (!json.success) {
        throw new Error(json.message ?? "Could not load activity.");
      }
      return json.data ?? [];
    },
    enabled,
    refetchInterval: ADMIN_POLL_INTERVAL_MS,
  });
}

// ─── Admin Attendees (with dreams + gives) ────────────────────────────────────

export function useAdminAttendees(eventId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.admin.attendees(eventId ?? ""),
    queryFn: async (): Promise<AttendeeWithDetails[]> => {
      const res = await fetch(`/api/events/${eventId}/admin/attendees`);
      const json = (await res.json()) as ApiResponse<AttendeeWithDetails[]>;
      if (!json.success)
        throw new Error(json.message ?? "Failed to fetch attendees");
      return json.data ?? [];
    },
    enabled: !!eventId,
  });
}

// ─── Admin Matches (attendee matches for an event) ────────────────────────────

export function useAdminMatches(eventId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.admin.matches(eventId ?? ""),
    queryFn: async (): Promise<Match[]> => {
      const res = await fetch(`/api/matches?eventId=${eventId}`);
      const json = (await res.json()) as ApiResponse<Match[]>;
      if (!json.success)
        throw new Error(json.message ?? "Failed to fetch matches");
      // Filter to attendee-based matches only
      return (json.data ?? []).filter((m) => m.attendeeAId !== null);
    },
    enabled: !!eventId,
  });
}

// ─── Create Attendee Match ────────────────────────────────────────────────────

interface CreateAttendeeMatchBody {
  giveId: string;
  dreamId: string;
}

// ─── Update Admin Match Status ────────────────────────────────────────────────

export function useUpdateAdminMatch(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      matchId,
      status,
    }: {
      matchId: string;
      status: MatchStatus;
    }): Promise<Match> => {
      const res = await fetch(
        `/api/events/${eventId}/admin/matches/${matchId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        },
      );
      const json = (await res.json()) as ApiResponse<Match>;
      if (!json.success || !json.data)
        throw new Error(json.message ?? "Failed to update match");
      return json.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.matches(eventId),
      });
    },
  });
}

// ─── Notify Admin Match ───────────────────────────────────────────────────────

export function useNotifyAdminMatch(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      matchId: string,
    ): Promise<{ match: Match; message: string }> => {
      const res = await fetch(
        `/api/events/${eventId}/admin/matches/${matchId}/notify`,
        {
          method: "POST",
        },
      );
      const json = (await res.json()) as ApiResponse<Match>;
      if (!json.success || !json.data) {
        throw new Error(json.message ?? "Failed to send notification");
      }
      return {
        match: json.data,
        message: json.message ?? "Notification sent.",
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.matches(eventId),
      });
    },
  });
}

// ─── Delete Admin Match ───────────────────────────────────────────────────────

export function useDeleteAdminMatch(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (matchId: string): Promise<Match> => {
      const res = await fetch(
        `/api/events/${eventId}/admin/matches/${matchId}`,
        {
          method: "DELETE",
        },
      );
      const json = (await res.json()) as ApiResponse<Match>;
      if (!json.success || !json.data)
        throw new Error(json.message ?? "Failed to delete match");
      return json.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.matches(eventId),
      });
    },
  });
}

// ─── Create Attendee Match ────────────────────────────────────────────────────

export function useCreateAttendeeMatch(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateAttendeeMatchBody): Promise<Match> => {
      const res = await fetch(`/api/events/${eventId}/admin/matches`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const json = (await res.json()) as ApiResponse<Match>;
      if (!json.success || !json.data)
        throw new Error(json.message ?? "Failed to create match");
      return json.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.matches(eventId),
      });
    },
  });
}

// ─── Manual Matching Data (full Dream/Give board payload) ─────────────────────

export function useManualMatchingData(eventId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.admin.manualMatchingData(eventId ?? ""),
    queryFn: async (): Promise<ManualMatchingData> => {
      const res = await fetch(
        `/api/events/${eventId}/admin/manual-matching-data`,
      );
      const json = (await res.json()) as ApiResponse<ManualMatchingData>;
      if (!json.success || !json.data) {
        throw new Error(json.message ?? "Failed to load manual matching data.");
      }
      return json.data;
    },
    enabled: !!eventId,
  });
}

// ─── Batch Create Manual Matches ──────────────────────────────────────────────

export function useCreateManualMatchBatch(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      pairs: Array<{ dreamId: string; giveId: string }>,
    ): Promise<ManualMatchBatchResult> => {
      const res = await fetch(
        `/api/events/${eventId}/admin/manual-matches/batch`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pairs }),
        },
      );
      const json = (await res.json()) as ApiResponse<ManualMatchBatchResult>;
      if (!json.success || !json.data) {
        throw new Error(json.message ?? "Failed to create manual matches.");
      }
      return json.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.matches(eventId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.matchEmailStatuses(eventId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.manualMatchingData(eventId),
      });
    },
  });
}

// ─── Match Email Statuses (per-match latest log entry) ────────────────────────

export function useAdminMatchEmailStatuses(eventId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.admin.matchEmailStatuses(eventId ?? ""),
    queryFn: async (): Promise<MatchEmailStatusMap> => {
      const res = await fetch(
        `/api/events/${eventId}/admin/matches/email-statuses`,
      );
      const json = (await res.json()) as ApiResponse<MatchEmailStatusMap>;
      if (!json.success) {
        throw new Error(json.message ?? "Failed to fetch email statuses");
      }
      return json.data ?? {};
    },
    enabled: !!eventId,
  });
}

// ─── Resend Failed Match Email ────────────────────────────────────────────────

export function useResendMatchEmail(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      matchId: string,
    ): Promise<{ emailType: string; message: string }> => {
      const res = await fetch(
        `/api/events/${eventId}/admin/matches/${matchId}/resend-email`,
        { method: "POST" },
      );
      const json = (await res.json()) as ApiResponse<{ emailType: string }>;
      if (!json.success || !json.data) {
        throw new Error(
          json.message ?? "Email resend failed. Please try again later.",
        );
      }
      return {
        emailType: json.data.emailType,
        message: json.message ?? "Email resent successfully.",
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.matchEmailStatuses(eventId),
      });
    },
  });
}

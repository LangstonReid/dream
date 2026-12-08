import type { SupabaseClient } from "@supabase/supabase-js";

import type { DbEmailLog } from "@/types/database";
import {
  type EmailLog,
  type LogEmailInput,
  toEmailLog,
} from "@/types/entities";

import type { ServiceResult } from "./users.service";

export const emailLogService = {
  async logEmail(
    supabase: SupabaseClient,
    input: LogEmailInput,
  ): Promise<ServiceResult<EmailLog>> {
    if (!input.userId && !input.attendeeId) {
      return {
        data: null,
        error: "logEmail requires either userId or attendeeId",
      };
    }
    const { data, error } = await supabase
      .from("email_log")
      .insert({
        user_id: input.userId ?? null,
        attendee_id: input.attendeeId ?? null,
        event_id: input.eventId ?? null,
        match_id: input.matchId ?? null,
        dedupe_key: input.dedupeKey ?? null,
        email_type: input.emailType,
        sent_at: new Date().toISOString(),
        status: input.status,
        provider_message_id: input.providerMessageId ?? null,
        error: input.error ?? null,
        to_email: input.toEmail ?? null,
        attempts: input.attempts ?? null,
        error_code: input.errorCode ?? null,
      })
      .select()
      .single<DbEmailLog>();

    if (error) return { data: null, error: error.message };
    return { data: toEmailLog(data), error: null };
  },

  async getEmailLogByUser(
    supabase: SupabaseClient,
    userId: string,
  ): Promise<ServiceResult<EmailLog[]>> {
    const { data, error } = await supabase
      .from("email_log")
      .select("*")
      .eq("user_id", userId)
      .order("sent_at", { ascending: false })
      .returns<DbEmailLog[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toEmailLog), error: null };
  },

  async getEmailLogByMatch(
    supabase: SupabaseClient,
    matchId: string,
  ): Promise<ServiceResult<EmailLog[]>> {
    const { data, error } = await supabase
      .from("email_log")
      .select("*")
      .eq("match_id", matchId)
      .order("sent_at", { ascending: false })
      .returns<DbEmailLog[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toEmailLog), error: null };
  },
};

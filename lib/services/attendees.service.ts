import type { SupabaseClient } from "@supabase/supabase-js";

import { fetchAllRows } from "@/lib/supabase/fetch-all";
import type { DbAttendee, DbAttendeeProfile } from "@/types/database";
import {
  type Attendee,
  type AttendeeProfile,
  type CreateAttendeeInput,
  toAttendee,
  toAttendeeProfile,
} from "@/types/entities";

import type { ServiceResult } from "./users.service";

const TOKEN_EXPIRY_MS = 12 * 60 * 60 * 1000; // 12 hours

export const attendeesService = {
  async getAttendeesByEvent(
    supabase: SupabaseClient,
    eventId: string,
  ): Promise<ServiceResult<Attendee[]>> {
    const { data, error } = await fetchAllRows<DbAttendee>((from, to) =>
      supabase
        .from("event_attendees")
        .select("*")
        .eq("event_id", eventId)
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to)
        .returns<DbAttendee[]>(),
    );

    if (error) return { data: null, error };

    const { data: profileRows, error: profileError } = data.length
      ? await fetchAllRows<
          Pick<DbAttendeeProfile, "attendee_id" | "photo_url">
        >((from, to) =>
          supabase
            .from("attendee_profiles")
            .select("attendee_id, photo_url")
            .eq("event_id", eventId)
            .order("id")
            .range(from, to)
            .returns<
              Array<Pick<DbAttendeeProfile, "attendee_id" | "photo_url">>
            >(),
        )
      : { data: [], error: null };

    if (profileError) return { data: null, error: profileError };

    const photoUrlByAttendeeId = new Map(
      profileRows.map((profile) => [profile.attendee_id, profile.photo_url]),
    );

    return {
      data: data.map((attendee) => ({
        ...toAttendee(attendee),
        photoUrl: photoUrlByAttendeeId.get(attendee.id) ?? null,
      })),
      error: null,
    };
  },

  async addAttendee(
    supabase: SupabaseClient,
    input: CreateAttendeeInput,
  ): Promise<ServiceResult<Attendee>> {
    const token = crypto.randomUUID();
    const tokenExpiresAt = new Date(Date.now() + TOKEN_EXPIRY_MS).toISOString();

    const { data, error } = await supabase
      .from("event_attendees")
      .insert({
        event_id: input.eventId,
        tenant_id: input.tenantId,
        name: input.name,
        email: input.email,
        token,
        token_expires_at: tokenExpiresAt,
      })
      .select()
      .single<DbAttendee>();

    if (error) return { data: null, error: error.message };
    return { data: toAttendee(data), error: null };
  },

  async resendInvite(
    supabase: SupabaseClient,
    attendeeId: string,
    eventId: string,
  ): Promise<ServiceResult<Attendee>> {
    // Fetch the attendee first to check onboarding status
    const { data: existing, error: fetchError } = await supabase
      .from("event_attendees")
      .select("*")
      .eq("id", attendeeId)
      .eq("event_id", eventId)
      .single<DbAttendee>();

    if (fetchError || !existing) {
      return { data: null, error: "Attendee not found." };
    }

    if (existing.onboarding_completed) {
      return {
        data: null,
        error: "This attendee has already completed onboarding.",
      };
    }

    const token = crypto.randomUUID();
    const tokenExpiresAt = new Date(Date.now() + TOKEN_EXPIRY_MS).toISOString();

    const { data, error } = await supabase
      .from("event_attendees")
      .update({ token, token_expires_at: tokenExpiresAt })
      .eq("id", attendeeId)
      .eq("event_id", eventId)
      .select()
      .single<DbAttendee>();

    if (error) return { data: null, error: error.message };
    return { data: toAttendee(data), error: null };
  },

  async deleteAttendee(
    supabase: SupabaseClient,
    id: string,
  ): Promise<ServiceResult<null>> {
    const { error } = await supabase
      .from("event_attendees")
      .delete()
      .eq("id", id);

    if (error) return { data: null, error: error.message };
    return { data: null, error: null };
  },

  async updateAttendeeProfile(
    supabase: SupabaseClient,
    attendeeId: string,
    patch: Partial<{
      full_name: string;
      occupation: string;
      personal_link: string | null;
      photo_url: string;
      one_liner: string | null;
      phone: string | null;
    }>,
  ): Promise<ServiceResult<AttendeeProfile>> {
    const { data, error } = await supabase
      .from("attendee_profiles")
      .update(patch)
      .eq("attendee_id", attendeeId)
      .select()
      .single<DbAttendeeProfile>();

    if (error) return { data: null, error: error.message };
    return { data: toAttendeeProfile(data), error: null };
  },
};

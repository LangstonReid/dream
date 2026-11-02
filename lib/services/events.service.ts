import type { SupabaseClient } from "@supabase/supabase-js";

import type { DbEvent } from "@/types/database";
import {
  type CreateEventInput,
  type Event,
  toEvent,
  type UpdateEventInput,
} from "@/types/entities";

import type { ServiceResult } from "./users.service";

export const eventsService = {
  async getEvent(
    supabase: SupabaseClient,
    id: string,
  ): Promise<ServiceResult<Event>> {
    const { data, error } = await supabase
      .from("events")
      .select("*")
      .eq("id", id)
      .single<DbEvent>();

    if (error) return { data: null, error: error.message };
    return { data: toEvent(data), error: null };
  },

  async getEventsByTenant(
    supabase: SupabaseClient,
    tenantId: string,
  ): Promise<ServiceResult<Event[]>> {
    const { data, error } = await supabase
      .from("events")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .returns<DbEvent[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toEvent), error: null };
  },

  async getEventsByOrganizer(
    supabase: SupabaseClient,
    organizerId: string,
  ): Promise<ServiceResult<Event[]>> {
    type RawEventWithCount = DbEvent & {
      event_attendees?: Array<{ count: number }>;
    };

    // An organizer sees their organization's events (SRS FR-ORG-2). If they
    // have no membership row yet, fall back to the events they created.
    const { data: membership } = await supabase
      .from("organization_members")
      .select("organization_id")
      .eq("user_id", organizerId)
      .maybeSingle<{ organization_id: string }>();

    const base = supabase.from("events").select("*, event_attendees(count)");
    const scoped = membership
      ? base.eq("organization_id", membership.organization_id)
      : base.eq("organizer_id", organizerId);

    const { data, error } = await scoped
      .order("created_at", { ascending: false })
      .returns<RawEventWithCount[]>();

    if (error) return { data: null, error: error.message };
    return {
      data: data.map((row) => ({
        ...toEvent(row),
        attendeeCount: row.event_attendees?.[0]?.count ?? 0,
      })),
      error: null,
    };
  },

  async createEvent(
    supabase: SupabaseClient,
    input: CreateEventInput,
  ): Promise<ServiceResult<Event>> {
    const { data, error } = await supabase
      .from("events")
      .insert({
        tenant_id: input.tenantId,
        organizer_id: input.organizerId,
        name: input.name,
        description: input.description ?? null,
        category: input.category ?? null,
        attendee_cap: input.attendeeCap ?? null,
        status: "draft",
        host_name: input.hostName ?? null,
        sender_name: input.senderName ?? null,
        reply_to: input.replyTo ?? null,
        cover_image_url: input.coverImageUrl ?? null,
        logo_url: input.logoUrl ?? null,
        accent_color: input.accentColor ?? null,
        event_date: input.eventDate ?? null,
        location: input.location ?? null,
        match_delivery_timing: input.matchDeliveryTiming ?? "before_during",
        match_timing_preference: input.matchTimingPreference ?? null,
        onboarding_headline: input.onboardingHeadline ?? null,
      })
      .select()
      .single<DbEvent>();

    if (error) return { data: null, error: error.message };
    return { data: toEvent(data), error: null };
  },

  async updateEvent(
    supabase: SupabaseClient,
    id: string,
    input: UpdateEventInput,
  ): Promise<ServiceResult<Event>> {
    const { data, error } = await supabase
      .from("events")
      .update({
        ...(input.name !== undefined && { name: input.name }),
        ...(input.description !== undefined && {
          description: input.description,
        }),
        ...(input.category !== undefined && { category: input.category }),
        ...(input.attendeeCap !== undefined && {
          attendee_cap: input.attendeeCap,
        }),
        ...(input.hostName !== undefined && { host_name: input.hostName }),
        ...(input.senderName !== undefined && {
          sender_name: input.senderName,
        }),
        ...(input.replyTo !== undefined && { reply_to: input.replyTo }),
        ...(input.coverImageUrl !== undefined && {
          cover_image_url: input.coverImageUrl,
        }),
        ...(input.logoUrl !== undefined && {
          logo_url: input.logoUrl,
        }),
        ...(input.accentColor !== undefined && {
          accent_color: input.accentColor,
        }),
        ...(input.eventDate !== undefined && { event_date: input.eventDate }),
        ...(input.location !== undefined && { location: input.location }),
        ...(input.matchDeliveryTiming !== undefined && {
          match_delivery_timing: input.matchDeliveryTiming,
        }),
        ...(input.matchingMode !== undefined && {
          matching_mode: input.matchingMode,
        }),
        ...(input.onboardingHeadline !== undefined && {
          onboarding_headline: input.onboardingHeadline,
        }),
      })
      .eq("id", id)
      .select()
      .single<DbEvent>();

    if (error) return { data: null, error: error.message };
    return { data: toEvent(data), error: null };
  },

  async deleteEvent(
    supabase: SupabaseClient,
    id: string,
  ): Promise<ServiceResult<null>> {
    const { error } = await supabase.from("events").delete().eq("id", id);
    if (error) return { data: null, error: error.message };
    return { data: null, error: null };
  },

  async activateEvent(
    supabase: SupabaseClient,
    id: string,
  ): Promise<ServiceResult<Event>> {
    const { data, error } = await supabase
      .from("events")
      .update({ status: "active", payment_completed: true })
      .eq("id", id)
      .select()
      .single<DbEvent>();

    if (error) return { data: null, error: error.message };
    return { data: toEvent(data), error: null };
  },

  async archiveEvent(
    supabase: SupabaseClient,
    id: string,
  ): Promise<ServiceResult<Event>> {
    const { data, error } = await supabase
      .from("events")
      .update({ status: "archived" })
      .eq("id", id)
      .select()
      .single<DbEvent>();

    if (error) return { data: null, error: error.message };
    return { data: toEvent(data), error: null };
  },

  async storePaymentIntentId(
    supabase: SupabaseClient,
    id: string,
    paymentIntentId: string,
  ): Promise<ServiceResult<null>> {
    const { error } = await supabase
      .from("events")
      .update({ stripe_payment_intent_id: paymentIntentId })
      .eq("id", id);
    if (error) return { data: null, error: error.message };
    return { data: null, error: null };
  },
};

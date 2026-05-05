import type { SupabaseClient } from "@supabase/supabase-js";

import type { DbGive } from "@/types/database";
import {
  toGive,
  type Give,
  type CreateGiveInput,
  type UpdateGiveInput,
} from "@/types/entities";

import type { ServiceResult } from "./users.service";

export const givesService = {
  async getGive(
    supabase: SupabaseClient,
    id: string,
  ): Promise<ServiceResult<Give>> {
    const { data, error } = await supabase
      .from("gives")
      .select("*")
      .eq("id", id)
      .single<DbGive>();

    if (error) return { data: null, error: error.message };
    return { data: toGive(data), error: null };
  },

  async getGivesByEvent(
    supabase: SupabaseClient,
    eventId: string,
  ): Promise<ServiceResult<Give[]>> {
    const { data, error } = await supabase
      .from("gives")
      .select("*")
      .eq("event_id", eventId)
      .order("created_at", { ascending: false })
      .returns<DbGive[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toGive), error: null };
  },

  async getGivesByUser(
    supabase: SupabaseClient,
    userId: string,
    eventId?: string,
  ): Promise<ServiceResult<Give[]>> {
    let query = supabase.from("gives").select("*").eq("user_id", userId);
    if (eventId) query = query.eq("event_id", eventId);
    const { data, error } = await query
      .order("created_at", { ascending: false })
      .returns<DbGive[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toGive), error: null };
  },

  async createGive(
    supabase: SupabaseClient,
    input: CreateGiveInput,
  ): Promise<ServiceResult<Give>> {
    const { data, error } = await supabase
      .from("gives")
      .insert({
        user_id: input.userId,
        event_id: input.eventId,
        tenant_id: input.tenantId,
        description: input.description,
        category: input.category ?? null,
        tags: input.tags ?? [],
      })
      .select()
      .single<DbGive>();

    if (error) return { data: null, error: error.message };
    return { data: toGive(data), error: null };
  },

  async updateGive(
    supabase: SupabaseClient,
    id: string,
    input: UpdateGiveInput,
  ): Promise<ServiceResult<Give>> {
    const { data, error } = await supabase
      .from("gives")
      .update({
        ...(input.description !== undefined && {
          description: input.description,
        }),
        ...(input.category !== undefined && { category: input.category }),
        ...(input.tags !== undefined && { tags: input.tags }),
      })
      .eq("id", id)
      .select()
      .single<DbGive>();

    if (error) return { data: null, error: error.message };
    return { data: toGive(data), error: null };
  },

  async deleteGive(
    supabase: SupabaseClient,
    id: string,
  ): Promise<ServiceResult<null>> {
    const { error } = await supabase.from("gives").delete().eq("id", id);
    if (error) return { data: null, error: error.message };
    return { data: null, error: null };
  },
};

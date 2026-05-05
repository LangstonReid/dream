import type { SupabaseClient } from "@supabase/supabase-js";

import type { DbDream } from "@/types/database";
import {
  toDream,
  type Dream,
  type CreateDreamInput,
  type UpdateDreamInput,
} from "@/types/entities";

import type { ServiceResult } from "./users.service";

export const dreamsService = {
  async getDream(
    supabase: SupabaseClient,
    id: string,
  ): Promise<ServiceResult<Dream>> {
    const { data, error } = await supabase
      .from("dreams")
      .select("*")
      .eq("id", id)
      .single<DbDream>();

    if (error) return { data: null, error: error.message };
    return { data: toDream(data), error: null };
  },

  async getDreamsByEvent(
    supabase: SupabaseClient,
    eventId: string,
  ): Promise<ServiceResult<Dream[]>> {
    const { data, error } = await supabase
      .from("dreams")
      .select("*")
      .eq("event_id", eventId)
      .order("created_at", { ascending: false })
      .returns<DbDream[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toDream), error: null };
  },

  async getDreamsByUser(
    supabase: SupabaseClient,
    userId: string,
    eventId?: string,
  ): Promise<ServiceResult<Dream[]>> {
    let query = supabase.from("dreams").select("*").eq("user_id", userId);
    if (eventId) query = query.eq("event_id", eventId);
    const { data, error } = await query
      .order("created_at", { ascending: false })
      .returns<DbDream[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toDream), error: null };
  },

  async createDream(
    supabase: SupabaseClient,
    input: CreateDreamInput,
  ): Promise<ServiceResult<Dream>> {
    const { data, error } = await supabase
      .from("dreams")
      .insert({
        user_id: input.userId,
        event_id: input.eventId,
        tenant_id: input.tenantId,
        description: input.description,
        category: input.category ?? null,
        tags: input.tags ?? [],
      })
      .select()
      .single<DbDream>();

    if (error) return { data: null, error: error.message };
    return { data: toDream(data), error: null };
  },

  async updateDream(
    supabase: SupabaseClient,
    id: string,
    input: UpdateDreamInput,
  ): Promise<ServiceResult<Dream>> {
    const { data, error } = await supabase
      .from("dreams")
      .update({
        ...(input.description !== undefined && {
          description: input.description,
        }),
        ...(input.category !== undefined && { category: input.category }),
        ...(input.tags !== undefined && { tags: input.tags }),
      })
      .eq("id", id)
      .select()
      .single<DbDream>();

    if (error) return { data: null, error: error.message };
    return { data: toDream(data), error: null };
  },

  async deleteDream(
    supabase: SupabaseClient,
    id: string,
  ): Promise<ServiceResult<null>> {
    const { error } = await supabase.from("dreams").delete().eq("id", id);
    if (error) return { data: null, error: error.message };
    return { data: null, error: null };
  },
};

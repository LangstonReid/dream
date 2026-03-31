import type { SupabaseClient } from '@supabase/supabase-js';

import type { DbMatch } from '@/types/database';
import {
  toMatch,
  type Match,
  type MatchStatus,
  type CreateMatchInput,
  type CreateAttendeeMatchInput,
} from '@/types/entities';

import type { ServiceResult } from './users.service';

export const matchesService = {
  async getMatch(
    supabase: SupabaseClient,
    id: string
  ): Promise<ServiceResult<Match>> {
    const { data, error } = await supabase
      .from('matches')
      .select('*')
      .eq('id', id)
      .single<DbMatch>();

    if (error) return { data: null, error: error.message };
    return { data: toMatch(data), error: null };
  },

  async getMatchesByEvent(
    supabase: SupabaseClient,
    eventId: string
  ): Promise<ServiceResult<Match[]>> {
    const { data, error } = await supabase
      .from('matches')
      .select('*')
      .eq('event_id', eventId)
      .order('created_at', { ascending: false })
      .returns<DbMatch[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toMatch), error: null };
  },

  async getMatchesByUser(
    supabase: SupabaseClient,
    userId: string
  ): Promise<ServiceResult<Match[]>> {
    const { data, error } = await supabase
      .from('matches')
      .select('*')
      .or(`user_a_id.eq.${userId},user_b_id.eq.${userId}`)
      .order('created_at', { ascending: false })
      .returns<DbMatch[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toMatch), error: null };
  },

  async createMatch(
    supabase: SupabaseClient,
    input: CreateMatchInput
  ): Promise<ServiceResult<Match>> {
    const { data, error } = await supabase
      .from('matches')
      .insert({
        event_id: input.eventId,
        tenant_id: input.tenantId,
        user_a_id: input.userAId,
        user_b_id: input.userBId,
        direction: input.direction,
        status: 'pending',
      })
      .select()
      .single<DbMatch>();

    if (error) return { data: null, error: error.message };
    return { data: toMatch(data), error: null };
  },

  async createAttendeeMatch(
    supabase: SupabaseClient,
    input: CreateAttendeeMatchInput
  ): Promise<ServiceResult<Match>> {
    const { data, error } = await supabase
      .from('matches')
      .insert({
        event_id: input.eventId,
        tenant_id: input.tenantId,
        attendee_a_id: input.attendeeAId,
        attendee_b_id: input.attendeeBId,
        direction: input.direction,
        status: 'pending',
        give_id: input.giveId ?? null,
        dream_id: input.dreamId ?? null,
      })
      .select()
      .single<DbMatch>();

    if (error) return { data: null, error: error.message };
    return { data: toMatch(data), error: null };
  },

  async getMatchesByAttendee(
    supabase: SupabaseClient,
    attendeeId: string,
    eventId: string
  ): Promise<ServiceResult<Match[]>> {
    const { data, error } = await supabase
      .from('matches')
      .select('*')
      .eq('event_id', eventId)
      .or(`attendee_a_id.eq.${attendeeId},attendee_b_id.eq.${attendeeId}`)
      .neq('status', 'deleted')
      .order('created_at', { ascending: false })
      .returns<DbMatch[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toMatch), error: null };
  },

  async getAttendeeMatchesByEvent(
    supabase: SupabaseClient,
    eventId: string
  ): Promise<ServiceResult<Match[]>> {
    const { data, error } = await supabase
      .from('matches')
      .select('*')
      .eq('event_id', eventId)
      .not('attendee_a_id', 'is', null)
      .neq('status', 'deleted')
      .order('created_at', { ascending: false })
      .returns<DbMatch[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toMatch), error: null };
  },

  async updateMatchStatus(
    supabase: SupabaseClient,
    id: string,
    status: MatchStatus
  ): Promise<ServiceResult<Match>> {
    const now = new Date().toISOString();

    const { data, error } = await supabase
      .from('matches')
      .update({
        status,
        ...(status === 'notified' && { notified_at: now }),
        ...((['accepted', 'declined'] as MatchStatus[]).includes(status) && {
          responded_at: now,
        }),
        ...(status === 'accepted' && { unlocked_at: now }),
      })
      .eq('id', id)
      .select()
      .single<DbMatch>();

    if (error) return { data: null, error: error.message };
    return { data: toMatch(data), error: null };
  },

  async deleteMatch(
    supabase: SupabaseClient,
    id: string
  ): Promise<ServiceResult<Match>> {
    // Soft delete — set status to 'deleted'
    return matchesService.updateMatchStatus(supabase, id, 'deleted');
  },
};

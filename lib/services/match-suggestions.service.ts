import type { SupabaseClient } from '@supabase/supabase-js';

import type { DbMatchSuggestion } from '@/types/database';
import {
  toMatchSuggestion,
  type MatchSuggestion,
  type SuggestionStatus,
  type CreateMatchSuggestionInput,
} from '@/types/entities';

import type { ServiceResult } from './users.service';

export const matchSuggestionsService = {
  async getSuggestion(
    supabase: SupabaseClient,
    id: string
  ): Promise<ServiceResult<MatchSuggestion>> {
    const { data, error } = await supabase
      .from('match_suggestions')
      .select('*')
      .eq('id', id)
      .single<DbMatchSuggestion>();

    if (error) return { data: null, error: error.message };
    return { data: toMatchSuggestion(data), error: null };
  },

  async getSuggestionsByEvent(
    supabase: SupabaseClient,
    eventId: string,
    status?: SuggestionStatus
  ): Promise<ServiceResult<MatchSuggestion[]>> {
    let query = supabase
      .from('match_suggestions')
      .select('*')
      .eq('event_id', eventId);

    if (status) query = query.eq('status', status);

    const { data, error } = await query
      .order('created_at', { ascending: false })
      .returns<DbMatchSuggestion[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toMatchSuggestion), error: null };
  },

  async createSuggestion(
    supabase: SupabaseClient,
    input: CreateMatchSuggestionInput
  ): Promise<ServiceResult<MatchSuggestion>> {
    const { data, error } = await supabase
      .from('match_suggestions')
      .insert({
        event_id: input.eventId,
        user_a_id: input.userAId ?? null,
        user_b_id: input.userBId ?? null,
        attendee_a_id: input.attendeeAId ?? null,
        attendee_b_id: input.attendeeBId ?? null,
        reasoning: input.reasoning ?? null,
        status: 'pending_review',
      })
      .select()
      .single<DbMatchSuggestion>();

    if (error) return { data: null, error: error.message };
    return { data: toMatchSuggestion(data), error: null };
  },

  async updateSuggestionStatus(
    supabase: SupabaseClient,
    id: string,
    status: SuggestionStatus
  ): Promise<ServiceResult<MatchSuggestion>> {
    const { data, error } = await supabase
      .from('match_suggestions')
      .update({ status })
      .eq('id', id)
      .select()
      .single<DbMatchSuggestion>();

    if (error) return { data: null, error: error.message };
    return { data: toMatchSuggestion(data), error: null };
  },
};

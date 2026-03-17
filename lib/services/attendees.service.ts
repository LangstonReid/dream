import type { SupabaseClient } from '@supabase/supabase-js';

import type { DbAttendee } from '@/types/database';
import {
  toAttendee,
  type Attendee,
  type CreateAttendeeInput,
} from '@/types/entities';

import type { ServiceResult } from './users.service';

export const attendeesService = {
  async getAttendeesByEvent(
    supabase: SupabaseClient,
    eventId: string
  ): Promise<ServiceResult<Attendee[]>> {
    const { data, error } = await supabase
      .from('event_attendees')
      .select('*')
      .eq('event_id', eventId)
      .order('created_at', { ascending: false })
      .returns<DbAttendee[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toAttendee), error: null };
  },

  async addAttendee(
    supabase: SupabaseClient,
    input: CreateAttendeeInput
  ): Promise<ServiceResult<Attendee>> {
    const token = crypto.randomUUID();

    const { data, error } = await supabase
      .from('event_attendees')
      .insert({
        event_id: input.eventId,
        tenant_id: input.tenantId,
        name: input.name,
        email: input.email,
        token,
      })
      .select()
      .single<DbAttendee>();

    if (error) return { data: null, error: error.message };
    return { data: toAttendee(data), error: null };
  },

  async deleteAttendee(
    supabase: SupabaseClient,
    id: string
  ): Promise<ServiceResult<null>> {
    const { error } = await supabase
      .from('event_attendees')
      .delete()
      .eq('id', id);

    if (error) return { data: null, error: error.message };
    return { data: null, error: null };
  },
};

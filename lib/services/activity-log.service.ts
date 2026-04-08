import type { SupabaseClient } from '@supabase/supabase-js';

import type { DbActivityLog } from '@/types/database';
import { toActivityLog, type ActivityLog, type LogActivityInput } from '@/types/entities';

import type { ServiceResult } from './users.service';

export const activityLogService = {
  async logActivity(
    supabase: SupabaseClient,
    input: LogActivityInput
  ): Promise<ServiceResult<ActivityLog>> {
    if (!input.userId && !input.attendeeId) {
      return {
        data: null,
        error: 'logActivity requires either userId or attendeeId',
      };
    }
    // event_id is nullable in the schema so the row survives event deletion,
    // but every active call site should always pass an eventId. A missing
    // eventId is almost always a bug — refuse rather than silently NULL it
    // and lose the audit trail in per-event feeds.
    if (!input.eventId) {
      console.error(
        'activityLogService.logActivity called with no eventId',
        { action: input.action },
      );
      return {
        data: null,
        error: 'logActivity requires an eventId',
      };
    }
    const { data, error } = await supabase
      .from('activity_log')
      .insert({
        event_id: input.eventId,
        user_id: input.userId ?? null,
        attendee_id: input.attendeeId ?? null,
        action: input.action,
        metadata: input.metadata ?? null,
      })
      .select()
      .single<DbActivityLog>();

    if (error) {
      console.error('activityLogService.logActivity failed', {
        action: input.action,
        eventId: input.eventId,
        error: error.message,
      });
      return { data: null, error: error.message };
    }
    return { data: toActivityLog(data), error: null };
  },

  async getActivityByEvent(
    supabase: SupabaseClient,
    eventId: string
  ): Promise<ServiceResult<ActivityLog[]>> {
    const { data, error } = await supabase
      .from('activity_log')
      .select('*')
      .eq('event_id', eventId)
      .order('created_at', { ascending: false })
      .returns<DbActivityLog[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toActivityLog), error: null };
  },

  async getActivityByUser(
    supabase: SupabaseClient,
    userId: string
  ): Promise<ServiceResult<ActivityLog[]>> {
    const { data, error } = await supabase
      .from('activity_log')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .returns<DbActivityLog[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toActivityLog), error: null };
  },
};

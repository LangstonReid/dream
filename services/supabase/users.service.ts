import type { SupabaseClient } from '@supabase/supabase-js';

import type { DbUser } from '@/types/database';
import {
  toUser,
  type User,
  type CreateUserInput,
  type UpdateUserInput,
} from '@/types/entities';

export interface ServiceResult<T> {
  data: T | null;
  error: string | null;
}

export const usersService = {
  async getUser(
    supabase: SupabaseClient,
    id: string
  ): Promise<ServiceResult<User>> {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', id)
      .single<DbUser>();

    if (error) return { data: null, error: error.message };
    return { data: toUser(data), error: null };
  },

  async getUserByEmail(
    supabase: SupabaseClient,
    email: string
  ): Promise<ServiceResult<User>> {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('email', email)
      .single<DbUser>();

    if (error) return { data: null, error: error.message };
    return { data: toUser(data), error: null };
  },

  async getUsersByTenant(
    supabase: SupabaseClient,
    tenantId: string
  ): Promise<ServiceResult<User[]>> {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false })
      .returns<DbUser[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toUser), error: null };
  },

  async createUser(
    supabase: SupabaseClient,
    input: CreateUserInput
  ): Promise<ServiceResult<User>> {
    const { data, error } = await supabase
      .from('users')
      .insert({
        email: input.email,
        name: input.name ?? null,
        photo_url: input.photoUrl ?? null,
        occupation: input.occupation ?? null,
        personal_link: input.personalLink ?? null,
        tenant_id: input.tenantId,
      })
      .select()
      .single<DbUser>();

    if (error) return { data: null, error: error.message };
    return { data: toUser(data), error: null };
  },

  async updateUser(
    supabase: SupabaseClient,
    id: string,
    input: UpdateUserInput
  ): Promise<ServiceResult<User>> {
    const { data, error } = await supabase
      .from('users')
      .update({
        ...(input.name !== undefined && { name: input.name }),
        ...(input.photoUrl !== undefined && { photo_url: input.photoUrl }),
        ...(input.occupation !== undefined && { occupation: input.occupation }),
        ...(input.personalLink !== undefined && { personal_link: input.personalLink }),
      })
      .eq('id', id)
      .select()
      .single<DbUser>();

    if (error) return { data: null, error: error.message };
    return { data: toUser(data), error: null };
  },

  async deleteUser(
    supabase: SupabaseClient,
    id: string
  ): Promise<ServiceResult<null>> {
    const { error } = await supabase.from('users').delete().eq('id', id);
    if (error) return { data: null, error: error.message };
    return { data: null, error: null };
  },
};

import type { SupabaseClient } from '@supabase/supabase-js';

import { toUser, type User, type CreateUserInput, type UpdateUserInput } from '@/types/entities';

import type { DbUser } from '@/types/database';
export interface ServiceResult<T> {
  data: T | null;
  error: string | null;
}

export const usersService = {
  async getUser(supabase: SupabaseClient, id: string): Promise<ServiceResult<User>> {
    const { data, error } = await supabase
      .from('users_profiles')
      .select('*')
      .eq('id', id)
      .single<DbUser>();

    if (error) return { data: null, error: error.message };
    return { data: toUser(data), error: null };
  },

  async getUserByEmail(supabase: SupabaseClient, email: string): Promise<ServiceResult<User>> {
    const { data, error } = await supabase
      .from('users_profiles')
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
      .from('users_profiles')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false })
      .returns<DbUser[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toUser), error: null };
  },

  // Note: createUser is removed because inserts are handled by a Supabase Postgres trigger
  // hooked to the auth.users table during sign-up.

  async updateUser(
    supabase: SupabaseClient,
    id: string,
    input: UpdateUserInput
  ): Promise<ServiceResult<User>> {
    const { data, error } = await supabase
      .from('users_profiles')
      .update({
        ...(input.name !== undefined && { name: input.name }),
        ...(input.photoUrl !== undefined && { photo_url: input.photoUrl }),
        ...(input.occupation !== undefined && { occupation: input.occupation }),
        ...(input.personalLink !== undefined && { personal_link: input.personalLink }),
        // update updated_at naturally
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single<DbUser>();

    if (error) return { data: null, error: error.message };
    return { data: toUser(data), error: null };
  },

  async deleteUser(supabase: SupabaseClient, id: string): Promise<ServiceResult<null>> {
    // Soft delete by updating is_deleted flag per latest schema design
    const { error } = await supabase
      .from('users_profiles')
      .update({ is_deleted: true, deleted_at: new Date().toISOString() })
      .eq('id', id);
    if (error) return { data: null, error: error.message };
    return { data: null, error: null };
  },
};

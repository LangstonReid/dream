import type { ApiResponse } from '@/types';
import type { Give, CreateGiveInput, UpdateGiveInput } from '@/types/entities';

async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  const json: ApiResponse<T> = await res.json();
  if (!json.success) throw new Error(json.message ?? 'Request failed');
  return json.data as T;
}

export const givesApi = {
  getGive: (id: string) =>
    apiFetch<Give>(`/api/gives/${id}`),

  getGivesByEvent: (eventId: string) =>
    apiFetch<Give[]>(`/api/gives?eventId=${eventId}`),

  getGivesByUser: (userId: string) =>
    apiFetch<Give[]>(`/api/gives?userId=${userId}`),

  createGive: (input: CreateGiveInput) =>
    apiFetch<Give>('/api/gives', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }),

  updateGive: ({ id, input }: { id: string; input: UpdateGiveInput }) =>
    apiFetch<Give>(`/api/gives/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }),

  deleteGive: (id: string) =>
    apiFetch<null>(`/api/gives/${id}`, { method: 'DELETE' }),
};

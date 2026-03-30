import type { ApiResponse } from '@/types';
import type { Dream, CreateDreamInput, UpdateDreamInput } from '@/types/entities';

async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  const json: ApiResponse<T> = await res.json();
  if (!json.success) throw new Error(json.message ?? 'Request failed');
  return json.data as T;
}

export const dreamsApi = {
  getDream: (id: string) =>
    apiFetch<Dream>(`/api/dreams/${id}`),

  getDreamsByEvent: (eventId: string) =>
    apiFetch<Dream[]>(`/api/dreams?eventId=${eventId}`),

  getDreamsByUser: (userId: string) =>
    apiFetch<Dream[]>(`/api/dreams?userId=${userId}`),

  createDream: (input: CreateDreamInput) =>
    apiFetch<Dream>('/api/dreams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }),

  updateDream: ({ id, input }: { id: string; input: UpdateDreamInput }) =>
    apiFetch<Dream>(`/api/dreams/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }),

  deleteDream: (id: string) =>
    apiFetch<null>(`/api/dreams/${id}`, { method: 'DELETE' }),
};

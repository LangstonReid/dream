import type { ApiResponse } from '@/types';
import type { Match, MatchStatus, CreateMatchInput } from '@/types/entities';

async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  const json: ApiResponse<T> = await res.json();
  if (!json.success) throw new Error(json.message ?? 'Request failed');
  return json.data as T;
}

export const matchesApi = {
  getMatch: (id: string) =>
    apiFetch<Match>(`/api/matches/${id}`),

  getMatchesByEvent: (eventId: string) =>
    apiFetch<Match[]>(`/api/matches?eventId=${eventId}`),

  getMatchesByUser: (userId: string) =>
    apiFetch<Match[]>(`/api/matches?userId=${userId}`),

  createMatch: (input: CreateMatchInput) =>
    apiFetch<Match>('/api/matches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }),

  updateMatchStatus: ({ id, status }: { id: string; status: MatchStatus }) =>
    apiFetch<Match>(`/api/matches/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    }),

  deleteMatch: (id: string) =>
    apiFetch<null>(`/api/matches/${id}`, { method: 'DELETE' }),
};

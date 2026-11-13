export interface CandidateUpdate {
  id: string;
  state: string;
  error_message: string | null;
  attempts?: number;
}

export interface CandidateUpdateGroup {
  ids: string[];
  patch: { state: string; error_message: string | null; attempts?: number };
}

/**
 * Pairs that end a batch in the same way get one update instead of one each:
 * the same state, the same error text and the same attempts count. A batch of
 * five that all scored is one request, not five.
 */
export function groupCandidateUpdates(
  items: CandidateUpdate[],
): CandidateUpdateGroup[] {
  const groups = new Map<string, CandidateUpdateGroup>();
  for (const item of items) {
    const key = JSON.stringify([item.state, item.error_message, item.attempts]);
    const group = groups.get(key);
    if (group) {
      group.ids.push(item.id);
      continue;
    }
    groups.set(key, {
      ids: [item.id],
      patch: {
        state: item.state,
        error_message: item.error_message,
        ...(item.attempts === undefined ? {} : { attempts: item.attempts }),
      },
    });
  }
  return [...groups.values()];
}

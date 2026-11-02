/**
 * Pending attendees are not part of the room.
 *
 * A guest who typed their own address on the shared link is pending until the
 * link we email is opened. Their entries are saved but must not be embedded,
 * retrieved or scored, so a stranger cannot put a person into matching by
 * typing their address.
 */

/** Rows that belong to nobody pending. Rows with no attendee pass through. */
export function withoutPending<T extends { attendee_id: string | null }>(
  rows: T[],
  pendingIds: ReadonlySet<string>,
): T[] {
  if (pendingIds.size === 0) return rows;
  return rows.filter(
    (row) => row.attendee_id === null || !pendingIds.has(row.attendee_id),
  );
}

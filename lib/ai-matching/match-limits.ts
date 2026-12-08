/**
 * How many matches one person can have (SRS FR-MAT-4).
 *
 * The SRS sets 7 as the most and 3 as the fewest to aim for. The organizer
 * picks their own limit in the Matching tab, and it has to stay between the two:
 * above 7 breaks the SRS, and below 3 would leave no room to bring anyone up to
 * 3. No imports, so the editor and the matcher can both use it.
 */

export const MIN_MATCHES_PER_PERSON = 3;
export const MAX_MATCHES_PER_PERSON = 7;

/** An organizer's limit as the matcher uses it. Missing or invalid means 7. */
export function clampMaxMatches(value: number | null | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return MAX_MATCHES_PER_PERSON;
  }
  return Math.min(
    MAX_MATCHES_PER_PERSON,
    Math.max(MIN_MATCHES_PER_PERSON, Math.round(value)),
  );
}

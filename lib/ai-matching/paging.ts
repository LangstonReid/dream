/**
 * Reading every row of an event.
 *
 * PostgREST answers a request with at most its configured number of rows,
 * 1,000 on a hosted Supabase project, and says nothing when it cuts a list
 * short. An event with more than that many Dreams, Gives or pairs would then
 * be read partly, and the missing rows would look deleted or never embedded.
 * Anything that must see all of an event's rows reads through `fetchAll`.
 */

/** Rows asked for per request. The server may send fewer; that is handled. */
export const PAGE = 1000;

/** A stop for a query that ignores its range, so it cannot loop for ever. */
const MAX_PAGES = 500;

/**
 * Every row of a query, a page at a time. The query must have a stable
 * `order`, or rows can repeat or go missing between pages. It stops at the first
 * empty page, so a server that sends fewer rows than asked for is still read in
 * full.
 */
export async function fetchAll<T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{
    data: T[] | null;
    error: { message: string } | null;
  }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let pages = 0; pages < MAX_PAGES; pages++) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1);
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) return rows;
    rows.push(...data);
  }
  throw new Error("A query kept returning rows past its limit.");
}

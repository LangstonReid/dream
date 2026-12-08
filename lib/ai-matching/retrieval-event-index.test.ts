import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const read = (name: string) =>
  readFileSync(join(process.cwd(), "supabase/migrations", name), "utf8");

const sql = read("20261124000004_retrieval_event_index.sql");
const slices = read("20261124000002_retrieval_in_slices.sql");

const between = (text: string, from: string, to: string) =>
  text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)));

describe("retrieval through an index built for the event", () => {
  const indexed = between(
    sql,
    "CREATE OR REPLACE FUNCTION public.retrieve_slice_indexed(",
    "CREATE OR REPLACE FUNCTION public.retrieve_matching_candidates_slice(",
  );
  const slice = sql.slice(
    sql.indexOf(
      "CREATE OR REPLACE FUNCTION public.retrieve_matching_candidates_slice(",
    ),
  );

  test("the index belongs to one call: a temporary table and index that are dropped at the end", () => {
    expect(indexed).toContain("CREATE TEMP TABLE tmp_give_side ON COMMIT DROP");
    expect(indexed).toContain("USING hnsw");
    expect(indexed).toContain(
      "CREATE TEMP TABLE tmp_neighbours ON COMMIT DROP",
    );
    // Only this event's Gives go in it, so other events cannot crowd it out.
    expect(indexed).toContain(
      "WHERE ge.event_id = p_event_id AND ge.source_kind = 'give'",
    );
  });

  test("the ranking after the neighbours are found is the existing statement, unchanged", () => {
    const after = (text: string) =>
      between(
        text,
        "  scored AS (",
        "  SELECT COUNT(*) INTO v_inserted FROM inserted;",
      );
    expect(after(indexed)).toBe(after(slices));
    const exclusions = (text: string) =>
      between(text, "  WITH excluded_pairs AS (", "  dream_side AS (");
    expect(
      between(indexed, "  WITH excluded_pairs AS (", "  neighbours AS ("),
    ).toBe(exclusions(slices));
  });

  test("it checks itself against the exact answer and gives up below 97 percent", () => {
    expect(indexed).toContain("p_slice[1:25]");
    expect(indexed).toContain(
      "ORDER BY (1 - (ge.embedding <=> s.embedding)) DESC, ge.give_id",
    );
    expect(indexed).toContain("IF v_recall < 0.97 THEN");
    expect(indexed).toContain(
      "RETURN jsonb_build_object('fallback', true, 'recall', v_recall)",
    );
  });

  test("index search is turned on only for the neighbour search, then off again", () => {
    const on = indexed.indexOf("set_config('enable_seqscan', 'off', true)");
    const off = indexed.indexOf("set_config('enable_seqscan', 'on', true)");
    const neighbours = indexed.indexOf("CREATE TEMP TABLE tmp_neighbours");
    const check = indexed.indexOf("SELECT COALESCE(SUM(r.hit)");
    expect(on).toBeGreaterThan(-1);
    expect(on).toBeLessThan(neighbours);
    expect(off).toBeGreaterThan(neighbours);
    expect(off).toBeLessThan(check);
  });

  test("small events keep the exact search; large ones try the index first", () => {
    expect(slice).toContain("v_indexed := v_gives >= 1500;");
    expect(slice).toContain(
      "v_exact_limit := GREATEST(100, p_comparisons / GREATEST(v_gives, 1));",
    );
    expect(slice).toContain("IF NOT v_indexed THEN");
  });

  test("any error, or a low recall, falls back to the exact search on a slice sized for it", () => {
    expect(slice).toContain("EXCEPTION WHEN OTHERS THEN");
    expect(slice).toContain(
      "jsonb_build_object('fallback', true, 'error', SQLERRM)",
    );
    expect(slice).toContain("v_slice := v_slice[1:v_exact_limit];");
    expect(slice).toContain("v_done := false;");
  });

  test("the exact search in the slice function is the existing one", () => {
    const exact = (text: string) =>
      between(
        text,
        "  WITH excluded_pairs AS (",
        "  SELECT COUNT(*) INTO v_inserted FROM inserted;",
      );
    expect(exact(slice)).toBe(exact(slices));
  });

  test("the lock, the cursor, the limit and the grants are kept", () => {
    expect(slice).toContain("pg_try_advisory_xact_lock");
    expect(slice).toContain(
      "SET retrieval_cursor = v_slice[cardinality(v_slice)]",
    );
    expect(slice).toContain("SET statement_timeout = '300s'");
    expect(sql).toContain(
      "REVOKE ALL ON FUNCTION public.retrieve_slice_indexed(UUID, UUID, INTEGER, UUID[])",
    );
    expect(sql).toContain(
      "GRANT EXECUTE ON FUNCTION public.retrieve_slice_indexed(UUID, UUID, INTEGER, UUID[])",
    );
    expect(sql).toContain("TO service_role");
  });
});

describe("the tuned event index migration", () => {
  const tuned = read("20261124000005_retrieval_index_tuned.sql");
  const functionOf = (text: string) =>
    between(
      text,
      "CREATE OR REPLACE FUNCTION public.retrieve_slice_indexed(",
      "$$;",
    );
  const before = functionOf(sql);
  const after = functionOf(tuned);

  test("only the search width, the check and the reply change", () => {
    const rankingOf = (text: string) =>
      between(
        text,
        "  WITH excluded_pairs AS (",
        "  SELECT COUNT(*) INTO v_inserted FROM inserted;",
      );
    expect(rankingOf(after)).toBe(rankingOf(before));
    const tempTables = (text: string) =>
      between(
        text,
        "  CREATE TEMP TABLE tmp_give_side",
        "  PERFORM set_config('hnsw.ef_search'",
      );
    expect(tempTables(after)).toBe(tempTables(before));
  });

  test("the index looks at more of its graph per Dream", () => {
    expect(after).toContain("set_config('hnsw.ef_search', '400', true)");
    expect(after).not.toContain("'200'");
  });

  test("the check judges the kept Gives first and the whole shortlist second", () => {
    expect(after).toContain("p_slice[1:25]");
    expect(after).toContain("IF v_recall_top < 0.98 OR v_recall < 0.90 THEN");
    expect(after).toContain("x.rn <= p_per_dream AND f.rn <= p_per_dream");
    expect(after).toContain(
      "ORDER BY (1 - (ge.embedding <=> s.embedding)) DESC, ge.give_id",
    );
  });

  test("a fallback says how close it was, and a success reports the top figure", () => {
    expect(after).toContain("'fallback', true");
    expect(after).toContain("recall of the top %s: %s, of the top %s: %s");
    expect(after).toContain(
      "RETURN jsonb_build_object('inserted', v_inserted, 'recall', v_recall_top);",
    );
  });

  test("the grants are kept and the slice function is not replaced", () => {
    expect(tuned).toContain(
      "REVOKE ALL ON FUNCTION public.retrieve_slice_indexed",
    );
    expect(tuned).toContain("TO service_role");
    expect(tuned).not.toContain("retrieve_matching_candidates_slice(");
  });
});

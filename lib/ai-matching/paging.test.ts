import { describe, expect, test } from "vitest";

import { fetchAll, PAGE } from "./paging";

/** A table of `n` rows behind a server that never sends more than `cap` at once. */
function table(n: number, cap: number) {
  const rows = Array.from({ length: n }, (_, i) => ({ id: i }));
  let requests = 0;
  const page = async (from: number, to: number) => {
    requests++;
    return {
      data: rows.slice(from, Math.min(to + 1, from + cap)),
      error: null,
    };
  };
  return { page, requests: () => requests, rows };
}

describe("fetchAll", () => {
  test("reads more rows than one request can return", async () => {
    const t = table(3000, 1000);
    const got = await fetchAll(t.page);
    expect(got).toHaveLength(3000);
    expect(got.map((r) => r.id)).toEqual(t.rows.map((r) => r.id));
  });

  test("still reads everything when the server sends fewer rows than asked", async () => {
    const t = table(2300, 500);
    expect(await fetchAll(t.page)).toHaveLength(2300);
  });

  test("an empty table and an exact multiple of the page both end cleanly", async () => {
    expect(await fetchAll(table(0, 1000).page)).toEqual([]);
    expect(await fetchAll(table(PAGE * 2, 1000).page)).toHaveLength(PAGE * 2);
  });

  test("an error is thrown, not swallowed", async () => {
    await expect(
      fetchAll(async () => ({ data: null, error: { message: "boom" } })),
    ).rejects.toThrow("boom");
  });

  test("a query that ignores its range cannot loop for ever", async () => {
    await expect(
      fetchAll(async () => ({ data: [{ id: 1 }], error: null })),
    ).rejects.toThrow(/past its limit/);
  });
});

import { describe, expect, it } from "vitest";

import { fetchAllRows } from "./fetch-all";

function source(total: number) {
  const calls: Array<[number, number]> = [];
  const page = async (from: number, to: number) => {
    calls.push([from, to]);
    const rows = Array.from({ length: total }, (_, i) => i).slice(from, to + 1);
    return { data: rows, error: null };
  };
  return { page, calls };
}

describe("fetchAllRows", () => {
  it("reads every page of a large result", async () => {
    const { page, calls } = source(2300);
    const result = await fetchAllRows(page);
    expect(result.error).toBeNull();
    expect(result.data).toHaveLength(2300);
    expect(result.data[2299]).toBe(2299);
    expect(calls).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it("asks once when the result is smaller than a page", async () => {
    const { page, calls } = source(40);
    const result = await fetchAllRows(page);
    expect(result.data).toHaveLength(40);
    expect(calls).toHaveLength(1);
  });

  it("asks again when the last page is exactly full, then stops on the empty one", async () => {
    const { page, calls } = source(1000);
    const result = await fetchAllRows(page);
    expect(result.data).toHaveLength(1000);
    expect(calls).toHaveLength(2);
  });

  it("returns the error and no rows when a page fails", async () => {
    let n = 0;
    const result = await fetchAllRows<number>(async () => {
      n += 1;
      return n === 1
        ? { data: new Array(1000).fill(1), error: null }
        : { data: null, error: { message: "boom" } };
    });
    expect(result).toEqual({ data: [], error: "boom" });
  });
});

import { afterEach, describe, expect, test, vi } from "vitest";

import { fetchRetryingConnect } from "./retry-fetch";

function connectError(code: string): Error {
  return Object.assign(new TypeError("fetch failed"), { cause: { code } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchRetryingConnect", () => {
  test("tries again when the connection timed out, then succeeds", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(connectError("UND_ERR_CONNECT_TIMEOUT"))
      .mockResolvedValueOnce(new Response("ok"));
    vi.stubGlobal("fetch", fetchMock);
    const response = await fetchRetryingConnect("https://example.test");
    expect(await response.text()).toBe("ok");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("gives up after three attempts", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValue(connectError("UND_ERR_CONNECT_TIMEOUT"));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchRetryingConnect("https://example.test")).rejects.toThrow(
      "fetch failed",
    );
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  test("never repeats a request that may have reached the server", async () => {
    const fetchMock = vi.fn().mockRejectedValue(connectError("ECONNRESET"));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchRetryingConnect("https://example.test")).rejects.toThrow(
      "fetch failed",
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("passes an error with no code straight through", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("boom"));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchRetryingConnect("https://example.test")).rejects.toThrow(
      "boom",
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

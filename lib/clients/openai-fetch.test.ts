import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { guardedFetch, OpenAIDisabledError } from "./openai-fetch";

const URL_CHAT = "https://api.openai.com/v1/chat/completions";
const request = (content = "my private dream") => ({
  method: "POST",
  body: JSON.stringify({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content }],
  }),
});

let info: ReturnType<typeof vi.spyOn>;
let upstream: ReturnType<typeof vi.fn>;

beforeEach(() => {
  info = vi.spyOn(console, "info").mockImplementation(() => {});
  upstream = vi.fn();
  vi.stubGlobal("fetch", upstream);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const logged = () => JSON.parse(String(info.mock.calls[0]?.[0]));

describe("guardedFetch", () => {
  test("the kill switch stops the call before it leaves the server", async () => {
    vi.stubEnv("OPENAI_DISABLED", "true");
    await expect(guardedFetch(URL_CHAT, request())).rejects.toBeInstanceOf(
      OpenAIDisabledError,
    );
    expect(upstream).not.toHaveBeenCalled();
    expect(logged()).toMatchObject({ blocked: true, model: "gpt-4o-mini" });
  });

  test("a chat call is logged with its model and tokens, never its text", async () => {
    upstream.mockResolvedValue(
      Response.json({
        choices: [{ message: { content: "a private reply" } }],
        usage: {
          prompt_tokens: 120,
          completion_tokens: 30,
          prompt_tokens_details: { cached_tokens: 100 },
        },
      }),
    );
    const res = await guardedFetch(URL_CHAT, request());
    expect(res.ok).toBe(true);
    // The caller can still read the body after the log read a copy.
    expect((await res.json()).choices[0].message.content).toBe(
      "a private reply",
    );
    expect(logged()).toMatchObject({
      log: "openai_call",
      path: "/v1/chat/completions",
      model: "gpt-4o-mini",
      status: 200,
      inputTokens: 120,
      cachedTokens: 100,
      outputTokens: 30,
    });
    const line = String(info.mock.calls[0]?.[0]);
    expect(line).not.toContain("my private dream");
    expect(line).not.toContain("a private reply");
  });

  test("a failed call logs OpenAI's error code", async () => {
    upstream.mockResolvedValue(
      Response.json(
        {
          error: { code: "account_deactivated", type: "invalid_request_error" },
        },
        { status: 401 },
      ),
    );
    await guardedFetch(URL_CHAT, request());
    expect(logged()).toMatchObject({
      status: 401,
      errorCode: "account_deactivated",
    });
  });

  test("embedding replies are not read, only counted", async () => {
    const res = Response.json({ data: [{ embedding: [0.1, 0.2] }] });
    const clone = vi.spyOn(res, "clone");
    upstream.mockResolvedValue(res);
    await guardedFetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      body: JSON.stringify({ model: "text-embedding-3-small", input: ["a"] }),
    });
    expect(clone).not.toHaveBeenCalled();
    expect(logged()).toMatchObject({
      status: 200,
      model: "text-embedding-3-small",
    });
  });

  test("a network failure is logged and rethrown", async () => {
    upstream.mockRejectedValue(new Error("socket hang up"));
    await expect(guardedFetch(URL_CHAT, request())).rejects.toThrow(
      "socket hang up",
    );
    expect(logged()).toMatchObject({ status: 0 });
  });
});

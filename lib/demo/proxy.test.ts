import { NextRequest } from "next/server";
import { afterEach, beforeAll, describe, expect, test, vi } from "vitest";

/**
 * The demo cookie must never get in the way of a real visitor: signing in,
 * joining, onboarding and the webhooks pass straight through, and a real
 * session or a sign-in page ends the demo.
 */

let proxy: (request: NextRequest) => Promise<Response>;

beforeAll(async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY = "test-key";
  process.env.NEXT_PUBLIC_DEMO_ENABLED = "true";
  proxy = (await import("../../proxy")).proxy;
});

afterEach(() => vi.unstubAllGlobals());

const request = (
  path: string,
  init: { method?: string; cookie?: string } = {},
) =>
  new NextRequest(`http://localhost${path}`, {
    method: init.method ?? "GET",
    headers: init.cookie ? { cookie: init.cookie } : undefined,
  });

const passedThrough = (res: Response) =>
  res.headers.get("x-middleware-next") === "1";
const demoBody = async (res: Response) =>
  (await res
    .clone()
    .json()
    .catch(() => null)) as { data?: unknown; message?: string } | null;

describe("with the demo cookie and no session", () => {
  const cookie = "dream_demo=1";

  test("the dashboard's API answers from sample data", async () => {
    const res = await proxy(request("/api/events?organizerId=x", { cookie }));
    expect(res.status).toBe(200);
    expect(Array.isArray((await demoBody(res))?.data)).toBe(true);
  });

  test("a write from the dashboard is refused", async () => {
    const res = await proxy(request("/api/events", { method: "POST", cookie }));
    expect(res.status).toBe(403);
    expect((await demoBody(res))?.message).toMatch(/demo/i);
  });

  test("sign-in, join, onboarding and webhooks are not intercepted", async () => {
    for (const path of [
      "/api/account/signin",
      "/api/account/join",
      "/api/account/link",
      "/api/event/abc/public-join",
      "/api/onboarding/abc/complete",
      "/api/stripe/webhook",
      "/api/email/resend-webhook",
    ]) {
      const res = await proxy(request(path, { method: "POST", cookie }));
      expect(passedThrough(res), path).toBe(true);
    }
  });

  test("the account page is kept out of the demo", async () => {
    const res = await proxy(request("/dashboard/account", { cookie }));
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toContain("/dashboard");
  });
});

describe("the demo ends", () => {
  test("on a sign-in page: the cookie is cleared and the page loads normally", async () => {
    for (const path of ["/sign-in", "/register", "/join", "/set-password"]) {
      const res = await proxy(request(path, { cookie: "dream_demo=1" }));
      expect(passedThrough(res), path).toBe(true);
      expect(res.headers.get("set-cookie") ?? "", path).toMatch(
        /dream_demo=;.*Max-Age=0/i,
      );
    }
  });

  // A session cookie the way @supabase/ssr writes it.
  const sessionCookie = (expiresInS: number) =>
    `sb-example-auth-token=base64-${Buffer.from(
      JSON.stringify({
        access_token: "a.b.c",
        refresh_token: "r",
        token_type: "bearer",
        expires_in: expiresInS,
        expires_at: Math.floor(Date.now() / 1000) + expiresInS,
        user: { id: "u1", aud: "authenticated" },
      }),
    ).toString("base64url")}`;

  test("a live session wins: the demo never answers and its cookie is cleared", async () => {
    vi.stubGlobal(
      "fetch",
      async () =>
        new Response(
          JSON.stringify({
            id: "u1",
            aud: "authenticated",
            email: "real@example.com",
          }),
          {
            status: 200,
            headers: { "content-type": "application/json" },
          },
        ),
    );
    const cookie = `dream_demo=1; ${sessionCookie(3600)}`;
    const res = await proxy(request("/api/events?organizerId=x", { cookie }));
    expect(JSON.stringify(await demoBody(res))).not.toContain("demo-founders");
    expect(res.headers.get("set-cookie") ?? "").toMatch(
      /dream_demo=;.*Max-Age=0/i,
    );
  });

  test("an old session cookie does not count: the demo still works", async () => {
    // The auth server says the session is not valid any more.
    vi.stubGlobal(
      "fetch",
      async () =>
        new Response(JSON.stringify({ msg: "invalid JWT" }), {
          status: 401,
          headers: { "content-type": "application/json" },
        }),
    );
    const cookie = `dream_demo=1; ${sessionCookie(3600)}`;
    const api = await proxy(request("/api/events?organizerId=x", { cookie }));
    expect(JSON.stringify(await demoBody(api))).toContain("demo-founders");
    const page = await proxy(request("/dashboard", { cookie }));
    expect(passedThrough(page)).toBe(true);
    expect(page.headers.get("location")).toBeNull();
  });

  test("an expired session cookie does not count either", async () => {
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 401 }));
    const cookie = `dream_demo=1; ${sessionCookie(-3600)}`;
    const res = await proxy(request("/dashboard", { cookie }));
    expect(passedThrough(res)).toBe(true);
    expect(res.headers.get("location")).toBeNull();
  });

  test("an ordinary visitor with no demo cookie is untouched", async () => {
    const res = await proxy(request("/api/account/signin", { method: "POST" }));
    expect(passedThrough(res)).toBe(true);
    expect(res.headers.get("set-cookie")).toBeNull();
  });
});

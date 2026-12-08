import type { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const req = { nextUrl: new URL("http://localhost:3000/x") } as NextRequest;

async function originWith(appUrl: string) {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", appUrl);
  vi.stubEnv("APP_BASE_URL", "");
  vi.resetModules();
  const { requestOrigin } = await import("./request-origin");
  return requestOrigin(req);
}

describe("requestOrigin", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("uses the configured app URL", async () => {
    expect(await originWith("https://dream.sprintx.online")).toBe(
      "https://dream.sprintx.online",
    );
  });

  it("drops a trailing slash", async () => {
    expect(await originWith("https://dream.sprintx.online/")).toBe(
      "https://dream.sprintx.online",
    );
  });

  it("falls back to the request URL when none is set", async () => {
    expect(await originWith("")).toBe("http://localhost:3000");
  });
});

import { NextRequest } from "next/server";
import { beforeEach, describe, expect, test, vi } from "vitest";

const sent: unknown[] = [];
vi.mock("@/lib/email/send-contact", () => ({
  sendContactMessage: vi.fn(async (m: unknown) => {
    sent.push(m);
    return { success: true };
  }),
}));

import { POST } from "./route";

let ip = 0;
const post = (body: unknown) => {
  ip += 1;
  return POST(
    new NextRequest("http://localhost/api/contact", {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "x-forwarded-for": `10.0.0.${ip}` },
    }),
  );
};

const good = {
  topic: "sales",
  name: "Ana Berg",
  email: "Ana@Example.com",
  organization: "Atlas",
  message: "We run a 400-person summit in May.",
};

describe("contact form", () => {
  beforeEach(() => {
    sent.length = 0;
  });

  test("sends one message with the email lowercased", async () => {
    const res = await post(good);
    expect(res.status).toBe(200);
    expect(sent).toHaveLength(1);
    expect((sent[0] as { email: string }).email).toBe("ana@example.com");
  });

  test("names the missing field", async () => {
    const res = await post({ ...good, message: "  " });
    expect(res.status).toBe(400);
    expect((await res.json()).field).toBe("message");
    expect(sent).toHaveLength(0);
  });

  test("refuses an unknown topic", async () => {
    expect((await post({ ...good, topic: "refund" })).status).toBe(400);
  });

  test("a filled hidden field looks sent but sends nothing", async () => {
    const res = await post({ ...good, website: "spam.example" });
    expect(res.status).toBe(200);
    expect(sent).toHaveLength(0);
  });

  test("the same address is limited to 3 an hour", async () => {
    const email = `limit-${Date.now()}@example.com`;
    const codes: number[] = [];
    for (let i = 0; i < 4; i += 1)
      codes.push((await post({ ...good, email })).status);
    expect(codes).toEqual([200, 200, 200, 429]);
  });
});

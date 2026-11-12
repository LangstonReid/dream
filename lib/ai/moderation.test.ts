import { beforeEach, describe, expect, test, vi } from "vitest";

const create = vi.fn();
vi.mock("@/lib/clients/openai", () => ({
  openai: { moderations: { create: (args: unknown) => create(args) } },
}));

import { flaggedByModeration } from "./moderation";

beforeEach(() => {
  create.mockReset();
});

describe("flaggedByModeration", () => {
  test("is true when any text is flagged", async () => {
    create.mockResolvedValue({
      results: [{ flagged: false }, { flagged: true }],
    });
    expect(await flaggedByModeration(["fine", "not fine"])).toBe(true);
  });

  test("is false when nothing is flagged", async () => {
    create.mockResolvedValue({ results: [{ flagged: false }] });
    expect(await flaggedByModeration(["fine"])).toBe(false);
  });

  test("sends nothing for empty text", async () => {
    expect(await flaggedByModeration(["  ", ""])).toBe(false);
    expect(create).not.toHaveBeenCalled();
  });

  test("lets text through when the check itself fails", async () => {
    create.mockRejectedValue(new Error("down"));
    expect(await flaggedByModeration(["fine"])).toBe(false);
  });
});

import { describe, expect, it } from "vitest";

import {
  defaultSetup,
  type ShowingCategory,
} from "@/lib/organizer/setup-defaults";
import { chipsFor } from "./chip-tree";
import {
  buildOnboardingConfig,
  chipsForEvent,
  flowSteps,
} from "./event-config";
import type { CategoryKey } from "./types";

const showing = (...keys: CategoryKey[]): ShowingCategory[] =>
  keys.map((key) => ({ key, labelOverride: null, meaningOverride: null }));

const setup = () => defaultSetup({ name: "Founders dinner", slug: "x" });

describe("chipsForEvent", () => {
  it("keeps only chips whose categories the organizer listed", () => {
    const chips = chipsForEvent(
      "dream",
      showing("customers", "cofounder", "intro", "impact"),
    );
    expect(chips.map((chip) => chip.id)).toEqual([
      "customers",
      "cofounder",
      "intro",
      "cause",
    ]);
  });

  it("follows the organizer's order, not the shipped one", () => {
    const chips = chipsForEvent(
      "dream",
      showing("impact", "intro", "customers", "cofounder"),
    );
    expect(chips.map((chip) => chip.id)).toEqual([
      "cause",
      "intro",
      "customers",
      "cofounder",
    ]);
  });

  it("drops fork answers the organizer left out", () => {
    const chips = chipsForEvent(
      "dream",
      showing("hiring", "customers", "intro", "cofounder"),
    );
    const fork = chips.find((chip) => chip.id === "work");
    expect(fork?.fork?.answers.map((answer) => answer.category)).toEqual([
      "hiring",
    ]);
  });

  it("ranks a forked chip by its earliest listed category", () => {
    const chips = chipsForEvent(
      "dream",
      showing("intro", "job", "customers", "hiring"),
    );
    expect(chips.map((chip) => chip.id)).toEqual([
      "intro",
      "work",
      "customers",
    ]);
  });

  it("relabels a single-category chip and leaves forked chips alone", () => {
    const rows: ShowingCategory[] = [
      {
        key: "customers",
        labelOverride: "Find buyers",
        meaningOverride: "Who pays you.",
      },
      { key: "mentor", labelOverride: "Coach me", meaningOverride: null },
      { key: "intro", labelOverride: null, meaningOverride: null },
      { key: "cofounder", labelOverride: null, meaningOverride: null },
    ];
    const chips = chipsForEvent("dream", rows);
    const customers = chips.find((chip) => chip.id === "customers");
    expect(customers?.label).toBe("Find buyers");
    expect(customers?.meaning).toBe("Who pays you.");
    const guidance = chips.find((chip) => chip.id === "guidance");
    expect(guidance?.label).toBe("Get guidance");
  });

  it("ignores a blank relabel", () => {
    const rows: ShowingCategory[] = [
      { key: "customers", labelOverride: "   ", meaningOverride: "  " },
      ...showing("intro", "cofounder", "impact"),
    ];
    const customers = chipsForEvent("dream", rows).find(
      (chip) => chip.id === "customers",
    );
    const shipped = chipsFor("dream").find((chip) => chip.id === "customers");
    expect(customers?.label).toBe(shipped?.label);
    expect(customers?.meaning).toBe(shipped?.meaning);
  });

  it("builds the give side from its own list", () => {
    const chips = chipsForEvent(
      "give",
      showing("intro", "customers", "advice", "life"),
    );
    expect(chips.map((chip) => chip.id)).toEqual([
      "intro",
      "customers",
      "guidance",
      "life",
    ]);
  });

  it("never mutates the shipped chip tree", () => {
    const before = JSON.stringify(chipsFor("dream"));
    chipsForEvent("dream", [
      {
        key: "customers",
        labelOverride: "Changed",
        meaningOverride: "Changed",
      },
      ...showing("job", "intro", "cofounder"),
    ]);
    expect(JSON.stringify(chipsFor("dream"))).toBe(before);
  });
});

describe("flowSteps", () => {
  it("includes the preview only when the event asks for it", () => {
    const base = setup().questions;
    expect(
      flowSteps({ ...base, steps: { warmup: true, socialProof: true } }),
    ).toEqual(["identity", "dreams", "gives", "preview", "review"]);
    expect(
      flowSteps({ ...base, steps: { warmup: true, socialProof: false } }),
    ).toEqual(["identity", "dreams", "gives", "review"]);
  });
});

describe("buildOnboardingConfig", () => {
  it("reads the counts, fields and steps from the setup", () => {
    const s = setup();
    s.questions.dreamsRequested = 2;
    s.questions.givesRequested = 1;
    s.questions.fields = { phone: "hidden", personalLink: "required" };
    s.questions.steps = { warmup: false, socialProof: false };
    const config = buildOnboardingConfig(s);
    expect(config.entries).toEqual({ dream: 2, give: 1 });
    expect(config.phone).toBe("hidden");
    expect(config.personalLink).toBe("required");
    expect(config.warmup).toBe(false);
    expect(config.preview).toBe(false);
    expect(config.steps).not.toContain("preview");
  });

  it("falls back to one region when the organizer clears them all", () => {
    const s = setup();
    s.questions.phoneRegions = [];
    expect(buildOnboardingConfig(s).phoneRegions).toEqual(["US"]);
  });

  it("shows the eight default categories on both sides", () => {
    const config = buildOnboardingConfig(setup());
    expect(config.chips.dream.length).toBeGreaterThan(0);
    expect(config.chips.give.length).toBeGreaterThan(0);
  });
});

describe("buildOnboardingConfig suggested gives", () => {
  const give = {
    text: "Review your pitch deck",
    category: "feedback" as const,
  };

  it("passes the organizer's list through", () => {
    const base = setup();
    const config = buildOnboardingConfig({
      ...base,
      questions: { ...base.questions, suggestedGives: [give] },
    });
    expect(config.suggestedGives).toEqual([give]);
  });

  it("has none by default", () => {
    expect(buildOnboardingConfig(setup()).suggestedGives).toEqual([]);
  });

  it("is empty for a draft saved before the list existed", () => {
    const base = setup();
    const { suggestedGives: _gone, ...older } = base.questions;
    const config = buildOnboardingConfig({
      ...base,
      questions: older as typeof base.questions,
    });
    expect(config.suggestedGives).toEqual([]);
  });

  it("drops repeats and blank rows, so every card is distinct", () => {
    const base = setup();
    const config = buildOnboardingConfig({
      ...base,
      questions: {
        ...base.questions,
        suggestedGives: [
          give,
          { ...give, text: "  Review your pitch deck  " },
          { text: "   ", category: "feedback" as const },
          { text: "A spare desk", category: "help" as const },
        ],
      },
    });
    expect(config.suggestedGives.map((g) => g.text)).toEqual([
      "Review your pitch deck",
      "A spare desk",
    ]);
  });
});

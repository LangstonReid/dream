"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { HARP_CATEGORIES } from "./harp-data";
import { DreamButton, SectionLabel } from "./primitives";

interface Entry {
  description: string;
  category: string;
}

const EMPTY: Entry = { description: "", category: "" };

/**
 * Two short steps: up to three dreams (one required), up to three gives.
 * Uses the full 17-category list from the harp. Saves as person-level
 * entries and continues to Home.
 */
export function StandaloneOnboarding({
  firstName,
}: {
  firstName: string;
}): React.ReactElement {
  const router = useRouter();
  const [step, setStep] = useState<"dreams" | "gives">("dreams");
  const [dreams, setDreams] = useState<Entry[]>([{ ...EMPTY }]);
  const [gives, setGives] = useState<Entry[]>([{ ...EMPTY }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const list = step === "dreams" ? dreams : gives;
  const setList = step === "dreams" ? setDreams : setGives;

  function update(i: number, patch: Partial<Entry>) {
    setList((prev) => prev.map((e, j) => (j === i ? { ...e, ...patch } : e)));
  }

  async function finish() {
    setError(null);
    const clean = (arr: Entry[], kind: "dream" | "give") =>
      arr
        .filter((e) => e.description.trim().length >= 3)
        .map((e) => ({
          kind,
          description: e.description.trim(),
          category: e.category || null,
          tags: [],
        }));
    const entries = [...clean(dreams, "dream"), ...clean(gives, "give")];
    if (entries.length === 0) {
      setError("Write at least one dream so we have something to match.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/home/entries", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ entries }),
      });
      const json = (await res.json()) as { success: boolean; message?: string };
      if (!res.ok || !json.success) {
        setError(json.message ?? "Could not save. Try again.");
        return;
      }
      router.push("/home");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="dream-label">Step {step === "dreams" ? 1 : 2} of 2</p>
        <h1 className="font-display mt-2 text-[36px] leading-[1.05] tracking-[-0.01em] text-foreground">
          {step === "dreams"
            ? `${firstName ? `${firstName}, what` : "What"} are you after right now?`
            : "What can you offer someone else?"}
        </h1>
        <p className="mt-3 text-[15px] leading-[1.6] text-text-dim">
          {step === "dreams"
            ? "Be specific: who you want to meet, what you need, what a good outcome looks like. Up to three."
            : "Name the introduction, skill, time or resource. Concrete offers get matched faster. Up to three, none required."}
        </p>
      </div>

      <div className="flex flex-col gap-4">
        {list.map((entry, i) => (
          <div
            key={`${step}-${i}`}
            className="flex flex-col gap-2 border border-border bg-surface p-3"
          >
            <textarea
              className="min-h-[72px] w-full resize-y bg-transparent text-base leading-[1.5] sm:text-[15px] text-foreground outline-none placeholder:text-text-faint"
              placeholder={
                step === "dreams"
                  ? "e.g. an intro to two angels who back consumer health"
                  : "e.g. a line-by-line teardown of your deck, this week"
              }
              value={entry.description}
              maxLength={600}
              onChange={(e) => update(i, { description: e.target.value })}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                className="border border-border bg-surface px-2 py-1.5 text-[13px] text-text-dim"
                value={entry.category}
                onChange={(e) => update(i, { category: e.target.value })}
                aria-label="Category"
              >
                <option value="">Category (optional)</option>
                {HARP_CATEGORIES.map(([name]) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
              {list.length > 1 ? (
                <button
                  type="button"
                  className="text-[13px] text-text-faint hover:text-foreground"
                  onClick={() =>
                    setList((prev) => prev.filter((_, j) => j !== i))
                  }
                >
                  Remove
                </button>
              ) : null}
            </div>
          </div>
        ))}
        {list.length < 3 ? (
          <button
            type="button"
            className="self-start text-[14px] font-medium text-primary hover:underline"
            onClick={() => setList((prev) => [...prev, { ...EMPTY }])}
          >
            + Add another
          </button>
        ) : null}
      </div>

      {error ? <p className="text-[14px] text-[#a94840]">{error}</p> : null}

      <div className="flex items-center justify-between gap-3">
        {step === "gives" ? (
          <DreamButton
            variant="ghost"
            type="button"
            onClick={() => setStep("dreams")}
          >
            Back
          </DreamButton>
        ) : (
          <span />
        )}
        {step === "dreams" ? (
          <DreamButton
            type="button"
            onClick={() => {
              if (!dreams.some((d) => d.description.trim().length >= 3)) {
                setError(
                  "Write at least one dream so we have something to match.",
                );
                return;
              }
              setError(null);
              setStep("gives");
            }}
          >
            Continue <span aria-hidden="true">→</span>
          </DreamButton>
        ) : (
          <DreamButton type="button" onClick={finish} loading={busy}>
            Finish <span aria-hidden="true">→</span>
          </DreamButton>
        )}
      </div>
      <SectionLabel>
        Nothing here is public. People see it only when a match is made.
      </SectionLabel>
    </div>
  );
}

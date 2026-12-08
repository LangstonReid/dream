"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { fill } from "@/lib/copy/account";
import { home } from "@/lib/copy/home";
import { eventHref } from "@/lib/home-links";
import type { HomeEntry } from "@/lib/services/home.service";
import { useHomeBase } from "./home-base";
import { DreamButton, SectionLabel } from "./primitives";

interface Group {
  name: string;
  eventId: string | null;
  entries: HomeEntry[];
}

/**
 * Grouped by event, most recent first. Editing a copy edits only that
 * event's copy. Person-level entries (no event) are edited here too.
 */
export function EntriesEditor({
  groups,
}: {
  groups: Group[];
}): React.ReactElement {
  const router = useRouter();
  const { base, demo } = useHomeBase();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(entry: HomeEntry) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/home/entries", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind: entry.kind,
          id: entry.id,
          description: draft,
          category: entry.category,
        }),
      });
      const json = (await res.json()) as { success: boolean; message?: string };
      if (!res.ok || !json.success) {
        setError(json.message ?? "Could not save that change.");
        return;
      }
      setEditing(null);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  if (groups.length === 0) {
    return (
      <div className="mt-6 border border-dashed border-border-strong p-6 text-[14px] text-text-dim">
        {home.entries.none}{" "}
        <Link
          href="/join/onboarding"
          className="text-primary no-underline hover:underline"
        >
          Write your first dream →
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-6 flex flex-col gap-10">
      {groups.map((g) => (
        <section key={g.eventId ?? "none"}>
          <SectionLabel
            right={
              g.eventId ? (
                <Link
                  href={eventHref(base, demo, g.eventId)}
                  className="text-[13px] font-medium text-primary no-underline hover:underline"
                >
                  {home.event.open_room} →
                </Link>
              ) : demo ? null : (
                <Link
                  href="/join/onboarding"
                  className="text-[13px] font-medium text-primary no-underline hover:underline"
                >
                  + Add
                </Link>
              )
            }
          >
            {g.name}
          </SectionLabel>
          <ul className="grid gap-3 md:grid-cols-2">
            {g.entries.map((e) => {
              const isEditing = editing === e.id;
              return (
                <li
                  key={e.id}
                  className="flex flex-col gap-2 border border-border bg-surface p-4"
                >
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full"
                      style={{
                        background:
                          e.kind === "dream"
                            ? "var(--role-catcher)"
                            : "var(--role-maker)",
                      }}
                    />
                    <span className="dream-label">
                      {e.kind === "dream" ? "Dream" : "Give"}
                      {e.category ? ` · ${e.category}` : ""}
                    </span>
                  </div>
                  {isEditing ? (
                    <>
                      <textarea
                        className="min-h-[80px] w-full resize-y border border-border-strong bg-surface p-2 text-[15px] leading-[1.5] text-foreground outline-none focus:border-primary"
                        value={draft}
                        maxLength={600}
                        onChange={(ev) => setDraft(ev.target.value)}
                      />
                      {g.eventId ? (
                        <p className="text-[12px] text-text-faint">
                          {fill(home.entries.scope_note, { event: g.name })}
                        </p>
                      ) : null}
                      {error ? (
                        <p className="text-[13px] text-[#a94840]">{error}</p>
                      ) : null}
                      <div className="flex gap-2">
                        <DreamButton
                          type="button"
                          onClick={() => save(e)}
                          loading={busy}
                          className="px-4 py-2 text-[14px]"
                        >
                          Save
                        </DreamButton>
                        <DreamButton
                          type="button"
                          variant="ghost"
                          onClick={() => setEditing(null)}
                          className="px-4 py-2 text-[14px]"
                        >
                          Cancel
                        </DreamButton>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="text-[15px] leading-[1.5] text-foreground">
                        {e.description}
                      </p>
                      {demo ? null : (
                        <button
                          type="button"
                          className="self-start text-[13px] font-medium text-primary hover:underline"
                          onClick={() => {
                            setEditing(e.id);
                            setDraft(e.description);
                            setError(null);
                          }}
                        >
                          Edit
                        </button>
                      )}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

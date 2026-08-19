"use client";

import { ChevronDown, Heart, Sparkles, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/atoms/badge";

interface DreamOrGive {
  id: string;
  description: string;
  category: string | null;
  tags: string[] | null;
}

interface MyDreamsAndGivesProps {
  dreams: DreamOrGive[];
  gives: DreamOrGive[];
  /** Required so the widget can call the token-authed delete endpoints. */
  eventId: string;
  token: string;
}

function CountPill({ count }: { count: number }): React.ReactElement {
  return (
    <span className="inline-flex min-h-[22px] min-w-[22px] items-center justify-center rounded-full bg-surface-3 px-1.5 text-[11px] font-semibold text-muted-foreground">
      {count}
    </span>
  );
}

interface ItemCardProps {
  item: DreamOrGive;
  kind: "dream" | "give";
  deleting: boolean;
  onDelete: (id: string) => void;
}

function ItemCard({
  item,
  kind,
  deleting,
  onDelete,
}: ItemCardProps): React.ReactElement {
  return (
    <div className="rounded-lg border border-border bg-surface-2 px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <p className="mb-3 flex-1 break-words text-[15px] leading-relaxed text-foreground">
          {item.description}
        </p>
        <button
          type="button"
          onClick={() => onDelete(item.id)}
          disabled={deleting}
          aria-label={`Remove ${kind}`}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-muted-foreground/60 transition-colors hover:bg-danger-bg hover:text-danger-fg disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Trash2 size={14} />
        </button>
      </div>
      {(item.category || (item.tags && item.tags.length > 0)) && (
        <div className="flex flex-wrap gap-1.5">
          {item.category && (
            <Badge variant="primary" className="text-[10px]">
              {item.category}
            </Badge>
          )}
          {(item.tags ?? []).map((t) => (
            <span
              key={t}
              className="rounded bg-surface-3 px-1.5 py-0.5 text-[10px] text-muted-foreground"
            >
              {t}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function MyDreamsAndGives({
  dreams,
  gives,
  eventId,
  token,
}: MyDreamsAndGivesProps): React.ReactElement {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  async function deleteItem(kind: "dream" | "give", id: string) {
    if (pendingId) return;
    if (confirmId !== id) {
      setConfirmId(id);
      // Auto-clear the confirm prompt after a few seconds.
      setTimeout(() => setConfirmId((c) => (c === id ? null : c)), 4000);
      return;
    }
    setPendingId(id);
    try {
      const path = kind === "dream" ? "dreams" : "gives";
      const res = await fetch(
        `/api/event/${eventId}/${path}/${id}?token=${encodeURIComponent(token)}`,
        { method: "DELETE" },
      );
      const json = (await res.json()) as { success: boolean; message?: string };
      if (!json.success) {
        toast.error(json.message ?? "Could not remove. Please try again.");
        return;
      }
      toast.success(kind === "dream" ? "Dream removed." : "Give removed.");
      // Refresh the page-level data so any matches that were soft-deleted
      // disappear from the matches list at the same time.
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setPendingId(null);
      setConfirmId(null);
    }
  }

  const renderColumn = (
    kind: "dream" | "give",
    items: DreamOrGive[],
    emptyText: string,
  ) => (
    <div className="space-y-3 bg-surface p-5">
      <div className="mb-1 flex items-center justify-between gap-3">
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 font-heading">
          {kind === "dream" ? "Dreams" : "Gives"}
        </p>
        <CountPill count={items.length} />
      </div>
      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border/60 py-6 text-center text-xs italic text-muted-foreground/50">
          {emptyText}
        </p>
      ) : (
        items.map((item) => (
          <div key={item.id} className="space-y-1.5">
            <ItemCard
              item={item}
              kind={kind}
              deleting={pendingId === item.id}
              onDelete={(id) => deleteItem(kind, id)}
            />
            {confirmId === item.id && (
              <div className="flex items-center justify-end gap-1 px-1">
                <span className="text-[11px] text-muted-foreground italic mr-1">
                  Tap delete again to confirm.
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmId(null)}
                  className="text-[11px] font-medium text-muted-foreground hover:text-foreground"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );

  return (
    <div className="overflow-hidden rounded-lg border border-border-strong bg-surface">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-5 py-4 text-left transition-colors hover:bg-hover"
      >
        <span className="flex flex-wrap items-center gap-2 text-base font-semibold text-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles size={13} className="text-primary shrink-0" />
            My Dreams
          </span>
          <CountPill count={dreams.length} />
          <span className="text-muted-foreground/60 mx-0.5">&amp;</span>
          <span className="inline-flex items-center gap-1.5">
            <Heart size={13} className="text-primary shrink-0" />
            Gives
          </span>
          <CountPill count={gives.length} />
        </span>
        <ChevronDown
          size={16}
          className={[
            "ml-auto text-muted-foreground/70 shrink-0 transition-transform duration-200",
            open ? "rotate-180" : "rotate-0",
          ].join(" ")}
        />
      </button>

      {open && (
        <div className="grid grid-cols-1 gap-px border-t border-border/50 bg-border/50 lg:grid-cols-2">
          {renderColumn("dream", dreams, "No dreams added.")}
          {renderColumn("give", gives, "No gives added.")}
        </div>
      )}
    </div>
  );
}

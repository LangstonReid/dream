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
    <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-black/[0.06] text-[11px] font-semibold text-muted-foreground">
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
    <div className="bg-black/[0.03] border border-border/40 rounded-xl px-3.5 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-foreground leading-snug mb-1.5 flex-1">
          {item.description}
        </p>
        <button
          type="button"
          onClick={() => onDelete(item.id)}
          disabled={deleting}
          aria-label={`Remove ${kind}`}
          className="shrink-0 -mr-1 -mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground/60 hover:text-red-500 hover:bg-red-500/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Trash2 size={13} />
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
              className="text-[10px] text-muted-foreground bg-black/5 px-1.5 py-0.5 rounded"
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
    <div className="bg-white p-4 space-y-2.5">
      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 mb-1">
        {kind === "dream" ? "Dreams" : "Gives"}
      </p>
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground/50 italic text-center py-4">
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
    <div className="bg-white border border-border/60 rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center gap-2 px-5 py-3.5 text-left hover:bg-black/[0.015] transition-colors"
      >
        <span className="text-sm font-semibold text-foreground flex items-center gap-2 flex-wrap">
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
        <div className="border-t border-border/50 grid grid-cols-1 sm:grid-cols-2 gap-px bg-border/50">
          {renderColumn("dream", dreams, "No dreams added.")}
          {renderColumn("give", gives, "No gives added.")}
        </div>
      )}
    </div>
  );
}

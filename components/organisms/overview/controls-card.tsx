"use client";

/**
 * Zone B: the four things an organizer does to an event, and the five numbers
 * that say how it is going.
 *
 * These five numbers used to appear in the hero card, the Quick Stats sidebar,
 * the Event Recap card and the Operations card. This is the only copy now.
 */

import { Check, Copy, Lock, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/atoms/button";
import { Modal } from "@/components/atoms/modal";
import { eventClosed } from "@/lib/copy/event-closed";
import { relativeTime } from "@/lib/organizer/activity";
import { trackOrg } from "@/lib/organizer/analytics";

export interface HealthValue {
  label: string;
  value: string | number;
}

/** Pulses once when its number changes, never on first paint. */
function HealthRow({ item }: { item: HealthValue }): React.ReactElement {
  const [changed, setChanged] = useState(false);
  const previous = useRef(item.value);

  useEffect(() => {
    if (previous.current === item.value) return;
    previous.current = item.value;
    setChanged(true);
    const timer = setTimeout(() => setChanged(false), 900);
    return () => clearTimeout(timer);
  }, [item.value]);

  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <dt className="text-[13px] text-muted-foreground">{item.label}</dt>
      <dd
        className={[
          "text-[14px] font-bold tabular-nums transition-colors duration-300",
          changed
            ? "text-primary motion-safe:animate-pulse"
            : "text-foreground",
        ].join(" ")}
      >
        {item.value}
      </dd>
    </div>
  );
}

export function ControlsCard({
  eventId,
  eventName,
  inviteUrl,
  health,
  updatedAt,
  onEdit,
  onRefresh,
  onCloseEvent,
  onDelete,
  isClosing,
  isDeleting,
  canClose = true,
}: {
  eventId: string;
  eventName: string;
  inviteUrl: string;
  health: HealthValue[];
  updatedAt: string;
  onEdit: () => void;
  onRefresh: () => void;
  onCloseEvent: () => void;
  onDelete: () => void;
  isClosing?: boolean;
  isDeleting?: boolean;
  /** Only an active event can be closed. */
  canClose?: boolean;
}): React.ReactElement {
  const [copied, setCopied] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [typed, setTyped] = useState("");

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      trackOrg("org.invite_link_copied", {
        event_id: eventId,
        surface: "overview",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy the link. Please try again.");
    }
  }

  const actions = [
    {
      key: "copy",
      label: copied ? "Copied" : "Copy invite link",
      icon: copied ? Check : Copy,
      onClick: copyLink,
      tone: "" as const,
    },
    {
      key: "edit",
      label: "Edit event",
      icon: Pencil,
      onClick: onEdit,
      tone: "" as const,
    },
    ...(canClose
      ? [
          {
            key: "close",
            label: eventClosed.action,
            icon: Lock,
            onClick: () => setCloseOpen(true),
            tone: "" as const,
          },
        ]
      : []),
    {
      key: "delete",
      label: "Delete",
      icon: Trash2,
      onClick: () => setDeleteOpen(true),
      tone: "danger" as const,
    },
  ];

  return (
    <section className="flex flex-col rounded-lg border border-border bg-surface">
      <div className="grid grid-cols-2 gap-1.5 border-b border-border p-3 xl:grid-cols-4">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.key}
              type="button"
              onClick={action.onClick}
              className={[
                "flex flex-col items-center justify-center gap-1 rounded-sm border border-border px-2 py-2.5 text-[11px] font-semibold leading-tight transition-colors",
                action.tone === "danger"
                  ? "text-danger-fg hover:border-danger-fg hover:bg-danger-bg"
                  : "text-foreground hover:border-primary hover:bg-primary-tint",
              ].join(" ")}
            >
              <Icon size={15} className="shrink-0" />
              <span className="text-center">{action.label}</span>
            </button>
          );
        })}
      </div>

      <dl className="divide-y divide-border/60 px-4 py-2">
        {health.map((item) => (
          <HealthRow key={item.label} item={item} />
        ))}
      </dl>

      <footer className="mt-auto flex items-center justify-between gap-2 border-t border-border px-4 py-2">
        <span className="text-[12px] text-text-faint">
          Updated {relativeTime(updatedAt)}
        </span>
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Refresh counts"
          className="rounded-sm p-1.5 text-muted-foreground transition-colors hover:bg-hover hover:text-foreground"
        >
          <RefreshCw size={13} />
        </button>
      </footer>

      <Modal
        isOpen={closeOpen}
        onClose={() => setCloseOpen(false)}
        title={eventClosed.dialog.title}
      >
        <div className="px-6 py-5">
          <p className="text-[14px] leading-relaxed text-foreground">
            {eventClosed.dialog.body}
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCloseOpen(false)}
            >
              {eventClosed.dialog.cancel}
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={isClosing}
              onClick={() => {
                onCloseEvent();
                setCloseOpen(false);
              }}
            >
              {isClosing
                ? eventClosed.dialog.closing
                : eventClosed.dialog.confirm}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={deleteOpen}
        onClose={() => {
          setDeleteOpen(false);
          setTyped("");
        }}
        title="Delete this event?"
      >
        <div className="px-6 py-5">
          <p className="text-[14px] leading-relaxed text-foreground">
            This permanently deletes the event, its attendees' dreams and gives,
            and all matches. This cannot be undone.
          </p>
          <label className="mt-4 block">
            <span className="text-[12px] font-semibold text-muted-foreground">
              Type the event name to confirm
            </span>
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={eventName}
              className="mt-1 w-full rounded-sm border border-border bg-background px-3 py-2 text-[14px] text-foreground placeholder:text-text-faint focus:border-danger-fg focus:outline-none"
            />
          </label>
          <div className="mt-5 flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setDeleteOpen(false);
                setTyped("");
              }}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={typed.trim() !== eventName || isDeleting}
              onClick={onDelete}
              className="bg-danger-fg hover:bg-danger-fg/90"
            >
              {isDeleting ? "Deleting..." : "Delete event"}
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}

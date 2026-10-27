"use client";

/**
 * The Manage drawer.
 *
 * Everything the organizer knows about one attendee, in one place, so the
 * Attendees table can stay a table. Opened from a table row.
 */

import { Check, Copy, Mail, Send, Trash2 } from "lucide-react";
import { useState } from "react";

import { Avatar } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button";
import { Drawer } from "@/components/atoms/drawer";
import { useAttendeeDetail } from "@/lib/hooks/use-attendees";
import {
  type ActivityRow,
  relativeTime,
  renderActivity,
} from "@/lib/organizer/activity";
import {
  type AttendeeRow,
  type EntryView,
  entryViews,
} from "@/lib/organizer/attendee-rows";
import {
  ATTENDEE_STATUS_META,
  attendeeStatus,
  categoryLabel,
  roleDotClass,
} from "@/lib/organizer/vocabulary";
import { safeHref } from "@/lib/safe-href";
import type { Match } from "@/types/entities";

function Stat({
  label,
  value,
}: {
  label: string;
  value: string;
}): React.ReactElement {
  return (
    <div className="rounded-sm border border-border bg-surface-2 px-3 py-2">
      <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-text-faint">
        {label}
      </p>
      <p className="mt-0.5 truncate text-[14px] font-bold text-foreground">
        {value}
      </p>
    </div>
  );
}

function EntryList({
  title,
  side,
  entries,
  onOpenMatch,
}: {
  title: string;
  side: "dream" | "give";
  entries: EntryView[];
  onOpenMatch: (matchId: string) => void;
}): React.ReactElement {
  return (
    <section>
      <h3 className="text-[13px] font-bold text-heading">{title}</h3>
      {entries.length === 0 ? (
        <p className="mt-1.5 text-[13px] text-muted-foreground">
          Nothing shared yet.
        </p>
      ) : (
        <ul className="mt-2 space-y-2.5">
          {entries.map((entry) => (
            <li key={entry.id} className="rounded-sm border border-border p-3">
              <p className="text-[13px] leading-relaxed text-foreground">
                {entry.description}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-surface-3 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                  {categoryLabel(entry.category)}
                </span>
                {entry.tags.slice(0, 3).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-text-faint"
                  >
                    {tag}
                  </span>
                ))}
                {entry.matchId ? (
                  <button
                    type="button"
                    onClick={() => onOpenMatch(entry.matchId as string)}
                    className="ml-auto inline-flex items-center gap-1 rounded-full bg-success-bg px-2 py-0.5 text-[11px] font-semibold text-success-fg"
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${roleDotClass(side === "give" ? "maker" : "catcher")}`}
                    />
                    Matched
                  </button>
                ) : (
                  <span className="ml-auto rounded-full bg-surface-3 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                    Unmatched
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function AttendeeDrawer({
  eventId,
  row,
  matches,
  activity,
  onClose,
  onReinvite,
  onRemove,
  onOpenMatch,
}: {
  eventId: string;
  /** The attendee being managed. Null keeps the drawer closed. */
  row: AttendeeRow | null;
  matches: Match[];
  /** The event's recent activity. The drawer picks out this attendee's rows. */
  activity: ActivityRow[];
  onClose: () => void;
  onReinvite: (attendeeId: string) => void;
  onRemove: (row: AttendeeRow) => void;
  onOpenMatch: (matchId: string) => void;
}): React.ReactElement {
  const [copied, setCopied] = useState(false);
  const {
    data: detail,
    isLoading,
    isError,
  } = useAttendeeDetail(eventId, row?.attendee.id ?? null);

  // Nothing selected: render a closed drawer so the component keeps a stable
  // identity between openings rather than remounting.
  if (!row) {
    return (
      <Drawer open={false} onClose={onClose} title="">
        {null}
      </Drawer>
    );
  }

  const { attendee } = row;
  const status = attendeeStatus(attendee);
  const meta = ATTENDEE_STATUS_META[status];
  const website = safeHref(detail?.profile?.personalLink);
  const dreams = entryViews(detail?.dreams ?? [], matches, "dreamId");
  const gives = entryViews(detail?.gives ?? [], matches, "giveId");
  const email = attendee.email.toLowerCase();
  const recent = renderActivity(
    activity.filter(
      (item) =>
        item.actorKind === "attendee" &&
        item.actorEmail?.toLowerCase() === email,
    ),
  ).slice(0, 8);

  return (
    <Drawer
      open
      onClose={onClose}
      title={attendee.name}
      width={520}
      footer={
        <div className="flex flex-wrap gap-2">
          <a
            href={`mailto:${attendee.email}`}
            className="inline-flex items-center gap-1.5 rounded-sm bg-primary px-3 py-2 text-[13px] font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            <Mail size={14} aria-hidden="true" />
            Email attendee
          </a>
          {status === "invited" && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onReinvite(attendee.id)}
            >
              <span className="inline-flex items-center gap-1.5">
                <Send size={14} aria-hidden="true" />
                Re-invite
              </span>
            </Button>
          )}
          <button
            type="button"
            onClick={() => onRemove(row)}
            className="ml-auto inline-flex items-center gap-1.5 rounded-sm border border-danger-fg px-3 py-2 text-[13px] font-semibold text-danger-fg transition-colors hover:bg-danger-bg"
          >
            <Trash2 size={14} aria-hidden="true" />
            Remove from event
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        <section className="flex gap-4">
          <Avatar
            name={attendee.name}
            email={attendee.email}
            photoUrl={detail?.profile?.photoUrl ?? attendee.photoUrl}
            size="xl"
            className="shrink-0"
          />
          <div className="min-w-0">
            <span
              className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${meta.className}`}
            >
              {meta.label}
            </span>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(attendee.email);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                } catch {
                  // Clipboard can be blocked; the address is on screen to copy.
                }
              }}
              className="mt-1.5 flex items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
            >
              {attendee.email}
              {copied ? (
                <Check size={13} className="text-success-fg" />
              ) : (
                <Copy size={13} />
              )}
              <span className="sr-only">
                {copied ? "Copied" : "Copy email"}
              </span>
            </button>
            {detail?.profile?.occupation && (
              <p className="mt-1 text-[13px] text-foreground">
                {detail.profile.occupation}
              </p>
            )}
            <p className="mt-1 text-[12px] text-text-faint">
              {attendee.onboardingCompletedAt
                ? `Joined ${new Date(attendee.onboardingCompletedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
                : `Invited ${new Date(attendee.invitedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`}
            </p>
            {website && (
              <p className="mt-1.5">
                <a
                  href={website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[12px] font-medium text-primary underline underline-offset-4"
                >
                  Website
                </a>
              </p>
            )}
          </div>
        </section>

        <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Matches" value={String(row.matchCount)} />
          <Stat label="Connections" value={String(row.connectionCount)} />
          <Stat
            label="Dreams"
            value={isLoading ? "..." : String(dreams.length)}
          />
          <Stat
            label="Gives"
            value={isLoading ? "..." : String(gives.length)}
          />
        </section>

        {isError ? (
          <p className="text-[13px] text-danger-fg">
            Could not load this attendee's dreams and gives.
          </p>
        ) : isLoading ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1].map((block) => (
              <div
                key={block}
                className="h-24 rounded-sm border border-border bg-surface-2 motion-safe:animate-pulse"
              />
            ))}
          </div>
        ) : (
          <>
            <EntryList
              title="Dreams"
              side="dream"
              entries={dreams}
              onOpenMatch={onOpenMatch}
            />
            <EntryList
              title="Gives"
              side="give"
              entries={gives}
              onOpenMatch={onOpenMatch}
            />
          </>
        )}

        <section>
          <h3 className="text-[13px] font-bold text-heading">
            Recent activity
          </h3>
          {recent.length === 0 ? (
            <p className="mt-1.5 text-[13px] text-muted-foreground">
              Nothing recorded yet.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-border/60">
              {recent.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-1.5 text-[13px]"
                >
                  <span className="truncate text-muted-foreground">
                    {item.phrase}
                  </span>
                  <span className="shrink-0 text-[11px] text-text-faint">
                    {relativeTime(item.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Drawer>
  );
}

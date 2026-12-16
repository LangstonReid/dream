"use client";

/**
 * Attendees.
 *
 * Header actions, a filter bar, a table and pagination. The filter, search,
 * page and the attendee being managed all live in the URL, so refresh and the
 * back button behave.
 */

import { format, parseISO } from "date-fns";
import {
  Check,
  Copy,
  Link as LinkIcon,
  Search,
  Send,
  Settings2,
  Trash2,
  Upload,
} from "lucide-react";
import {
  notFound,
  useParams,
  useRouter,
  useSearchParams,
} from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Avatar } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button";
import { Modal } from "@/components/atoms/modal";
import { Tooltip } from "@/components/atoms/tooltip";
import {
  PAGE_SIZES,
  TablePagination,
} from "@/components/molecules/table-pagination";
import { BulkInviteModal } from "@/components/organisms/bulk-invite-modal/bulk-invite-modal";
import { AttendeeDrawer } from "@/components/organisms/overview/attendee-drawer";
import { attendeesTable as tableCopy } from "@/lib/copy/organizer-shell";
import {
  useAddAttendee,
  useAttendees,
  useDeleteAttendee,
  useResendInvite,
} from "@/lib/hooks/use-attendees";
import { useDreamsByEvent } from "@/lib/hooks/use-dreams";
import { useEvent, useEventActivity } from "@/lib/hooks/use-events";
import { useGivesByEvent } from "@/lib/hooks/use-gives";
import { useMatchesByEvent } from "@/lib/hooks/use-matches";
import { AppearanceProvider, useAppearance } from "@/lib/organizer/appearance";
import {
  type AttendeeRow,
  buildAttendeeRows,
} from "@/lib/organizer/attendee-rows";
import {
  ATTENDEE_STATUS_META,
  type AttendeeStatus,
  attendeeStatus,
} from "@/lib/organizer/vocabulary";

type StatusFilter = AttendeeStatus | "all";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function nameFromEmail(email: string): string {
  const local = email.split("@")[0] || "Attendee";
  return local
    .split(/[._-]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/** Each attendee's entries, in the order they wrote them. */
function entriesByAttendee(
  entries: Array<{ attendeeId: string | null; description: string }>,
): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const entry of entries) {
    if (!entry.attendeeId || !entry.description.trim()) continue;
    const list = map.get(entry.attendeeId) ?? [];
    list.push(entry.description.trim());
    map.set(entry.attendeeId, list);
  }
  return map;
}

/** The first entry, two lines at most, and how many more there are. */
function FirstEntry({ entries }: { entries?: string[] }): React.ReactElement {
  if (!entries || entries.length === 0) {
    return (
      <span className="text-[12px] text-text-faint">{tableCopy.none}</span>
    );
  }
  return (
    <span className="block">
      <span className="line-clamp-2 text-[13px] leading-snug text-muted-foreground">
        {entries[0]}
      </span>
      {entries.length > 1 ? (
        <span className="mt-0.5 block text-[11px] text-text-faint">
          {tableCopy.more(entries.length - 1)}
        </span>
      ) : null}
    </span>
  );
}

function AttendeesPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { rowHeight } = useAppearance();

  const { data: event, isLoading, isError } = useEvent(id);
  const {
    data: attendees,
    isLoading: attendeesLoading,
    isError: attendeesError,
    refetch: refetchAttendees,
  } = useAttendees(id);
  const { data: matches = [] } = useMatchesByEvent(id);
  const { data: dreams = [] } = useDreamsByEvent(id);
  const { data: gives = [] } = useGivesByEvent(id);
  const dreamsBy = useMemo(() => entriesByAttendee(dreams), [dreams]);
  const givesBy = useMemo(() => entriesByAttendee(gives), [gives]);
  const { data: activity = [] } = useEventActivity(id);
  const addAttendee = useAddAttendee(id);
  const resendInvite = useResendInvite(id);
  const deleteAttendee = useDeleteAttendee(id);

  const rows = useMemo(
    () => buildAttendeeRows(attendees ?? [], matches),
    [attendees, matches],
  );

  // Filters live in the URL.
  const statusParam = searchParams.get("status");
  const status: StatusFilter =
    statusParam === "invited" || statusParam === "complete"
      ? statusParam
      : "all";
  const query = searchParams.get("q") ?? "";
  const sizeParam = Number(searchParams.get("size"));
  const pageSize = PAGE_SIZES.includes(sizeParam) ? sizeParam : PAGE_SIZES[0];
  const manageId = searchParams.get("manage");

  const setParam = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(patch)) {
        if (value === null || value === "") next.delete(key);
        else next.set(key, value);
      }
      // Any change to what is being filtered puts us back on page one.
      if (!("page" in patch) && !("manage" in patch)) next.delete("page");
      router.replace(`?${next.toString()}`, { scroll: false });
    },
    [router, searchParams],
  );

  const [search, setSearch] = useState(query);
  useEffect(() => {
    const timer = setTimeout(() => {
      if (search !== query) setParam({ q: search || null });
    }, 200);
    return () => clearTimeout(timer);
  }, [search, query, setParam]);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmails, setInviteEmails] = useState("");
  const [inviting, setInviting] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);
  const [removing, setRemoving] = useState<AttendeeRow | null>(null);

  const counts = useMemo(
    () => ({
      all: rows.length,
      invited: rows.filter((r) => attendeeStatus(r.attendee) === "invited")
        .length,
      complete: rows.filter((r) => attendeeStatus(r.attendee) === "complete")
        .length,
    }),
    [rows],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter(({ attendee }) => {
      if (status !== "all" && attendeeStatus(attendee) !== status) return false;
      if (!needle) return true;
      const words = [
        ...(dreamsBy.get(attendee.id) ?? []),
        ...(givesBy.get(attendee.id) ?? []),
      ];
      return (
        attendee.name.toLowerCase().includes(needle) ||
        attendee.email.toLowerCase().includes(needle) ||
        words.some((w) => w.toLowerCase().includes(needle))
      );
    });
  }, [rows, status, query, dreamsBy, givesBy]);

  const lastPage = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(
    Math.max(1, Number(searchParams.get("page")) || 1),
    lastPage,
  );
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);
  const managed = rows.find((row) => row.attendee.id === manageId) ?? null;

  async function copyInviteLink() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/event/${id}/join`,
      );
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast.error("Could not copy the link. Please try again.");
    }
  }

  async function copyEmail(attendeeId: string, email: string) {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedEmail(attendeeId);
      setTimeout(() => setCopiedEmail(null), 2000);
    } catch {
      toast.error("Could not copy the email. Please try again.");
    }
  }

  async function sendInvites() {
    const emails = [
      ...new Set(
        inviteEmails
          .split(/[,\n]/)
          .map((value) => value.trim().toLowerCase())
          .filter(Boolean),
      ),
    ];
    if (emails.length === 0) return;

    const invalid = emails.find((email) => !EMAIL_PATTERN.test(email));
    if (invalid) {
      toast.error(`${invalid} is not a valid email address.`);
      return;
    }
    const existing = new Set(rows.map((r) => r.attendee.email.toLowerCase()));
    const duplicate = emails.find((email) => existing.has(email));
    if (duplicate) {
      toast.error(`${duplicate} is already an attendee.`);
      return;
    }

    setInviting(true);
    let sent = 0;
    let firstError: string | null = null;
    // One at a time: each invite sends an email, and a failure on one address
    // should not stop the rest.
    for (const email of emails) {
      try {
        await addAttendee.mutateAsync({ name: nameFromEmail(email), email });
        sent += 1;
      } catch (err) {
        firstError ??= err instanceof Error ? err.message : "Invite failed.";
      }
    }
    setInviting(false);

    if (sent > 0) {
      toast.success(
        `Invite sent to ${sent} ${sent === 1 ? "person" : "people"}.`,
      );
    }
    if (firstError) {
      toast.error(
        sent === emails.length
          ? firstError
          : `${emails.length - sent} could not be invited. ${firstError}`,
      );
      return;
    }
    setInviteOpen(false);
    setInviteEmails("");
  }

  async function reinvite(attendeeId: string) {
    const email = rows.find((r) => r.attendee.id === attendeeId)?.attendee
      .email;
    try {
      const result = await resendInvite.mutateAsync(attendeeId);
      toast.success(result.message ?? `Invitation resent to ${email}.`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not send that invite.",
      );
    }
  }

  function confirmRemove() {
    if (!removing) return;
    const { attendee } = removing;
    deleteAttendee.mutate(attendee.id, {
      onSuccess: () => {
        toast.success(`${attendee.name} removed.`);
        setRemoving(null);
        if (manageId === attendee.id) setParam({ manage: null });
      },
      onError: (err) =>
        toast.error(
          err instanceof Error ? err.message : "Could not remove attendee.",
        ),
    });
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="h-16 border-b border-border bg-surface" />
        <div className="mx-auto max-w-[1440px] p-4 sm:p-8">
          <div className="h-[520px] rounded-lg border border-border bg-surface motion-safe:animate-pulse" />
        </div>
      </div>
    );
  }
  if (isError || !event) notFound();

  const filters: Array<{ id: StatusFilter; label: string; count: number }> = [
    { id: "all", label: "All", count: counts.all },
    { id: "invited", label: "Invited", count: counts.invited },
    { id: "complete", label: "Profile complete", count: counts.complete },
  ];
  const filtering = Boolean(query) || status !== "all";

  return (
    <div className="min-h-screen bg-background">
      <main className="mx-auto max-w-[1440px] space-y-4 p-4 sm:p-6 lg:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[22px] font-bold text-heading">
            Manage attendees
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => setInviteOpen((open) => !open)}>
              <span className="inline-flex items-center gap-1.5">
                <Send size={14} aria-hidden="true" />
                Invite by email
              </span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setBulkOpen(true)}
            >
              <span className="inline-flex items-center gap-1.5">
                <Upload size={14} aria-hidden="true" />
                Bulk upload
              </span>
            </Button>
            <Button variant="outline" size="sm" onClick={copyInviteLink}>
              <span className="inline-flex items-center gap-1.5">
                {copiedLink ? (
                  <Check size={14} aria-hidden="true" />
                ) : (
                  <LinkIcon size={14} aria-hidden="true" />
                )}
                {copiedLink ? "Copied" : "Copy invite link"}
              </span>
            </Button>
          </div>
        </div>

        {inviteOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendInvites();
            }}
            className="flex flex-wrap items-end gap-2 rounded-lg border border-border bg-surface p-4"
          >
            <label className="min-w-0 flex-1 basis-full sm:min-w-[260px] sm:basis-0">
              <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-text-faint">
                Email addresses
              </span>
              <input
                value={inviteEmails}
                onChange={(e) => setInviteEmails(e.target.value)}
                placeholder="one@example.com, two@example.com"
                // biome-ignore lint/a11y/noAutofocus: the field was just opened by the button above.
                autoFocus
                className="mt-1 w-full rounded-sm border border-border bg-background px-3 py-2 text-[14px] text-foreground placeholder:text-text-faint focus:border-primary focus:outline-none"
              />
            </label>
            <Button size="sm" type="submit" disabled={inviting}>
              {inviting ? "Sending..." : "Send invite"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setInviteOpen(false)}
            >
              Cancel
            </Button>
          </form>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex max-w-full overflow-x-auto rounded-sm border border-border bg-surface-2 p-0.5">
            {filters.map((filter) => (
              <button
                key={filter.id}
                type="button"
                onClick={() =>
                  setParam({ status: filter.id === "all" ? null : filter.id })
                }
                aria-pressed={status === filter.id}
                className={[
                  "shrink-0 whitespace-nowrap rounded-[3px] px-3 py-1.5 text-[12px] font-semibold transition-colors",
                  status === filter.id
                    ? "bg-surface text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                ].join(" ")}
              >
                {filter.label} ({filter.count})
              </button>
            ))}
          </div>

          <label className="relative w-full min-w-0 sm:w-auto sm:min-w-[240px]">
            <Search
              size={15}
              aria-hidden="true"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-text-faint"
            />
            <span className="sr-only">Search attendees</span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tableCopy.searchPlaceholder}
              className="w-full rounded-sm border border-border bg-surface py-2 pl-9 pr-3 text-[13px] text-foreground placeholder:text-text-faint focus:border-primary focus:outline-none"
            />
          </label>
        </div>

        <div
          data-tour="attendees"
          className="overflow-hidden rounded-lg border border-border bg-surface"
        >
          <table className="w-full border-collapse max-md:block">
            <thead className="sticky top-0 z-10 bg-surface-2 max-md:hidden">
              <tr className="text-left text-[11px] font-bold uppercase tracking-[0.08em] text-text-faint">
                <th className="w-[24%] px-4 py-2.5">Attendee</th>
                <th className="w-[26%] px-3 py-2.5">{tableCopy.dream}</th>
                <th className="w-[26%] px-3 py-2.5">{tableCopy.give}</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Matches</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border max-md:block">
              {attendeesLoading ? (
                [0, 1, 2, 3, 4].map((row) => (
                  <tr key={row} className="max-md:block">
                    <td colSpan={6} className="px-4 py-3 max-md:block">
                      <div className="h-5 rounded bg-surface-3 motion-safe:animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : attendeesError ? (
                <tr className="max-md:block">
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center max-md:block"
                  >
                    <p className="text-[13px] text-muted-foreground">
                      Could not load attendees.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void refetchAttendees()}
                      className="mt-3"
                    >
                      Try again
                    </Button>
                  </td>
                </tr>
              ) : paged.length === 0 ? (
                <tr className="max-md:block">
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center max-md:block"
                  >
                    <p className="text-[13px] text-muted-foreground">
                      {filtering
                        ? "No attendees match this filter."
                        : "No attendees yet. Invite someone to get started."}
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        if (filtering) {
                          setSearch("");
                          setParam({ status: null, q: null });
                        } else {
                          setInviteOpen(true);
                        }
                      }}
                      className="mt-3"
                    >
                      {filtering ? "Clear filters" : "Invite by email"}
                    </Button>
                  </td>
                </tr>
              ) : (
                paged.map((row) => {
                  const { attendee } = row;
                  const rowStatus = attendeeStatus(attendee);
                  const meta = ATTENDEE_STATUS_META[rowStatus];
                  return (
                    <tr
                      key={attendee.id}
                      style={{ height: rowHeight }}
                      onClick={() => setParam({ manage: attendee.id })}
                      // Pointer convenience only. The Manage button in the
                      // actions column is the keyboard and screen reader path.
                      className="cursor-pointer transition-colors hover:bg-hover max-md:flex max-md:!h-auto max-md:flex-wrap max-md:items-center max-md:gap-x-3 max-md:gap-y-2 max-md:px-4 max-md:py-3"
                    >
                      <td className="px-4 py-1.5 max-md:basis-full max-md:p-0">
                        <div className="flex items-center gap-2.5">
                          <Avatar
                            name={attendee.name}
                            email={attendee.email}
                            photoUrl={attendee.photoUrl}
                            size="sm"
                            className="shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-semibold text-foreground">
                              {attendee.name}
                            </p>
                            <p className="truncate text-[12px] text-muted-foreground">
                              {attendee.email}
                            </p>
                            <p className="truncate text-[11px] text-text-faint">
                              {attendee.onboardingCompletedAt
                                ? tableCopy.joined(
                                    format(
                                      parseISO(attendee.onboardingCompletedAt),
                                      "MMM d, yyyy",
                                    ),
                                  )
                                : tableCopy.invited(
                                    format(
                                      parseISO(attendee.invitedAt),
                                      "MMM d",
                                    ),
                                  )}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 align-top max-md:basis-full max-md:p-0">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-text-faint md:hidden">
                          {tableCopy.dream}
                        </span>
                        <FirstEntry entries={dreamsBy.get(attendee.id)} />
                      </td>
                      <td className="px-3 py-3 align-top max-md:basis-full max-md:p-0">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-text-faint md:hidden">
                          {tableCopy.give}
                        </span>
                        <FirstEntry entries={givesBy.get(attendee.id)} />
                      </td>
                      <td className="px-3 py-1.5 max-md:p-0">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-3 py-1.5 text-right text-[13px] tabular-nums text-muted-foreground max-md:p-0">
                        <span className="md:hidden">Matches: </span>
                        {row.matchCount}
                      </td>
                      {/* Keeps a button press from also opening the drawer. */}
                      <td
                        className="px-4 py-1.5 max-md:ml-auto max-md:p-0"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-0.5">
                          <Tooltip label="Manage">
                            <button
                              type="button"
                              aria-label={`Manage ${attendee.name}`}
                              onClick={() => setParam({ manage: attendee.id })}
                              className="rounded-sm p-1.5 text-muted-foreground transition-colors hover:bg-surface-3 hover:text-foreground"
                            >
                              <Settings2 size={15} />
                            </button>
                          </Tooltip>
                          <Tooltip
                            label={
                              copiedEmail === attendee.id
                                ? "Copied"
                                : "Copy email"
                            }
                          >
                            <button
                              type="button"
                              aria-label={`Copy ${attendee.name}'s email`}
                              onClick={() =>
                                void copyEmail(attendee.id, attendee.email)
                              }
                              className="rounded-sm p-1.5 text-muted-foreground transition-colors hover:bg-surface-3 hover:text-foreground"
                            >
                              {copiedEmail === attendee.id ? (
                                <Check size={15} className="text-success-fg" />
                              ) : (
                                <Copy size={15} />
                              )}
                            </button>
                          </Tooltip>
                          {rowStatus === "invited" && (
                            <Tooltip label="Re-invite">
                              <button
                                type="button"
                                aria-label={`Re-invite ${attendee.name}`}
                                disabled={resendInvite.isPending}
                                onClick={() => void reinvite(attendee.id)}
                                className="rounded-sm p-1.5 text-muted-foreground transition-colors hover:bg-surface-3 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <Send size={15} />
                              </button>
                            </Tooltip>
                          )}
                          <Tooltip label="Remove">
                            <button
                              type="button"
                              aria-label={`Remove ${attendee.name}`}
                              onClick={() => setRemoving(row)}
                              className="rounded-sm p-1.5 text-muted-foreground transition-colors hover:bg-danger-bg hover:text-danger-fg"
                            >
                              <Trash2 size={15} />
                            </button>
                          </Tooltip>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>

          <TablePagination
            page={page}
            pageSize={pageSize}
            total={filtered.length}
            noun="attendees"
            onPage={(next) => setParam({ page: String(next) })}
            onPageSize={(size) => setParam({ size: String(size), page: null })}
          />
        </div>
      </main>

      <AttendeeDrawer
        eventId={id}
        row={managed}
        matches={matches}
        activity={activity}
        onClose={() => setParam({ manage: null })}
        onReinvite={(attendeeId) => void reinvite(attendeeId)}
        onRemove={setRemoving}
        onOpenMatch={() => router.push(`/dashboard/events/${id}/matches`)}
      />

      <BulkInviteModal
        event={event}
        isOpen={bulkOpen}
        onClose={() => setBulkOpen(false)}
      />

      <Modal
        isOpen={removing !== null}
        onClose={() => setRemoving(null)}
        title="Remove attendee"
      >
        <div className="px-6 py-5">
          <p className="text-[14px] leading-relaxed text-foreground">
            Remove {removing?.attendee.name} from this event? This permanently
            deletes their profile, dreams and gives, and every match and message
            they are part of. It cannot be undone. They are not notified.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRemoving(null)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={deleteAttendee.isPending}
              onClick={confirmRemove}
              className="bg-danger-fg hover:bg-danger-fg/90"
            >
              {deleteAttendee.isPending ? "Removing..." : "Remove"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default function EventAttendeesPage(): React.ReactElement {
  return (
    <AppearanceProvider>
      <AttendeesPage />
    </AppearanceProvider>
  );
}

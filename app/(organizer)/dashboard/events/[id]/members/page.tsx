"use client";

import { format, parseISO } from "date-fns";
import {
  AlertTriangle,
  Link as LinkIcon,
  Mail,
  Search,
  Send,
  SlidersHorizontal,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { notFound, useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Avatar } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button";
import { Modal } from "@/components/atoms/modal";
import { EventQuickStats } from "@/components/molecules/event-quick-stats/event-quick-stats";
import { AttendeeDetailModal } from "@/components/organisms/attendee-detail-modal/attendee-detail-modal";
import { BulkInviteModal } from "@/components/organisms/bulk-invite-modal/bulk-invite-modal";
import { OrganizerEventHeader } from "@/components/organisms/organizer-event-header/organizer-event-header";
import {
  useAddAttendee,
  useAttendees,
  useDeleteAttendee,
  useResendInvite,
} from "@/lib/hooks/use-attendees";
import { useEvent, useEventStats } from "@/lib/hooks/use-events";
import type { Attendee } from "@/types/entities";

type InviteTab = "manual" | "bulk" | "share";
type StatusFilter = "all" | "invited" | "joined" | "complete";

const pageSize = 6;
const avatarColors = ["#c1845a", "#8fa89c", "#a99ca1", "#caa978"];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A";
  return parts
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function deriveNameFromEmail(email: string): string {
  const local = email.split("@")[0] || "Attendee";
  return local
    .split(/[._-]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function statValue(value: number | undefined): string {
  return typeof value === "number" ? value.toLocaleString() : "--";
}

export default function EventMembersPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const {
    data: event,
    isLoading: eventLoading,
    isError,
    refetch: refetchEvent,
  } = useEvent(id);
  const {
    data: attendees = [],
    isLoading: attendeesLoading,
    refetch: refetchAttendees,
  } = useAttendees(id);
  const { data: stats, refetch: refetchStats } = useEventStats(id);
  const addAttendee = useAddAttendee(id);
  const resendInvite = useResendInvite(id);
  const { mutate: deleteAttendee, isPending: isDeleting } =
    useDeleteAttendee(id);

  const [bulkOpen, setBulkOpen] = useState(false);
  const [inviteTab, setInviteTab] = useState<InviteTab>("manual");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [managingAttendeeId, setManagingAttendeeId] = useState<string | null>(
    null,
  );
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(
    null,
  );
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);

  const invitedCount = attendees.filter((a) => !a.onboardingCompleted).length;
  const joinedCount = attendees.filter((a) => a.onboardingCompleted).length;
  const completeCount = joinedCount;

  const filtered = useMemo(() => {
    return attendees.filter((attendee) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        attendee.name.toLowerCase().includes(q) ||
        attendee.email.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "invited" && !attendee.onboardingCompleted) ||
        ((statusFilter === "joined" || statusFilter === "complete") &&
          attendee.onboardingCompleted);
      return matchesSearch && matchesStatus;
    });
  }, [attendees, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * pageSize;
  const visibleAttendees = filtered.slice(pageStart, pageStart + pageSize);
  const confirmingAttendee = confirmingDeleteId
    ? (attendees.find((a) => a.id === confirmingDeleteId) ?? null)
    : null;

  async function handleInlineInvite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextEmail = email.trim().toLowerCase();
    const nextName = name.trim() || deriveNameFromEmail(nextEmail);

    if (!nextEmail) {
      toast.error("Please enter an attendee email.");
      return;
    }

    try {
      const result = await addAttendee.mutateAsync({
        email: nextEmail,
        name: nextName,
      });
      toast.success(result.message ?? `Invitation sent to ${nextEmail}.`);
      setEmail("");
      setName("");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to add attendee.",
      );
    }
  }

  function handleConfirmDelete() {
    if (!confirmingDeleteId) return;
    deleteAttendee(confirmingDeleteId, {
      onSuccess: () => {
        toast.success("Attendee removed.");
        setConfirmingDeleteId(null);
      },
      onError: (err) => {
        toast.error(
          err instanceof Error ? err.message : "Failed to remove attendee.",
        );
      },
    });
  }

  async function handleResend(attendeeId: string, attendeeEmail: string) {
    try {
      const result = await resendInvite.mutateAsync(attendeeId);
      toast.success(result.message ?? `Invitation resent to ${attendeeEmail}.`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to resend invitation.",
      );
    }
  }

  async function handleCopyShareLink() {
    const url = `${window.location.origin}/event/${id}/join`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Event join link copied.");
    } catch {
      toast.error("Could not copy the share link.");
    }
  }

  function handleRefresh() {
    refetchEvent();
    refetchAttendees();
    refetchStats();
    toast.success("Attendees refreshed.");
  }

  function setFilter(nextFilter: StatusFilter) {
    setStatusFilter(nextFilter);
    setPage(1);
  }

  function setSearchValue(nextSearch: string) {
    setSearch(nextSearch);
    setPage(1);
  }

  if (eventLoading && !event) {
    return (
      <div className="mx-auto max-w-5xl animate-pulse space-y-5">
        <div className="h-20 rounded-lg bg-surface-2" />
        <div className="h-56 rounded-lg bg-surface-2" />
        <div className="h-72 rounded-lg bg-surface-2" />
      </div>
    );
  }

  if (isError || !event) {
    notFound();
  }

  if (attendeesLoading) {
    return (
      <div className="min-h-screen w-full min-w-0 bg-background pb-12">
        <OrganizerEventHeader
          eventId={id}
          eventName={event.name}
          eventDateLabel={
            event.eventDate
              ? format(parseISO(event.eventDate), "MMMM d, yyyy")
              : "Date not set"
          }
          status={event.status}
          activeTab="attendees"
          backHref={`/dashboard/events/${id}`}
        />

        <main className="mx-auto w-full max-w-[1320px] px-5 py-6 sm:px-8">
          <div className="animate-pulse space-y-5">
            <div className="h-20 rounded-lg bg-surface-2" />
            <div className="h-56 rounded-lg bg-surface-2" />
            <div className="h-72 rounded-lg bg-surface-2" />
          </div>
        </main>
      </div>
    );
  }

  const eventDateLabel = event.eventDate
    ? format(parseISO(event.eventDate), "MMMM d, yyyy")
    : "Date not set";

  return (
    <div className="min-h-screen w-full min-w-0 bg-background pb-12">
      <OrganizerEventHeader
        eventId={id}
        eventName={event.name}
        eventDateLabel={eventDateLabel}
        status={event.status}
        activeTab="attendees"
        backHref={`/dashboard/events/${id}`}
      />

      <main className="mx-auto grid w-full max-w-[1320px] gap-6 px-5 py-6 sm:px-8 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="min-w-0 space-y-6">
          <section className="rounded-lg border border-border-strong bg-surface-2 p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <Users size={16} className="text-primary" />
                <h2 className="text-xl font-semibold text-foreground">
                  Manage Attendees
                </h2>
              </div>
              <span className="rounded-full border border-border-strong bg-surface px-4 py-1.5 text-sm text-muted-foreground">
                {attendees.length.toLocaleString()} Invited
              </span>
              <span className="rounded-full border border-border-strong bg-surface px-4 py-1.5 text-sm text-muted-foreground">
                {joinedCount.toLocaleString()} Joined
              </span>
              <span className="rounded-full border border-border-strong bg-surface px-4 py-1.5 text-sm text-muted-foreground">
                {completeCount.toLocaleString()} Complete
              </span>
            </div>

            <div className="mb-5 inline-flex max-w-full overflow-hidden rounded-lg border border-border-strong bg-surface">
              {[
                ["manual", "Manual Invite"],
                ["bulk", "Bulk Upload"],
                ["share", "Share Link"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setInviteTab(value as InviteTab);
                    if (value === "bulk") setBulkOpen(true);
                  }}
                  className={[
                    "px-5 py-3 text-sm font-medium transition-colors sm:px-7",
                    inviteTab === value
                      ? "bg-primary text-white"
                      : "text-muted-foreground hover:text-foreground",
                  ].join(" ")}
                >
                  {label}
                </button>
              ))}
            </div>

            {inviteTab === "manual" && (
              <form
                onSubmit={handleInlineInvite}
                className="grid gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto]"
              >
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@example.com"
                  className="min-h-14 w-full rounded-sm border border-border-strong bg-surface px-5 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary"
                />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Name (optional)"
                  className="min-h-14 w-full rounded-sm border border-border-strong bg-surface px-5 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary"
                />
                <Button
                  type="submit"
                  variant="primary"
                  disabled={addAttendee.isPending}
                  className="min-h-14 w-full gap-2 px-7 text-base lg:w-auto"
                >
                  <Send size={17} />
                  {addAttendee.isPending ? "Sending..." : "Send Invite"}
                </Button>
              </form>
            )}

            {inviteTab === "bulk" && (
              <div className="flex flex-col gap-3 rounded-lg border border-border-strong bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">
                  Upload or paste a list of attendees with the existing bulk
                  invite flow.
                </p>
                <Button
                  variant="primary"
                  onClick={() => setBulkOpen(true)}
                  className="gap-2"
                >
                  <Upload size={16} />
                  Open Bulk Upload
                </Button>
              </div>
            )}

            {inviteTab === "share" && (
              <div className="flex flex-col gap-3 rounded-lg border border-border-strong bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="min-w-0 break-all text-sm text-muted-foreground">
                  {typeof window === "undefined"
                    ? `/event/${id}/join`
                    : `${window.location.origin}/event/${id}/join`}
                </p>
                <Button
                  variant="primary"
                  onClick={handleCopyShareLink}
                  className="gap-2"
                >
                  <LinkIcon size={16} />
                  Copy Link
                </Button>
              </div>
            )}
          </section>

          <section className="flex flex-col gap-4 lg:flex-row lg:items-center">
            <div className="relative w-full lg:max-w-[360px]">
              <Search
                size={17}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearchValue(e.target.value)}
                placeholder="Search attendees..."
                className="min-h-14 w-full rounded-sm border border-border-strong bg-surface pl-11 pr-4 text-base outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                ["all", `All (${attendees.length})`],
                ["invited", `Invited (${invitedCount})`],
                ["joined", `Joined (${joinedCount})`],
                ["complete", `Profile Complete (${completeCount})`],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setFilter(value as StatusFilter)}
                  className={[
                    "rounded-full border px-4 py-2 text-sm font-medium transition-colors",
                    statusFilter === value
                      ? "border-primary bg-primary text-white"
                      : "border-border-strong bg-surface text-muted-foreground hover:text-foreground",
                  ].join(" ")}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            {attendees.length === 0 ? (
              <EmptyAttendeeState onInvite={() => setInviteTab("manual")} />
            ) : filtered.length === 0 ? (
              <div className="rounded-lg border border-border-strong bg-surface px-5 py-12 text-center text-sm italic text-muted-foreground">
                No attendees match your search.
              </div>
            ) : (
              visibleAttendees.map((attendee, index) => (
                <AttendeeRow
                  key={attendee.id}
                  attendee={attendee}
                  color={avatarColors[index % avatarColors.length]}
                  resendPending={resendInvite.isPending}
                  onManage={() => setManagingAttendeeId(attendee.id)}
                  onResend={() => handleResend(attendee.id, attendee.email)}
                  onDelete={() => setConfirmingDeleteId(attendee.id)}
                />
              ))
            )}
          </section>

          {attendees.length > 0 && (
            <div className="flex flex-col gap-4 pt-4 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
              <p>
                Showing {filtered.length === 0 ? 0 : pageStart + 1}-
                {Math.min(pageStart + pageSize, filtered.length)} of{" "}
                {filtered.length} attendees
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  className="rounded-sm bg-surface-3 px-10 py-3 font-medium text-muted-foreground transition-colors disabled:cursor-not-allowed disabled:opacity-70 enabled:hover:bg-hover"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() =>
                    setPage((current) => Math.min(totalPages, current + 1))
                  }
                  className="rounded-sm bg-surface-3 px-10 py-3 font-medium text-muted-foreground transition-colors disabled:cursor-not-allowed disabled:opacity-70 enabled:hover:bg-hover"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>

        <EventQuickStats
          className="xl:sticky xl:top-[120px]"
          onRefresh={handleRefresh}
          items={[
            { label: "Attendees", value: attendees.length.toLocaleString() },
            { label: "Matches", value: statValue(stats?.matchesCreated) },
            { label: "Dreams", value: statValue(stats?.dreamsSubmitted) },
            { label: "Gives", value: statValue(stats?.givesOffered) },
          ]}
        />
      </main>

      <BulkInviteModal
        event={event}
        isOpen={bulkOpen}
        onClose={() => setBulkOpen(false)}
      />
      <AttendeeDetailModal
        attendeeId={managingAttendeeId}
        eventId={id}
        onClose={() => setManagingAttendeeId(null)}
      />

      <Modal
        isOpen={!!confirmingAttendee}
        onClose={() => {
          if (!isDeleting) setConfirmingDeleteId(null);
        }}
        maxWidth="max-w-md"
      >
        <div className="space-y-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-danger-bd bg-danger-bg">
              <AlertTriangle size={18} className="text-danger-fg" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-semibold text-foreground">
                Remove this attendee?
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                You are about to permanently remove{" "}
                <span className="font-medium text-foreground">
                  {confirmingAttendee?.name}
                </span>{" "}
                <span className="text-muted-foreground/80">
                  ({confirmingAttendee?.email})
                </span>{" "}
                from this event. Their dreams, gives, and any matches involving
                them will also be removed.{" "}
                <span className="font-medium text-danger-fg">
                  This action cannot be undone.
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button
              variant="outline"
              onClick={() => setConfirmingDeleteId(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="inline-flex items-center justify-center gap-1.5 rounded-sm bg-danger-fg px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-danger-fg/80 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2 size={14} />
              {isDeleting ? "Removing..." : "Remove attendee"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function EmptyAttendeeState({
  onInvite,
}: {
  onInvite: () => void;
}): React.ReactElement {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-border-strong bg-surface py-16 text-muted-foreground">
      <Mail size={30} className="opacity-35" />
      <p className="text-sm italic">No attendees yet.</p>
      <Button variant="outline" size="sm" onClick={onInvite} className="mt-1">
        Invite your first attendee
      </Button>
    </div>
  );
}

function AttendeeRow({
  attendee,
  color,
  resendPending,
  onManage,
  onResend,
  onDelete,
}: {
  attendee: Attendee;
  color: string;
  resendPending: boolean;
  onManage: () => void;
  onResend: () => void;
  onDelete: () => void;
}): React.ReactElement {
  const completed = attendee.onboardingCompleted;

  return (
    <article
      className={[
        "flex flex-col gap-4 rounded-lg border border-border-strong bg-surface px-4 py-4 shadow-sm transition-colors sm:flex-row sm:items-center sm:justify-between sm:px-5",
        completed ? "hover:bg-success-bg" : "hover:bg-hover",
      ].join(" ")}
    >
      <button
        type="button"
        onClick={onManage}
        className="flex min-w-0 flex-1 items-center gap-4 text-left"
      >
        {attendee.photoUrl ? (
          <Avatar
            photoUrl={attendee.photoUrl}
            name={attendee.name}
            email={attendee.email}
            size="lg"
            shape="square"
            className="h-11 w-11"
          />
        ) : (
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white"
            style={{ backgroundColor: color }}
          >
            {initials(attendee.name)}
          </span>
        )}
        <span className="min-w-0">
          <span className="block truncate text-base font-semibold text-foreground">
            {attendee.name}
          </span>
          <span className="block truncate text-sm text-muted-foreground">
            {attendee.email}
          </span>
          <span className="block text-xs italic text-muted-foreground">
            Invited on {format(new Date(attendee.invitedAt), "MMM d, yyyy")}
          </span>
        </span>
      </button>

      <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
        <button
          type="button"
          onClick={onManage}
          className={[
            "rounded-full px-4 py-2 text-sm font-medium transition-colors",
            completed
              ? "bg-primary text-white hover:bg-primary/90"
              : "bg-surface-3 text-muted-foreground hover:text-foreground",
          ].join(" ")}
        >
          {completed ? "Profile Complete" : "Invited"}
        </button>
        <button
          type="button"
          onClick={onManage}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-border-strong bg-surface text-muted-foreground transition-colors hover:text-foreground"
          title="Manage attendee"
        >
          <SlidersHorizontal size={16} />
        </button>
        <button
          type="button"
          onClick={onResend}
          disabled={completed || resendPending}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-border-strong bg-surface text-muted-foreground transition-colors hover:text-primary disabled:cursor-not-allowed disabled:opacity-45"
          title={completed ? "Attendee already joined" : "Resend invite"}
        >
          <Mail size={16} />
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-border-strong bg-surface text-danger-fg transition-colors hover:bg-danger-bg"
          title="Remove attendee"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </article>
  );
}

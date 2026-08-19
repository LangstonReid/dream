"use client";

import { ArrowLeft, Plus, Save } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { AdminEventAttendee } from "@/app/api/admin/events/[id]/attendees/route";
import type { AdminEvent } from "@/app/api/admin/events/route";
import { Button } from "@/components/atoms/button/button";
import { AdminCreateMatchModal } from "@/components/organisms/admin-create-match-modal/admin-create-match-modal";
import { useAuth } from "@/lib/hooks/use-auth";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function statusBadge(status: string): string {
  if (status === "active") return "bg-warning-bg text-primary";
  if (status === "draft") return "bg-success-bg text-success-fg";
  return "bg-surface-3 text-text-dim";
}

function statusDot(status: string): string {
  if (status === "active") return "bg-primary";
  if (status === "draft") return "bg-success-fg";
  return "bg-text-faint";
}

function statusLabel(status: string): string {
  if (status === "active") return "Live";
  if (status === "draft") return "Draft";
  if (status === "archived") return "Closed";
  return status.replace(/_/g, " ");
}

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function RowSkeleton(): React.ReactElement {
  return (
    <tr className="animate-pulse">
      {[1, 2, 3, 4].map((i) => (
        <td key={i} className="px-5 py-4 sm:px-6">
          <div className="h-3 w-full bg-surface-2" />
        </td>
      ))}
    </tr>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminEventDetailPage(): React.ReactElement {
  const { user, profile } = useAuth();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const eventId = params.id;

  const [event, setEvent] = useState<AdminEvent | null>(null);
  const [attendees, setAttendees] = useState<AdminEventAttendee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [matchModalOpen, setMatchModalOpen] = useState(false);
  const [surfacingThreshold, setSurfacingThreshold] = useState("75");
  const [savingThreshold, setSavingThreshold] = useState(false);

  // Auth guard
  useEffect(() => {
    if (!user) router.replace("/login");
    if (profile && profile.userRole !== "super_admin")
      router.replace("/dashboard");
  }, [user, profile, router]);

  useEffect(() => {
    if (!profile || profile.userRole !== "super_admin" || !eventId) return;
    setLoading(true);

    Promise.all([
      fetch("/api/admin/events").then((r) => r.json()),
      fetch(`/api/admin/events/${eventId}/attendees`).then((r) => r.json()),
    ])
      .then(([eventsJson, attendeesJson]) => {
        if (eventsJson.success) {
          const found = (eventsJson.data as AdminEvent[]).find(
            (e) => e.id === eventId,
          );
          setEvent(found ?? null);
          if (found) {
            setSurfacingThreshold(
              String(found.aiMatchSurfacingThreshold ?? 75),
            );
          }
        }
        if (attendeesJson.success) setAttendees(attendeesJson.data ?? []);
        if (!eventsJson.success || !attendeesJson.success)
          setError("Could not load event data.");
      })
      .catch(() => setError("Could not load event data."))
      .finally(() => setLoading(false));
  }, [profile, eventId]);

  function refreshAttendees() {
    if (!eventId) return;
    fetch(`/api/admin/events/${eventId}/attendees`)
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setAttendees(json.data ?? []);
      })
      .catch(() => {});
  }

  async function saveSurfacingThreshold() {
    const value = Number(surfacingThreshold);
    if (!Number.isInteger(value) || value < 51 || value > 100) {
      toast.error("Enter a whole number from 51 to 100.");
      return;
    }
    setSavingThreshold(true);
    try {
      const response = await fetch(
        `/api/admin/events/${eventId}/matching-config`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ surfacingThreshold: value }),
        },
      );
      const json = (await response.json()) as {
        success: boolean;
        message?: string;
      };
      if (!json.success)
        throw new Error(json.message ?? "Could not save threshold.");
      setEvent((current) =>
        current ? { ...current, aiMatchSurfacingThreshold: value } : current,
      );
      toast.success("Surfacing threshold updated.");
    } catch (saveError) {
      toast.error(
        saveError instanceof Error
          ? saveError.message
          : "Could not save threshold.",
      );
    } finally {
      setSavingThreshold(false);
    }
  }

  return (
    <div className="-mx-6 -my-8 min-h-screen bg-background px-4 py-6 text-foreground sm:px-6 sm:py-8 lg:-mx-8 lg:px-8">
      <div className="mx-auto w-full max-w-[1180px] space-y-6 sm:space-y-7">
        <Link
          href="/admin/events"
          className="inline-flex items-center gap-2 text-sm font-medium text-text-dim transition-colors hover:text-primary"
        >
          <ArrowLeft size={15} />
          All Events
        </Link>

        {error && (
          <div className="rounded-md border border-danger-bd bg-danger-bg px-4 py-3 text-sm text-danger-fg">
            {error}
          </div>
        )}

        {event ? (
          <section className="rounded-lg border border-border bg-surface">
            <div className="flex flex-col gap-5 px-5 py-5 sm:px-6 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="break-words font-serif text-[34px] font-bold leading-tight text-heading sm:text-[42px]">
                    {event.name}
                  </h1>
                  <span
                    className={[
                      "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold capitalize",
                      statusBadge(event.status),
                    ].join(" ")}
                  >
                    <span
                      className={[
                        "h-1.5 w-1.5 rounded-full",
                        statusDot(event.status),
                      ].join(" ")}
                    />
                    {statusLabel(event.status)}
                  </span>
                </div>
                <p className="mt-3 break-words text-sm text-text-dim">
                  Organized by{" "}
                  <span className="text-primary">
                    {event.organizerName ?? event.organizerEmail}
                  </span>
                  {" · "}
                  <span>{event.organizerEmail}</span>
                </p>
                {event.tenantId && (
                  <p className="mt-1 break-all text-xs text-text-dim">
                    Tenant {event.tenantId}
                  </p>
                )}
              </div>

              <Button
                size="sm"
                onClick={() => setMatchModalOpen(true)}
                className="h-11 shrink-0 gap-2 bg-primary px-5 text-primary-foreground hover:bg-primary/90"
              >
                <Plus size={15} />
                Create Match
              </Button>
            </div>

            <div className="grid border-t border-border sm:grid-cols-3">
              {[
                ["Attendees", attendees.length.toLocaleString()],
                ["Created", formatDate(event.createdAt)],
                ["Last Activity", formatDate(event.lastActivity)],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="border-b border-border px-5 py-4 last:border-b-0 sm:border-b-0 sm:border-r sm:px-6 sm:last:border-r-0"
                >
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
                    {label}
                  </p>
                  <p className="mt-2 font-serif text-2xl font-bold leading-none text-heading">
                    {value}
                  </p>
                </div>
              ))}
            </div>
          </section>
        ) : (
          !loading && (
            <div className="rounded-lg border border-border bg-surface px-5 py-10 text-center text-sm text-text-dim">
              Event not found.
            </div>
          )
        )}

        {event && (
          <section className="border-y border-border py-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
                  Matching Config
                </p>
                <label
                  htmlFor="ai-match-surfacing-threshold"
                  className="mt-3 block text-base font-bold text-heading"
                >
                  AI surfacing threshold
                </label>
                <p className="mt-1 text-sm text-text-dim">
                  Suggestions at or above this helpfulness score are shown.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <input
                    id="ai-match-surfacing-threshold"
                    type="number"
                    min={51}
                    max={100}
                    step={1}
                    value={surfacingThreshold}
                    onChange={(event) =>
                      setSurfacingThreshold(event.target.value)
                    }
                    className="h-11 w-24 rounded-sm border border-border bg-surface px-3 pr-8 text-sm tabular-nums text-heading outline-none focus:border-primary"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-text-dim">
                    %
                  </span>
                </div>
                <Button
                  size="sm"
                  onClick={saveSurfacingThreshold}
                  disabled={savingThreshold}
                  className="h-11 gap-2 bg-primary px-5 text-primary-foreground hover:bg-primary/90"
                >
                  <Save size={14} />
                  Save
                </Button>
              </div>
            </div>
          </section>
        )}

        <section className="overflow-hidden rounded-lg border border-border bg-surface">
          <div className="flex items-center justify-between border-b border-border px-5 py-4 sm:px-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
                People
              </p>
              <h2 className="mt-2 text-lg font-bold text-heading">Attendees</h2>
            </div>
            <span className="text-sm text-text-dim">
              {attendees.length.toLocaleString()} total
            </span>
          </div>

          <div className="sm:hidden">
            {loading ? (
              <div className="space-y-0">
                {[0, 1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="animate-pulse border-b border-border px-5 py-4 last:border-b-0"
                  >
                    <div className="h-4 w-32 bg-surface-2" />
                    <div className="mt-3 h-3 w-full bg-surface-2" />
                  </div>
                ))}
              </div>
            ) : attendees.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-text-dim">
                No attendees registered for this event.
              </div>
            ) : (
              attendees.map((attendee) => (
                <div
                  key={attendee.id}
                  className="border-b border-border px-5 py-4 last:border-b-0"
                >
                  <p className="break-words font-serif text-base font-bold text-heading">
                    {attendee.name}
                  </p>
                  <p className="mt-1 break-all text-sm text-text-dim">
                    {attendee.email}
                  </p>
                </div>
              ))
            )}
          </div>

          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-2">
                  <th className="px-6 py-3 text-left text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
                    Name
                  </th>
                  <th className="px-6 py-3 text-left text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
                    Email
                  </th>
                  <th className="px-6 py-3 text-right text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
                    Dreams
                  </th>
                  <th className="px-6 py-3 text-right text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
                    Gives
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  [0, 1, 2, 3].map((i) => <RowSkeleton key={i} />)
                ) : attendees.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-6 py-12 text-center text-sm text-text-dim"
                    >
                      No attendees registered for this event.
                    </td>
                  </tr>
                ) : (
                  attendees.map((attendee) => (
                    <tr
                      key={attendee.id}
                      className="border-b border-border transition-colors last:border-b-0 hover:bg-surface-2"
                    >
                      <td className="px-6 py-4 font-serif text-base font-bold text-heading">
                        {attendee.name}
                      </td>
                      <td className="px-6 py-4 text-text-dim">
                        {attendee.email}
                      </td>
                      <td className="px-6 py-4 text-right font-semibold text-primary">
                        {attendee.dreams.length}
                      </td>
                      <td className="px-6 py-4 text-right font-semibold text-primary">
                        {attendee.gives.length}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Create Match Modal */}
        <AdminCreateMatchModal
          open={matchModalOpen}
          onClose={() => setMatchModalOpen(false)}
          onSuccess={refreshAttendees}
          preselectedEventId={eventId}
        />
      </div>
    </div>
  );
}

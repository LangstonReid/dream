"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, notFound } from "next/navigation";
import { format } from "date-fns";
import { ArrowRight, Bell, RotateCw, Trash2 } from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { useEvent } from "@/lib/hooks/use-events";
import {
  useAdminAttendees,
  useAdminMatchEmailStatuses,
  useAdminMatches,
  useDeleteAdminMatch,
  useNotifyAdminMatch,
  useResendMatchEmail,
  type MatchEmailStatus,
} from "@/lib/hooks/use-admin";
import type { Match, MatchStatus } from "@/types/entities";

type BadgeVariant =
  | "success"
  | "danger"
  | "info"
  | "warning"
  | "default"
  | "gold";

const STATUS_VARIANTS: Record<MatchStatus, BadgeVariant> = {
  pending: "warning",
  notified: "info",
  accepted: "success",
  unlocked: "gold",
  declined: "danger",
  deleted: "default",
};

export default function AttendeeMatchDetailPage(): React.ReactElement {
  const { id: eventId, attendeeId } = useParams<{
    id: string;
    attendeeId: string;
  }>();
  const { data: event, isLoading: eventLoading, isError } = useEvent(eventId);
  const { data: adminAttendees = [], isLoading: attendeesLoading } =
    useAdminAttendees(eventId);
  const { data: allMatches = [], isLoading: matchesLoading } =
    useAdminMatches(eventId);
  const { data: emailStatuses = {} } = useAdminMatchEmailStatuses(eventId);
  const { mutate: notifyMatch, isPending: isNotifying } =
    useNotifyAdminMatch(eventId);
  const { mutate: deleteMatch, isPending: isDeleting } =
    useDeleteAdminMatch(eventId);
  const { mutate: resendEmail, isPending: isResending } =
    useResendMatchEmail(eventId);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    text: string;
    tone: "success" | "error";
  } | null>(null);

  // Auto-dismiss status messages after 4s
  useEffect(() => {
    if (!statusMessage) return;
    const t = setTimeout(() => setStatusMessage(null), 4000);
    return () => clearTimeout(t);
  }, [statusMessage]);

  function handleNotify(matchId: string) {
    notifyMatch(matchId, {
      onSuccess: ({ message }) =>
        setStatusMessage({ text: message, tone: "success" }),
      onError: (err) =>
        setStatusMessage({
          text:
            err instanceof Error ? err.message : "Failed to send notification.",
          tone: "error",
        }),
    });
  }

  function handleDelete(matchId: string) {
    deleteMatch(matchId, {
      onSuccess: () => {
        setConfirmDeleteId(null);
        setStatusMessage({
          text: "Match has been deleted and both attendees have been notified.",
          tone: "success",
        });
      },
      onError: (err) =>
        setStatusMessage({
          text: err instanceof Error ? err.message : "Failed to delete match.",
          tone: "error",
        }),
    });
  }

  function handleResend(matchId: string) {
    setResendingId(matchId);
    resendEmail(matchId, {
      onSuccess: ({ message }) => {
        setResendingId(null);
        setStatusMessage({ text: message, tone: "success" });
      },
      onError: (err) => {
        setResendingId(null);
        setStatusMessage({
          text:
            err instanceof Error
              ? err.message
              : "Email resend failed. Please try again later.",
          tone: "error",
        });
      },
    });
  }

  function emailStatusBadge(
    status: MatchEmailStatus | undefined,
  ): React.ReactElement | null {
    if (!status) return null;
    const variant: BadgeVariant =
      status.status === "sent"
        ? "success"
        : status.status === "failed"
          ? "danger"
          : "default";
    const label =
      status.status === "sent"
        ? "Email sent"
        : status.status === "failed"
          ? "Email failed"
          : "Email pending";
    return (
      <Badge variant={variant} className="whitespace-nowrap">
        {label}
      </Badge>
    );
  }

  const isLoading = eventLoading || attendeesLoading || matchesLoading;

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto animate-pulse space-y-4">
        <div className="h-6 w-28 bg-surface-2 rounded" />
        <div className="h-10 w-1/2 bg-surface-2 rounded" />
        <div className="h-32 bg-surface-2 rounded-xl" />
        <div className="h-48 bg-surface-2 rounded-xl" />
      </div>
    );
  }

  if (isError || !event) {
    notFound();
  }

  // Find this attendee's entry
  const entry = adminAttendees.find((e) => e.attendee.id === attendeeId);
  if (!entry) {
    notFound();
  }

  const { attendee, dreams, gives } = entry;

  // Matches involving this attendee
  const matches = allMatches.filter(
    (m) => m.attendeeAId === attendeeId || m.attendeeBId === attendeeId,
  );

  function getMatchContext(m: Match) {
    const isGiver = m.attendeeAId === attendeeId;
    const otherId = isGiver ? m.attendeeBId : m.attendeeAId;
    const otherEntry = adminAttendees.find((e) => e.attendee.id === otherId);

    const giverEntry = adminAttendees.find(
      (e) => e.attendee.id === m.attendeeAId,
    );
    const receiverEntry = adminAttendees.find(
      (e) => e.attendee.id === m.attendeeBId,
    );

    const giveText = m.giveId
      ? (giverEntry?.gives.find((g) => g.id === m.giveId)?.description ?? "—")
      : "—";
    const dreamText = m.dreamId
      ? (receiverEntry?.dreams.find((d) => d.id === m.dreamId)?.description ??
        "—")
      : "—";

    return { isGiver, otherEntry, giveText, dreamText };
  }

  return (
    <div className="max-w-4xl mx-auto">
      {/* Back */}
      <div className="mb-6">
        <Link
          href={`/dashboard/events/${eventId}/matches`}
          className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-2"
        >
          ← Back to Match Panel
        </Link>
      </div>

      {/* Status toast */}
      {statusMessage && (
        <div
          className={[
            "mb-4 px-4 py-3 rounded-xl text-sm border",
            statusMessage.tone === "success"
              ? "bg-success-bg border-success-bd text-success-fg"
              : "bg-danger-bg border-danger-bd text-danger-fg",
          ].join(" ")}
          role="status"
        >
          {statusMessage.text}
        </div>
      )}

      {/* Attendee Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8 pb-6 border-b border-border">
        <div>
          <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-primary via-accent to-heading bg-clip-text text-transparent">
            {attendee.name}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">{attendee.email}</p>
          {attendee.invitedAt && (
            <p className="text-xs text-muted-foreground/60 mt-0.5">
              Invited {format(new Date(attendee.invitedAt), "PPP")}
            </p>
          )}
        </div>
        {attendee.onboardingCompleted ? (
          <Badge variant="success">Joined</Badge>
        ) : (
          <Badge variant="warning">Invited</Badge>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {/* Dreams */}
        <div className="bg-surface border border-border-strong rounded-xl p-5">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">
            Dreams
          </h2>
          {dreams.length === 0 ? (
            <p className="text-xs text-muted-foreground/60 italic">None yet</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {dreams.map((d) => (
                <span
                  key={d.id}
                  className="inline-block text-xs px-2 py-1 rounded-full bg-info-bg text-info-fg border border-info-bd"
                  title={d.description}
                >
                  {d.description.length > 55
                    ? d.description.slice(0, 55) + "…"
                    : d.description}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Gives */}
        <div className="bg-surface border border-border-strong rounded-xl p-5">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">
            Gives
          </h2>
          {gives.length === 0 ? (
            <p className="text-xs text-muted-foreground/60 italic">None yet</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {gives.map((g) => (
                <span
                  key={g.id}
                  className="inline-block text-xs px-2 py-1 rounded-full bg-success-bg text-success-fg border border-success-bd"
                  title={g.description}
                >
                  {g.description.length > 55
                    ? g.description.slice(0, 55) + "…"
                    : g.description}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Matches Table */}
      <div className="bg-surface border border-border-strong rounded-xl">
        <div className="px-6 py-4 border-b border-border/60">
          <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">
            Matches
            {matches.length > 0 && (
              <span className="ml-2 normal-case font-normal text-muted-foreground/60">
                ({matches.length})
              </span>
            )}
          </h2>
        </div>

        {matches.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <p className="text-sm italic">No matches yet for this attendee.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/60 bg-surface-2">
                  <th className="text-left px-5 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Role
                  </th>
                  <th className="text-left px-5 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    With
                  </th>
                  <th className="text-left px-5 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Give → Dream
                  </th>
                  <th className="text-left px-5 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Status
                  </th>
                  <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {matches.map((m) => {
                  const { isGiver, otherEntry, giveText, dreamText } =
                    getMatchContext(m);
                  const isConfirmingDelete = confirmDeleteId === m.id;
                  const emailStatus = emailStatuses[m.id];
                  const isEmailFailed = emailStatus?.status === "failed";
                  const isResendingThis = isResending && resendingId === m.id;

                  return (
                    <tr key={m.id} className="hover:bg-hover transition-colors">
                      {/* Role */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        {isGiver ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-success-bg text-success-fg border border-success-bd">
                            Giver
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-info-bg text-info-fg border border-info-bd">
                            Receiver
                          </span>
                        )}
                      </td>

                      {/* With */}
                      <td className="px-5 py-4">
                        <p className="font-medium text-foreground text-sm">
                          {otherEntry?.attendee.name ?? "Unknown"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {otherEntry?.attendee.email ?? ""}
                        </p>
                      </td>

                      {/* Give → Dream */}
                      <td className="px-5 py-4 max-w-xs">
                        <div className="flex items-start gap-1.5 flex-wrap">
                          <span
                            className="inline-block text-xs px-2 py-0.5 rounded-full bg-success-bg text-success-fg border border-success-bd max-w-[140px] truncate"
                            title={giveText}
                          >
                            {giveText}
                          </span>
                          <ArrowRight
                            size={12}
                            className="text-muted-foreground shrink-0 mt-1"
                          />
                          <span
                            className="inline-block text-xs px-2 py-0.5 rounded-full bg-info-bg text-info-fg border border-info-bd max-w-[140px] truncate"
                            title={dreamText}
                          >
                            {dreamText}
                          </span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="flex flex-col gap-1.5 items-start">
                          <Badge
                            variant={STATUS_VARIANTS[m.status] ?? "warning"}
                          >
                            {m.status}
                          </Badge>
                          {emailStatusBadge(emailStatus)}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4 whitespace-nowrap text-right">
                        {isConfirmingDelete ? (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                              disabled={isDeleting}
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(m.id)}
                              disabled={isDeleting}
                              className="text-xs font-semibold text-danger-fg hover:text-danger-fg/80 transition-colors disabled:opacity-50"
                            >
                              {isDeleting ? "Removing…" : "Confirm"}
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-1">
                            {(m.status === "pending" ||
                              m.status === "notified") && (
                              <button
                                type="button"
                                onClick={() => handleNotify(m.id)}
                                disabled={isNotifying}
                                className="p-1.5 text-muted-foreground hover:text-info-fg hover:bg-info-bg rounded-lg transition-colors disabled:opacity-40"
                                title={
                                  m.status === "notified"
                                    ? "Re-send notification (limited to once per 24h)"
                                    : "Send notification"
                                }
                              >
                                <Bell size={15} />
                              </button>
                            )}
                            {isEmailFailed && (
                              <button
                                type="button"
                                onClick={() => handleResend(m.id)}
                                disabled={isResendingThis}
                                className="p-1.5 text-muted-foreground hover:text-warning-fg hover:bg-warning-bg rounded-sm transition-colors disabled:opacity-40"
                                title="Resend failed email"
                              >
                                <RotateCw
                                  size={14}
                                  className={
                                    isResendingThis ? "animate-spin" : ""
                                  }
                                />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(m.id)}
                              className="p-1.5 text-muted-foreground hover:text-danger-fg hover:bg-danger-bg rounded-lg transition-colors ml-0.5"
                              title="Delete match"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

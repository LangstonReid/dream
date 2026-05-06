"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, notFound } from "next/navigation";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  UserPlus,
  Users,
  RefreshCw,
  Upload,
  Trash2,
  Search,
  SlidersHorizontal,
  AlertTriangle,
} from "lucide-react";

import { Button } from "@/components/atoms/button";
import { Badge } from "@/components/atoms/badge";
import { Modal } from "@/components/atoms/modal";
import { AddAttendeeModal } from "@/components/organisms/add-attendee-modal/add-attendee-modal";
import { BulkInviteModal } from "@/components/organisms/bulk-invite-modal/bulk-invite-modal";
import { AttendeeDetailModal } from "@/components/organisms/attendee-detail-modal/attendee-detail-modal";
import { useEvent } from "@/lib/hooks/use-events";
import {
  useAttendees,
  useResendInvite,
  useDeleteAttendee,
} from "@/lib/hooks/use-attendees";

export default function EventMembersPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const { data: event, isLoading: eventLoading, isError } = useEvent(id);
  const { data: attendees = [], isLoading: attendeesLoading } =
    useAttendees(id);
  const resendInvite = useResendInvite(id);
  const { mutate: deleteAttendee, isPending: isDeleting } =
    useDeleteAttendee(id);
  const [addOpen, setAddOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [managingAttendeeId, setManagingAttendeeId] = useState<string | null>(
    null,
  );
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(
    null,
  );
  const [search, setSearch] = useState("");

  const filtered = attendees.filter((a) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      a.name.toLowerCase().includes(q) || a.email.toLowerCase().includes(q)
    );
  });

  const confirmingAttendee = confirmingDeleteId
    ? (attendees.find((a) => a.id === confirmingDeleteId) ?? null)
    : null;

  const handleConfirmDelete = () => {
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
  };

  const handleResend = async (attendeeId: string, email: string) => {
    try {
      const result = await resendInvite.mutateAsync(attendeeId);
      toast.success(result.message ?? `Invitation resent to ${email}.`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to resend invitation.",
      );
    }
  };

  if (eventLoading || attendeesLoading) {
    return (
      <div className="max-w-5xl mx-auto animate-pulse">
        <div className="h-8 w-32 bg-black/5 rounded mb-6" />
        <div className="h-12 w-2/3 bg-black/5 rounded mb-4" />
        <div className="h-64 bg-black/5 rounded" />
      </div>
    );
  }

  if (isError || !event) {
    notFound();
  }

  return (
    <div className="max-w-5xl mx-auto">
      {/* Back */}
      <div className="mb-6">
        <Link
          href={`/dashboard/events/${id}`}
          className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-2"
        >
          ← Back to Event
        </Link>
      </div>

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8 pb-6 border-b border-border">
        <div>
          <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent">
            Attendees
          </h1>
          <p className="text-sm text-muted-foreground mt-1">{event.name}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => setBulkOpen(true)}
            className="flex items-center gap-2"
          >
            <Upload size={16} />
            Bulk Invite
          </Button>
          <Button
            variant="primary"
            onClick={() => setAddOpen(true)}
            className="flex items-center gap-2"
          >
            <UserPlus size={16} />
            Invite Attendee
          </Button>
        </div>
      </div>

      {/* Stats + Search */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-4">
        <div className="flex items-center gap-6 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <Users size={15} />
            <span>
              <span className="font-semibold text-foreground">
                {attendees.length}
              </span>
              {event.attendeeCap ? ` / ${event.attendeeCap}` : ""} invited
            </span>
          </div>
          {attendees.length > 0 && (
            <span>
              <span className="font-semibold text-foreground">
                {attendees.filter((a) => a.onboardingCompleted).length}
              </span>{" "}
              joined
            </span>
          )}
        </div>
        <div className="relative sm:ml-auto w-full sm:w-64">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email…"
            className="w-full pl-8 pr-3 py-2 text-sm border border-border rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-colors"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-border rounded-xl">
        {attendees.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
            <Users size={32} className="opacity-30" />
            <p className="text-sm italic">No attendees yet.</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAddOpen(true)}
              className="flex items-center gap-1.5 mt-1"
            >
              <UserPlus size={14} />
              Invite your first attendee
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground gap-2">
            <p className="text-sm italic">No attendees match your search.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-black/[0.01]">
                  <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                    Name
                  </th>
                  <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                    Email
                  </th>
                  <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                    Invited
                  </th>
                  <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                    Status
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {filtered.map((a) => {
                  return (
                    <tr
                      key={a.id}
                      className="group hover:bg-black/[0.02] transition-colors"
                    >
                      <td className="px-6 py-3.5 font-medium text-foreground">
                        {a.name}
                      </td>
                      <td className="px-6 py-3.5 text-muted-foreground">
                        {a.email}
                      </td>
                      <td className="px-6 py-3.5 text-muted-foreground whitespace-nowrap">
                        {format(new Date(a.invitedAt), "MMM d, yyyy")}
                      </td>
                      <td className="px-6 py-3.5">
                        {a.onboardingCompleted ? (
                          <Badge variant="success">Joined</Badge>
                        ) : (
                          <Badge variant="warning">Invited</Badge>
                        )}
                      </td>
                      <td className="px-6 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          {/* Manage icon */}
                          <button
                            type="button"
                            onClick={() => setManagingAttendeeId(a.id)}
                            className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-black/5 rounded-lg transition-colors"
                            title="Manage attendee"
                          >
                            <SlidersHorizontal size={15} />
                          </button>
                          {/* Resend icon */}
                          {!a.onboardingCompleted && (
                            <button
                              type="button"
                              onClick={() => handleResend(a.id, a.email)}
                              disabled={resendInvite.isPending}
                              className="p-1.5 text-muted-foreground hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-colors disabled:opacity-40"
                              title="Resend invite"
                            >
                              <RefreshCw size={15} />
                            </button>
                          )}
                          {/* Delete icon */}
                          <button
                            type="button"
                            onClick={() => setConfirmingDeleteId(a.id)}
                            className="p-1.5 text-muted-foreground hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                            title="Remove attendee"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AddAttendeeModal
        event={event}
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
      />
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

      {/* ── Delete confirmation modal ─────────────────────────────── */}
      <Modal
        isOpen={!!confirmingAttendee}
        onClose={() => {
          if (!isDeleting) setConfirmingDeleteId(null);
        }}
        maxWidth="max-w-md"
      >
        <div className="space-y-5">
          <div className="flex items-start gap-3">
            <div className="shrink-0 w-10 h-10 rounded-full bg-red-50 border border-red-100 flex items-center justify-center">
              <AlertTriangle size={18} className="text-red-600" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-base font-semibold text-foreground">
                Remove this attendee?
              </h3>
              <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                You are about to permanently remove{" "}
                <span className="font-medium text-foreground">
                  {confirmingAttendee?.name}
                </span>{" "}
                <span className="text-muted-foreground/80">
                  ({confirmingAttendee?.email})
                </span>{" "}
                from this event. Their dreams, gives, and any matches involving
                them will also be removed.{" "}
                <span className="font-medium text-red-600">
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
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Trash2 size={14} />
              {isDeleting ? "Removing…" : "Remove attendee"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, notFound } from "next/navigation";
import { format } from "date-fns";
import { toast } from "sonner";

import { UserPlus, Users, RefreshCw, Upload, Trash2 } from "lucide-react";

import { Button } from "@/components/atoms/button";
import { Badge } from "@/components/atoms/badge";
import { AddAttendeeModal } from "@/components/organisms/add-attendee-modal/add-attendee-modal";
import { BulkInviteModal } from "@/components/organisms/bulk-invite-modal/bulk-invite-modal";
import { AttendeeDetailModal } from "@/components/organisms/attendee-detail-modal/attendee-detail-modal";
import { useEvent } from "@/lib/hooks/use-events";
import { useAttendees, useResendInvite, useDeleteAttendee } from "@/lib/hooks/use-attendees";

export default function EventMembersPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const { data: event, isLoading: eventLoading, isError } = useEvent(id);
  const { data: attendees = [], isLoading: attendeesLoading } = useAttendees(id);
  const resendInvite = useResendInvite(id);
  const { mutate: deleteAttendee, isPending: isDeleting } = useDeleteAttendee(id);
  const [addOpen, setAddOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [managingAttendeeId, setManagingAttendeeId] = useState<string | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);

  const handleResend = async (attendeeId: string, email: string) => {
    try {
      const result = await resendInvite.mutateAsync(attendeeId);
      toast.success(result.message ?? `Invitation resent to ${email}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to resend invitation.');
    }
  };

  if (eventLoading || attendeesLoading) {
    return (
      <div className='max-w-5xl mx-auto animate-pulse'>
        <div className='h-8 w-32 bg-black/5 rounded mb-6' />
        <div className='h-12 w-2/3 bg-black/5 rounded mb-4' />
        <div className='h-64 bg-black/5 rounded' />
      </div>
    );
  }

  if (isError || !event) {
    notFound();
  }

  return (
    <div className='max-w-5xl mx-auto'>
      {/* Back */}
      <div className='mb-6'>
        <Link
          href={`/dashboard/events/${id}`}
          className='text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-2'
        >
          ← Back to Event
        </Link>
      </div>

      {/* Header */}
      <div className='flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8 pb-6 border-b border-border'>
        <div>
          <h1 className='text-2xl font-bold tracking-tight bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent'>Attendees</h1>
          <p className='text-sm text-muted-foreground mt-1'>{event.name}</p>
        </div>
        <div className='flex items-center gap-2'>
          <Button
            variant='outline'
            onClick={() => setBulkOpen(true)}
            className='flex items-center gap-2'
          >
            <Upload size={16} />
            Bulk Invite
          </Button>
          <Button
            variant='primary'
            onClick={() => setAddOpen(true)}
            className='flex items-center gap-2'
          >
            <UserPlus size={16} />
            Invite Attendee
          </Button>
        </div>
      </div>

      {/* Stats bar */}
      <div className='flex items-center gap-6 mb-6'>
        <div className='flex items-center gap-2 text-sm text-muted-foreground'>
          <Users size={15} />
          <span>
            <span className='font-semibold text-foreground'>{attendees.length}</span>
            {event.attendeeCap ? ` / ${event.attendeeCap}` : ''} invited
          </span>
        </div>
        {attendees.length > 0 && (
          <span className='text-sm text-muted-foreground'>
            <span className='font-semibold text-foreground'>
              {attendees.filter((a) => a.onboardingCompleted).length}
            </span>{' '}
            joined
          </span>
        )}
      </div>

      {/* Table */}
      <div className='bg-white border border-border rounded-xl'>
        {attendees.length === 0 ? (
          <div className='flex flex-col items-center justify-center py-16 text-muted-foreground gap-3'>
            <Users size={32} className='opacity-30' />
            <p className='text-sm italic'>No attendees yet.</p>
            <Button variant='outline' size='sm' onClick={() => setAddOpen(true)} className='flex items-center gap-1.5 mt-1'>
              <UserPlus size={14} />
              Invite your first attendee
            </Button>
          </div>
        ) : (
          <div className='overflow-x-auto'>
            <table className='w-full text-sm'>
              <thead>
                <tr className='border-b border-border'>
                  <th className='text-left px-6 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground'>Name</th>
                  <th className='text-left px-6 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground'>Email</th>
                  <th className='text-left px-6 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground'>Invited</th>
                  <th className='text-left px-6 py-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground'>Status</th>
                  <th className='px-6 py-3' />
                </tr>
              </thead>
              <tbody className='divide-y divide-border/50'>
                {attendees.map((a) => {
                  const isConfirming = confirmingDeleteId === a.id;
                  const isDeletingThis = isDeleting && isConfirming;
                  return (
                    <tr key={a.id} className='group hover:bg-black/[0.02] transition-colors'>
                      <td className='px-6 py-4 font-medium text-foreground'>{a.name}</td>
                      <td className='px-6 py-4 text-muted-foreground'>{a.email}</td>
                      <td className='px-6 py-4 text-muted-foreground'>{format(new Date(a.invitedAt), 'PPP')}</td>
                      <td className='px-6 py-4'>
                        {a.onboardingCompleted ? (
                          <Badge variant='success'>Joined</Badge>
                        ) : (
                          <Badge variant='warning'>Invited</Badge>
                        )}
                      </td>
                      <td className='px-6 py-4 text-right'>
                        <div className='flex items-center justify-end gap-2'>
                          {isConfirming ? (
                            <>
                              <button
                                type='button'
                                onClick={() => setConfirmingDeleteId(null)}
                                className='text-xs text-muted-foreground hover:text-foreground transition-colors'
                                disabled={isDeletingThis}
                              >
                                Cancel
                              </button>
                              <button
                                type='button'
                                onClick={() => deleteAttendee(a.id, { onSuccess: () => setConfirmingDeleteId(null) })}
                                disabled={isDeletingThis}
                                className='text-xs font-semibold text-red-600 hover:text-red-700 transition-colors disabled:opacity-50'
                              >
                                {isDeletingThis ? 'Removing…' : 'Confirm Remove'}
                              </button>
                            </>
                          ) : (
                            <>
                              <Button
                                variant='outline'
                                size='sm'
                                onClick={() => setManagingAttendeeId(a.id)}
                              >
                                Manage
                              </Button>
                              {!a.onboardingCompleted && (
                                <Button
                                  variant='outline'
                                  size='sm'
                                  className='flex items-center gap-1.5'
                                  disabled={resendInvite.isPending}
                                  onClick={() => handleResend(a.id, a.email)}
                                >
                                  <RefreshCw size={13} />
                                  Resend
                                </Button>
                              )}
                              <button
                                type='button'
                                onClick={() => setConfirmingDeleteId(a.id)}
                                className='text-muted-foreground hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100'
                                title='Remove attendee'
                              >
                                <Trash2 size={15} />
                              </button>
                            </>
                          )}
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
    </div>
  );
}

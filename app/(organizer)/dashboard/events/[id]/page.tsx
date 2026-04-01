"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams, useSearchParams, useRouter, notFound } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Users, MapPin, Calendar, User, Palette, ImageIcon } from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { EditEventModal } from "@/components/organisms/edit-event-modal/edit-event-modal";
import { queryKeys } from "@/lib/query-keys";
import { useEvent, useDeleteEvent } from "@/lib/hooks/use-events";
import { useAttendees } from "@/lib/hooks/use-attendees";

export default function EventDetailPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: event, isLoading, isError } = useEvent(id);
  const { data: attendees = [] } = useAttendees(id);
  const { mutate: deleteEvent, isPending: isDeleting } = useDeleteEvent();
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  function handleDelete() {
    deleteEvent(id, {
      onSuccess: () => router.push('/dashboard'),
    });
  }

  useEffect(() => {
    if (searchParams.get("payment") === "success") {
      queryClient.invalidateQueries({ queryKey: queryKeys.events.detail(id) });
    }
  }, [id, searchParams, queryClient]);

  if (isLoading) {
    return (
      <div className='max-w-5xl mx-auto animate-pulse space-y-4'>
        <div className='h-48 bg-black/5 rounded-xl' />
        <div className='h-8 w-32 bg-black/5 rounded' />
        <div className='h-12 w-2/3 bg-black/5 rounded' />
        <div className='h-4 w-1/3 bg-black/5 rounded' />
      </div>
    );
  }

  if (isError || !event) {
    notFound();
  }

  return (
    <div className='max-w-5xl mx-auto'>

      {/* ── Breadcrumbs ────────────────────────────────────────────────── */}
      <div className='mb-5'>
        <Link
          href='/dashboard'
          className='text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-2'
        >
          ← Back to Events
        </Link>
      </div>

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className='flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-10 pb-8 border-b border-border'>
        <div>
          <h1 className='text-4xl font-bold tracking-tight bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent mb-2'>
            {event.name}
          </h1>
          {event.hostName && (
            <p className='text-sm text-muted-foreground mb-3'>
              Hosted by <span className='font-medium text-foreground'>{event.hostName}</span>
            </p>
          )}
          <div className='flex flex-wrap gap-2'>
            <Badge variant={event.status === "active" ? "success" : "warning"}>
              {event.status}
            </Badge>
            <Badge variant={event.paymentCompleted ? "success" : "warning"}>
              {event.paymentCompleted ? "Payment: Paid" : "Payment: Pending"}
            </Badge>
            {event.category && (
              <Badge variant='secondary'>{event.category}</Badge>
            )}
          </div>
        </div>

        <div className='flex flex-wrap gap-2'>
          <Button variant='outline' onClick={() => setEditOpen(true)}>
            Edit Event
          </Button>
          {confirmDelete ? (
            <>
              <Button
                variant='outline'
                onClick={() => setConfirmDelete(false)}
                disabled={isDeleting}
              >
                Cancel
              </Button>
              <Button
                variant='outline'
                className='text-red-600 border-red-200 hover:bg-red-50'
                onClick={handleDelete}
                disabled={isDeleting}
              >
                {isDeleting ? 'Deleting…' : 'Confirm Delete'}
              </Button>
            </>
          ) : (
            <Button
              variant='outline'
              className='text-red-500 hover:bg-red-50 hover:border-red-200'
              onClick={() => setConfirmDelete(true)}
            >
              Delete Event
            </Button>
          )}
          {!event.paymentCompleted && (
            <Link href={`/dashboard/events/${event.id}/payment`}>
              <Button variant='primary'>Activate Event</Button>
            </Link>
          )}
        </div>
      </div>

      <EditEventModal
        event={event}
        attendeeCount={attendees.length}
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
      />

      {/* ── Content Grid ───────────────────────────────────────────────── */}
      <div className='grid grid-cols-1 lg:grid-cols-3 gap-8'>

        {/* Left Column */}
        <div className='lg:col-span-2 space-y-6'>

          {/* About */}
          <section className='bg-white border border-border rounded-xl p-6'>
            <h2 className='text-sm font-semibold uppercase tracking-widest text-muted-foreground mb-3'>
              About this Event
            </h2>
            <p className='text-foreground leading-relaxed whitespace-pre-wrap'>
              {event.description || "No description provided for this event."}
            </p>
          </section>

          {/* Recent Activity */}
          <section className='bg-white border border-border rounded-xl p-6'>
            <h2 className='text-sm font-semibold uppercase tracking-widest text-muted-foreground mb-3'>
              Recent Activity
            </h2>
            <div className='text-center py-8 text-muted-foreground'>
              <p className='text-sm italic'>
                No activity yet. This event is still in the setup phase.
              </p>
            </div>
          </section>

          {/* Attendees Overview */}
          <section className='bg-white border border-border rounded-xl p-6'>
            <div className='flex items-center justify-between mb-4'>
              <div>
                <h2 className='text-sm font-semibold uppercase tracking-widest text-muted-foreground'>
                  Attendees
                </h2>
                <p className='text-xs text-muted-foreground mt-0.5'>
                  {attendees.length === 0 ? 'No attendees yet' : `${attendees.length} invited`}
                </p>
              </div>
              <Link href={`/dashboard/events/${id}/members`}>
                <Button variant='outline' size='sm' className='flex items-center gap-1.5'>
                  <Users size={15} />
                  {attendees.length === 0 ? 'Manage Attendees' : 'View All'}
                </Button>
              </Link>
            </div>

            {attendees.length === 0 ? (
              <div className='text-center py-6 text-muted-foreground'>
                <p className='text-sm italic'>No attendees yet.</p>
              </div>
            ) : (
              <div className='space-y-1'>
                {attendees.slice(0, 5).map((a) => (
                  <div
                    key={a.id}
                    className='flex items-center justify-between py-2 border-b border-border/50 last:border-0'
                  >
                    <div>
                      <p className='text-sm font-medium text-foreground'>{a.name}</p>
                      <p className='text-xs text-muted-foreground'>{a.email}</p>
                    </div>
                    <span className='text-xs text-muted-foreground'>
                      {format(new Date(a.invitedAt), 'MMM d')}
                    </span>
                  </div>
                ))}
                {attendees.length > 5 && (
                  <Link href={`/dashboard/events/${id}/members`} className='block pt-2'>
                    <p className='text-xs text-primary hover:underline text-center'>
                      +{attendees.length - 5} more — View all attendees
                    </p>
                  </Link>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Right Column — Event Details */}
        <div>
          <div className='bg-white border border-border rounded-xl p-6'>
            <h2 className='text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-5'>
              Event Details
            </h2>

            <div className='space-y-4'>

              {/* Status */}
              <div className='flex items-start gap-3'>
                <span className='text-xs text-muted-foreground w-20 shrink-0 pt-0.5'>Status</span>
                <Badge variant={event.status === 'active' ? 'success' : 'warning'}>
                  {event.status}
                </Badge>
              </div>

              {/* Payment */}
              <div className='flex items-start gap-3 border-t border-border/50 pt-4'>
                <span className='text-xs text-muted-foreground w-20 shrink-0 pt-0.5'>Payment</span>
                <Badge variant={event.paymentCompleted ? 'success' : 'warning'}>
                  {event.paymentCompleted ? 'Paid' : 'Pending'}
                </Badge>
              </div>

              {/* Host */}
              {event.hostName && (
                <div className='flex items-start gap-3 border-t border-border/50 pt-4'>
                  <User size={13} className='text-muted-foreground shrink-0 mt-0.5' />
                  <div>
                    <p className='text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5'>Host</p>
                    <p className='text-sm font-medium text-foreground'>{event.hostName}</p>
                  </div>
                </div>
              )}

              {/* Event Date */}
              <div className='flex items-start gap-3 border-t border-border/50 pt-4'>
                <Calendar size={13} className='text-muted-foreground shrink-0 mt-0.5' />
                <div>
                  <p className='text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5'>Event Date</p>
                  <p className='text-sm font-medium text-foreground'>
                    {event.eventDate
                      ? format(new Date(event.eventDate), 'PPP')
                      : <span className='text-muted-foreground/50 italic font-normal text-xs'>Not set</span>}
                  </p>
                </div>
              </div>

              {/* Location */}
              <div className='flex items-start gap-3 border-t border-border/50 pt-4'>
                <MapPin size={13} className='text-muted-foreground shrink-0 mt-0.5' />
                <div>
                  <p className='text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5'>Location</p>
                  <p className='text-sm font-medium text-foreground'>
                    {event.location ?? <span className='text-muted-foreground/50 italic font-normal text-xs'>Not set</span>}
                  </p>
                </div>
              </div>

              {/* Category */}
              <div className='flex items-start gap-3 border-t border-border/50 pt-4'>
                <span className='text-xs text-muted-foreground w-20 shrink-0 pt-0.5'>Type</span>
                <p className='text-sm font-medium text-foreground'>
                  {event.category ?? <span className='text-muted-foreground/50 italic font-normal text-xs'>Uncategorized</span>}
                </p>
              </div>

              {/* Capacity */}
              <div className='flex items-start gap-3 border-t border-border/50 pt-4'>
                <Users size={13} className='text-muted-foreground shrink-0 mt-0.5' />
                <div>
                  <p className='text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5'>Capacity</p>
                  <p className='text-sm font-medium text-foreground'>
                    {event.attendeeCap
                      ? `${event.attendeeCap.toLocaleString()} attendees`
                      : <span className='text-muted-foreground/50 italic font-normal text-xs'>Unlimited</span>}
                  </p>
                </div>
              </div>

              {/* Cover Image */}
              {event.coverImageUrl && (
                <div className='border-t border-border/50 pt-4'>
                  <p className='text-[10px] text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5'>
                    <ImageIcon size={11} />
                    Cover Image
                  </p>
                  <img
                    src={event.coverImageUrl}
                    alt={event.name}
                    className='w-full h-36 object-cover rounded-xl border border-border/50'
                  />
                </div>
              )}

              {/* Accent Color */}
              {event.accentColor && (
                <div className='flex items-start gap-3 border-t border-border/50 pt-4'>
                  <Palette size={13} className='text-muted-foreground shrink-0 mt-0.5' />
                  <div>
                    <p className='text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5'>Brand Color</p>
                    <div className='flex items-center gap-2'>
                      <span
                        className='w-4 h-4 rounded-full border border-black/10 shrink-0'
                        style={{ backgroundColor: event.accentColor }}
                      />
                      <span className='text-xs font-mono text-foreground'>{event.accentColor}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Created */}
              <div className='flex items-start gap-3 border-t border-border/50 pt-4'>
                <span className='text-xs text-muted-foreground w-20 shrink-0 pt-0.5'>Created</span>
                <p className='text-sm font-medium text-foreground'>
                  {format(new Date(event.createdAt), 'PPP')}
                </p>
              </div>

            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

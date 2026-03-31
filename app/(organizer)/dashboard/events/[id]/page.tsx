"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams, useSearchParams, useRouter, notFound } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";

import { Users } from "lucide-react";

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
      onSuccess: () => router.push('/dashboard/events'),
    });
  }

  useEffect(() => {
    if (searchParams.get("payment") === "success") {
      queryClient.invalidateQueries({ queryKey: queryKeys.events.detail(id) });
    }
  }, [id, searchParams, queryClient]);

  if (isLoading) {
    return (
      <div className='max-w-5xl mx-auto animate-pulse'>
        <div className='h-8 w-32 bg-black/5 rounded mb-6' />
        <div className='h-12 w-2/3 bg-black/5 rounded mb-4' />
        <div className='h-4 w-1/3 bg-black/5 rounded' />
      </div>
    );
  }

  if (isError || !event) {
    notFound();
  }

  const stats = [
    { label: "Status", value: event.status, isBadge: true },
    { label: "Category", value: event.category || "Uncategorized" },
    {
      label: "Capacity",
      value: event.attendeeCap ? `${event.attendeeCap} attendees` : "Unlimited",
    },
    { label: "Created", value: format(new Date(event.createdAt), "PPP") },
  ];

  return (
    <div className='max-w-5xl mx-auto'>
      {/* Breadcrumbs / Back */}
      <div className='mb-6'>
        <Link
          href='/dashboard/events'
          className='text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-2'
        >
          ← Back to Events
        </Link>
      </div>

      {/* Header */}
      <div className='flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-10 pb-8 border-b border-border'>
        <div>
          <h1 className='text-4xl font-bold tracking-tight bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent mb-4'>
            {event.name}
          </h1>
          <div className='flex flex-wrap gap-3'>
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
        <div className='flex gap-3'>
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
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
      />

      {/* Content Grid */}
      <div className='grid grid-cols-1 lg:grid-cols-3 gap-8'>
        {/* Left Column: Details */}
        <div className='lg:col-span-2 space-y-8'>
          <section className='bg-white border border-border rounded-xl p-6'>
            <h2 className='text-lg font-semibold mb-4 text-foreground'>
              About this Event
            </h2>
            <p className='text-muted-foreground leading-relaxed whitespace-pre-wrap'>
              {event.description || "No description provided for this event."}
            </p>
          </section>

          <section className='bg-white border border-border rounded-xl p-6'>
            <h2 className='text-lg font-semibold mb-4 text-foreground'>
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
                <h2 className='text-lg font-semibold text-foreground'>
                  Attendees
                </h2>
                <p className='text-xs text-muted-foreground mt-0.5'>
                  {attendees.length === 0
                    ? "No attendees yet"
                    : `${attendees.length} invited`}
                </p>
              </div>
              <Link href={`/dashboard/events/${id}/members`}>
                <Button
                  variant='outline'
                  size='sm'
                  className='flex items-center gap-1.5'
                >
                  <Users size={15} />
                  {attendees.length === 0 ? "Manage Attendees" : "View All"}
                </Button>
              </Link>
            </div>

            {attendees.length === 0 ? (
              <div className='text-center py-6 text-muted-foreground'>
                <p className='text-sm italic'>No attendees yet.</p>
              </div>
            ) : (
              <div className='space-y-2'>
                {attendees.slice(0, 4).map((a) => (
                  <div
                    key={a.id}
                    className='flex items-center justify-between py-2 border-b border-border/50 last:border-0'
                  >
                    <div>
                      <p className='text-sm font-medium text-foreground'>
                        {a.name}
                      </p>
                      <p className='text-xs text-muted-foreground'>{a.email}</p>
                    </div>
                    <span className='text-xs text-muted-foreground'>
                      {format(new Date(a.invitedAt), "MMM d")}
                    </span>
                  </div>
                ))}
                {attendees.length > 4 && (
                  <Link
                    href={`/dashboard/events/${id}/members`}
                    className='block pt-2'
                  >
                    <p className='text-xs text-primary hover:underline text-center'>
                      +{attendees.length - 4} more — View all attendees
                    </p>
                  </Link>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Stats & Meta */}
        <div className='space-y-6'>
          <div className='bg-white border border-border rounded-xl p-6'>
            <h2 className='text-sm font-semibold uppercase tracking-widest text-muted-foreground mb-4'>
              Event Details
            </h2>
            <dl className='space-y-4'>
              {stats.map((stat) => (
                <div
                  key={stat.label}
                  className='border-b border-border/50 pb-2 last:border-0 last:pb-0'
                >
                  <dt className='text-xs text-muted-foreground mb-1'>
                    {stat.label}
                  </dt>
                  <dd className='text-sm font-medium text-foreground'>
                    {stat.isBadge ? (
                      <Badge
                        variant={
                          stat.value === "active" ? "success" : "warning"
                        }
                      >
                        {stat.value as string}
                      </Badge>
                    ) : (
                      stat.value
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

        </div>
      </div>
    </div>
  );
}

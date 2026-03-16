import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { createClient } from "@/lib/supabase/server";
import { eventsService } from "@/services/supabase";

interface EventDetailPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function EventDetailPage({
  params,
}: EventDetailPageProps): Promise<React.ReactElement> {
  const { id } = await params;
  const cookieStore = cookies();
  const supabase = createClient(cookieStore);

  const { data: event, error } = await eventsService.getEvent(
    supabase,
    id,
  );

  if (error || !event) {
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
          <h1 className='text-4xl font-bold tracking-tight text-foreground mb-4'>
            {event.name}
          </h1>
          <div className='flex flex-wrap gap-3'>
            <Badge variant={event.status === "active" ? "success" : "warning"}>
              {event.status}
            </Badge>
            {event.category && (
              <Badge variant='secondary'>{event.category}</Badge>
            )}
          </div>
        </div>
        <div className='flex gap-3'>
          {event.status === "draft" && (
            <Link href={`/dashboard/events/${event.id}/payment`}>
              <Button variant='primary'>Activate Event</Button>
            </Link>
          )}
          <Button variant='secondary'>Edit Event</Button>
        </div>
      </div>

      {/* Content Grid */}
      <div className='grid grid-cols-1 lg:grid-cols-3 gap-8'>
        {/* Left Column: Details */}
        <div className='lg:col-span-2 space-y-8'>
          <section className='bg-[#141414] border border-border rounded-xl p-6'>
            <h2 className='text-lg font-semibold mb-4 text-foreground'>
              About this Event
            </h2>
            <p className='text-muted-foreground leading-relaxed whitespace-pre-wrap'>
              {event.description || "No description provided for this event."}
            </p>
          </section>

          <section className='bg-[#141414] border border-border rounded-xl p-6'>
            <h2 className='text-lg font-semibold mb-4 text-foreground'>
              Recent Activity
            </h2>
            <div className='text-center py-8 text-muted-foreground'>
              <p className='text-sm italic'>
                No activity yet. This event is still in the setup phase.
              </p>
            </div>
          </section>
        </div>

        {/* Right Column: Stats & Meta */}
        <div className='space-y-6'>
          <div className='bg-[#141414] border border-border rounded-xl p-6'>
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

          <div className='bg-[#141414] border border-border rounded-xl p-6'>
            <h2 className='text-sm font-semibold uppercase tracking-widest text-muted-foreground mb-4'>
              Quick Actions
            </h2>
            <div className='flex flex-col gap-3'>
              <Button
                variant='secondary'
                className='w-full text-left justify-start'
              >
                Duplicate Event
              </Button>
              <Button
                variant='secondary'
                className='w-full text-left justify-start text-red-500 hover:bg-red-500/10'
              >
                Archive Event
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

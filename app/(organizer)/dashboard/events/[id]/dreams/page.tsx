"use client";

import Link from "next/link";
import { useParams, notFound } from "next/navigation";
import { format } from "date-fns";
import { Sparkles } from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { useEvent } from "@/lib/hooks/use-events";
import { useDreamsByEvent } from "@/lib/hooks/use-dreams";

export default function EventDreamsPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const { data: event, isLoading: eventLoading, isError } = useEvent(id);
  const { data: dreams = [], isLoading: dreamsLoading } = useDreamsByEvent(id);

  if (eventLoading || dreamsLoading) {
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
          <h1 className='text-2xl font-bold tracking-tight bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent'>Dreams</h1>
          <p className='text-sm text-muted-foreground mt-1'>{event.name}</p>
        </div>
      </div>

      {/* Stats */}
      <div className='flex items-center gap-2 mb-6 text-sm text-muted-foreground'>
        <Sparkles size={15} className='text-primary/60' />
        <span>
          <span className='font-semibold text-foreground'>{dreams.length}</span> total
        </span>
      </div>

      {/* List */}
      <div className='bg-white border border-border rounded-xl'>
        {dreams.length === 0 ? (
          <div className='flex flex-col items-center justify-center py-16 text-muted-foreground gap-3'>
            <Sparkles size={32} className='opacity-30' />
            <p className='text-sm italic'>No dreams yet.</p>
            <p className='text-xs text-muted-foreground'>
              Attendees will see their dreams here once they complete onboarding.
            </p>
          </div>
        ) : (
          <div className='divide-y divide-border/50'>
            {dreams.map((dream) => (
              <div key={dream.id} className='px-6 py-4'>
                <p className='text-sm text-foreground leading-relaxed mb-2'>
                  {dream.description}
                </p>
                <div className='flex flex-wrap items-center gap-2'>
                  {dream.category && (
                    <Badge variant='primary' className='text-[10px]'>
                      {dream.category}
                    </Badge>
                  )}
                  {dream.tags.map((tag) => (
                    <span
                      key={tag}
                      className='text-[10px] text-muted-foreground bg-black/5 px-1.5 py-0.5 rounded'
                    >
                      {tag}
                    </span>
                  ))}
                  <span className='text-xs text-muted-foreground ml-auto'>
                    {format(new Date(dream.createdAt), 'PPP')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

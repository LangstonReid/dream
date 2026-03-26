"use client";

import Link from "next/link";
import { useParams, notFound } from "next/navigation";
import { format } from "date-fns";
import { Heart } from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { useEvent } from "@/lib/hooks/use-events";
import { useGivesByEvent } from "@/lib/hooks/use-gives";

export default function EventGivesPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const { data: event, isLoading: eventLoading, isError } = useEvent(id);
  const { data: gives = [], isLoading: givesLoading } = useGivesByEvent(id);

  if (eventLoading || givesLoading) {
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
          <h1 className='text-2xl font-bold tracking-tight bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent'>Gives</h1>
          <p className='text-sm text-muted-foreground mt-1'>{event.name}</p>
        </div>
      </div>

      {/* Stats */}
      <div className='flex items-center gap-2 mb-6 text-sm text-muted-foreground'>
        <Heart size={15} className='text-primary/60' />
        <span>
          <span className='font-semibold text-foreground'>{gives.length}</span> total
        </span>
      </div>

      {/* List */}
      <div className='bg-white border border-border rounded-xl'>
        {gives.length === 0 ? (
          <div className='flex flex-col items-center justify-center py-16 text-muted-foreground gap-3'>
            <Heart size={32} className='opacity-30' />
            <p className='text-sm italic'>No gives yet.</p>
            <p className='text-xs text-muted-foreground'>
              Attendees will see their gives here once they complete onboarding.
            </p>
          </div>
        ) : (
          <div className='divide-y divide-border/50'>
            {gives.map((give) => (
              <div key={give.id} className='px-6 py-4'>
                <p className='text-sm text-foreground leading-relaxed mb-2'>
                  {give.description}
                </p>
                <div className='flex flex-wrap items-center gap-2'>
                  {give.category && (
                    <Badge variant='primary' className='text-[10px]'>
                      {give.category}
                    </Badge>
                  )}
                  {give.tags.map((tag) => (
                    <span
                      key={tag}
                      className='text-[10px] text-muted-foreground bg-black/5 px-1.5 py-0.5 rounded'
                    >
                      {tag}
                    </span>
                  ))}
                  <span className='text-xs text-muted-foreground ml-auto'>
                    {format(new Date(give.createdAt), 'PPP')}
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

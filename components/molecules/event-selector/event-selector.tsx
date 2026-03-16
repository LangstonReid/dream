"use client";

import { useState, useRef, useEffect } from "react";
import { Badge } from "@/components/atoms/badge";
import type { Event, EventStatus } from "@/types/entities";

interface EventSelectorProps {
  events: Event[];
  selectedEvent: Event | null;
  onSelect: (event: Event) => void;
  loading?: boolean;
}

const statusVariant = (s: EventStatus) => {
  if (s === "active") return "success";
  if (s === "draft") return "warning";
  return "default";
};

export function EventSelector({
  events,
  selectedEvent,
  onSelect,
  loading = false,
}: EventSelectorProps): React.ReactElement {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  if (loading) {
    return (
      <div className='mx-3 my-3 px-3 py-2.5 rounded-lg bg-white/5 animate-pulse h-10' />
    );
  }

  if (events.length === 0) {
    return (
      <div className='mx-3 my-3 px-3 py-2.5 rounded-lg border border-dashed border-border text-xs text-muted-foreground'>
        No events yet
      </div>
    );
  }

  return (
    <div ref={ref} className='relative mx-3 my-3'>
      {/* Trigger */}
      <button
        type='button'
        onClick={() => setOpen((p) => !p)}
        className='w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-white/5 border border-border hover:border-primary/40 hover:bg-primary/5 transition-all duration-200 text-left group'
      >
        {/* Colored dot for event status */}
        <span
          className={[
            "w-2 h-2 rounded-full shrink-0",
            selectedEvent?.status === "active"
              ? "bg-green-500"
              : selectedEvent?.status === "draft"
                ? "bg-yellow-400"
                : "bg-zinc-500",
          ].join(" ")}
        />
        <span className='flex-1 min-w-0'>
          <span className='text-sm font-medium text-foreground truncate block'>
            {selectedEvent?.name ?? "Select event…"}
          </span>
          {selectedEvent && (
            <span className='text-[11px] text-muted-foreground capitalize'>
              {selectedEvent.status}
            </span>
          )}
        </span>
        {/* Chevron */}
        <svg
          width='14'
          height='14'
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          strokeLinecap='round'
          strokeLinejoin='round'
          className={[
            "text-muted-foreground transition-transform duration-200",
            open ? "rotate-180" : "",
          ].join(" ")}
        >
          <polyline points='6 9 12 15 18 9' />
        </svg>
      </button>

      {/* Dropdown */}
      {open && (
        <div className='absolute top-full left-0 right-0 mt-1 z-50 bg-[#1a1a1a] border border-border rounded-lg shadow-[0_8px_32px_rgba(0,0,0,0.5)] overflow-hidden animate-[fadeIn_0.15s_ease]'>
          <p className='px-3 pt-2.5 pb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground'>
            Your Events
          </p>
          <ul className='max-h-52 overflow-y-auto pb-1.5'>
            {events.map((event) => (
              <li key={event.id}>
                <button
                  type='button'
                  onClick={() => {
                    onSelect(event);
                    setOpen(false);
                  }}
                  className={[
                    "w-full flex items-center gap-2.5 px-3 py-2 text-sm transition-colors duration-150",
                    event.id === selectedEvent?.id
                      ? "text-primary bg-primary/10"
                      : "text-foreground hover:bg-white/5",
                  ].join(" ")}
                >
                  <span
                    className={[
                      "w-2 h-2 rounded-full shrink-0",
                      event.status === "active"
                        ? "bg-green-500"
                        : event.status === "draft"
                          ? "bg-yellow-400"
                          : "bg-zinc-500",
                    ].join(" ")}
                  />
                  <span className='flex-1 text-left truncate font-medium'>
                    {event.name}
                  </span>
                  <Badge
                    variant={statusVariant(event.status)}
                    className='shrink-0'
                  >
                    {event.status}
                  </Badge>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

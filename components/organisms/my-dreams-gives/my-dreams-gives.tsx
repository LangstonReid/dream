"use client";

import { useState } from "react";
import { ChevronDown, Sparkles, Heart } from "lucide-react";

import { Badge } from "@/components/atoms/badge";

interface DreamOrGive {
  id: string;
  description: string;
  category: string | null;
  tags: string[] | null;
}

interface MyDreamsAndGivesProps {
  dreams: DreamOrGive[];
  gives: DreamOrGive[];
}

function CountPill({ count }: { count: number }): React.ReactElement {
  return (
    <span className='inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-black/[0.06] text-[11px] font-semibold text-muted-foreground'>
      {count}
    </span>
  );
}

function ItemCard({ item }: { item: DreamOrGive }): React.ReactElement {
  return (
    <div className='bg-black/[0.03] border border-border/40 rounded-xl px-3.5 py-2.5'>
      <p className='text-sm text-foreground leading-snug mb-1.5'>
        {item.description}
      </p>
      {(item.category || (item.tags && item.tags.length > 0)) && (
        <div className='flex flex-wrap gap-1.5'>
          {item.category && (
            <Badge variant='primary' className='text-[10px]'>
              {item.category}
            </Badge>
          )}
          {(item.tags ?? []).map((t) => (
            <span
              key={t}
              className='text-[10px] text-muted-foreground bg-black/5 px-1.5 py-0.5 rounded'
            >
              {t}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function MyDreamsAndGives({
  dreams,
  gives,
}: MyDreamsAndGivesProps): React.ReactElement {
  const [open, setOpen] = useState(false);

  return (
    <div className='bg-white border border-border/60 rounded-2xl overflow-hidden'>
      <button
        type='button'
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className='w-full flex items-center gap-2 px-5 py-3.5 text-left hover:bg-black/[0.015] transition-colors'
      >
        <span className='text-sm font-semibold text-foreground flex items-center gap-2 flex-wrap'>
          <span className='inline-flex items-center gap-1.5'>
            <Sparkles size={13} className='text-primary shrink-0' />
            My Dreams
          </span>
          <CountPill count={dreams.length} />
          <span className='text-muted-foreground/60 mx-0.5'>&amp;</span>
          <span className='inline-flex items-center gap-1.5'>
            <Heart size={13} className='text-primary shrink-0' />
            Gives
          </span>
          <CountPill count={gives.length} />
        </span>
        <ChevronDown
          size={16}
          className={[
            "ml-auto text-muted-foreground/70 shrink-0 transition-transform duration-200",
            open ? "rotate-180" : "rotate-0",
          ].join(" ")}
        />
      </button>

      {open && (
        <div className='border-t border-border/50 grid grid-cols-1 sm:grid-cols-2 gap-px bg-border/50'>
          {/* Dreams column */}
          <div className='bg-white p-4 space-y-2.5'>
            <p className='text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 mb-1'>
              Dreams
            </p>
            {dreams.length === 0 ? (
              <p className='text-xs text-muted-foreground/50 italic text-center py-4'>
                No dreams added.
              </p>
            ) : (
              dreams.map((d) => <ItemCard key={d.id} item={d} />)
            )}
          </div>

          {/* Gives column */}
          <div className='bg-white p-4 space-y-2.5'>
            <p className='text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 mb-1'>
              Gives
            </p>
            {gives.length === 0 ? (
              <p className='text-xs text-muted-foreground/50 italic text-center py-4'>
                No gives added.
              </p>
            ) : (
              gives.map((g) => <ItemCard key={g.id} item={g} />)
            )}
          </div>
        </div>
      )}
    </div>
  );
}

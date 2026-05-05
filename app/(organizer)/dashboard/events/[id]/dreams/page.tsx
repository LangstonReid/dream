"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useParams, notFound } from "next/navigation";
import { format } from "date-fns";
import { Sparkles, Search } from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { useEvent } from "@/lib/hooks/use-events";
import { useDreamsByEvent } from "@/lib/hooks/use-dreams";
import { useAttendees } from "@/lib/hooks/use-attendees";

export default function EventDreamsPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const { data: event, isLoading: eventLoading, isError } = useEvent(id);
  const { data: dreams = [], isLoading: dreamsLoading } = useDreamsByEvent(id);
  const { data: attendees = [] } = useAttendees(id);
  const [search, setSearch] = useState("");

  const attendeeMap = useMemo(
    () => Object.fromEntries(attendees.map((a) => [a.id, a])),
    [attendees],
  );

  const filtered = useMemo(() => {
    if (!search.trim()) return dreams;
    const q = search.toLowerCase();
    return dreams.filter((d) => {
      const attendee = d.attendeeId ? attendeeMap[d.attendeeId] : null;
      return (
        d.description.toLowerCase().includes(q) ||
        (d.category ?? "").toLowerCase().includes(q) ||
        (attendee?.name ?? "").toLowerCase().includes(q) ||
        (attendee?.email ?? "").toLowerCase().includes(q)
      );
    });
  }, [dreams, search, attendeeMap]);

  if (eventLoading || dreamsLoading) {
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
            Dreams
          </h1>
          <p className="text-sm text-muted-foreground mt-1">{event.name}</p>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Sparkles size={15} className="text-primary/60" />
          <span>
            <span className="font-semibold text-foreground">
              {dreams.length}
            </span>{" "}
            total
          </span>
        </div>
      </div>

      {/* Search */}
      <div className="relative mb-4">
        <Search
          size={15}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by attendee, description, or category…"
          className="w-full pl-9 pr-4 py-2.5 text-sm border border-border rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-colors"
        />
      </div>

      {/* Table */}
      <div className="bg-white border border-border rounded-xl">
        {dreams.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
            <Sparkles size={32} className="opacity-30" />
            <p className="text-sm italic">No dreams yet.</p>
            <p className="text-xs">
              Attendees will see their dreams here once they complete
              onboarding.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground gap-2">
            <p className="text-sm italic">No dreams match your search.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-black/[0.01]">
                  <th className="text-left px-5 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Attendee
                  </th>
                  <th className="text-left px-5 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Dream
                  </th>
                  <th className="text-left px-5 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Category
                  </th>
                  <th className="text-left px-5 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Tags
                  </th>
                  <th className="text-right px-5 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Date
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {filtered.map((dream) => {
                  const attendee = dream.attendeeId
                    ? attendeeMap[dream.attendeeId]
                    : null;
                  return (
                    <tr
                      key={dream.id}
                      className="hover:bg-black/[0.01] transition-colors"
                    >
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {attendee ? (
                          <div>
                            <p className="font-medium text-foreground text-sm">
                              {attendee.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {attendee.email}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground/50 italic">
                            Unknown
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 max-w-xs">
                        <p className="text-sm text-foreground leading-relaxed">
                          {dream.description}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {dream.category ? (
                          <Badge variant="primary" className="text-[10px]">
                            {dream.category}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground/40">
                            —
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap gap-1">
                          {dream.tags.length === 0 ? (
                            <span className="text-xs text-muted-foreground/40">
                              —
                            </span>
                          ) : (
                            dream.tags.map((tag) => (
                              <span
                                key={tag}
                                className="text-[10px] text-muted-foreground bg-black/5 px-1.5 py-0.5 rounded"
                              >
                                {tag}
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap text-xs text-muted-foreground">
                        {format(new Date(dream.createdAt), "MMM d, yyyy")}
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

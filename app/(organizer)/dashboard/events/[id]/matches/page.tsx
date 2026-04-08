"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import Link from "next/link";
import { useParams, notFound } from "next/navigation";
import {
  Search,
  Sparkles,
  RefreshCw,
  Check,
  X,
  AlertCircle,
  PencilLine,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Modal } from "@/components/atoms/modal";
import { CreateMatchModal } from "@/components/organisms/create-match-modal/create-match-modal";
import { useEvent } from "@/lib/hooks/use-events";
import { useAdminAttendees, useAdminMatches } from "@/lib/hooks/use-admin";
import type { AISuggestion } from "@/app/api/events/[id]/admin/ai-suggestions/route";

// ─── AI Suggestions Modal ─────────────────────────────────────────────────────

interface AISuggestionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchToManual: () => void;
  eventId: string;
  canSuggest: boolean;
  canManualMatch: boolean;
}

function AISuggestionsModal({
  isOpen,
  onClose,
  onSwitchToManual,
  eventId,
  canSuggest,
  canManualMatch,
}: AISuggestionsModalProps): React.ReactElement {
  const [suggestions, setSuggestions] = useState<AISuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emptyMessage, setEmptyMessage] = useState<string | null>(null);
  const [hasFetched, setHasFetched] = useState(false);
  const [processingIds, setProcessingIds] = useState<Set<string>>(new Set());

  const fetchSuggestions = useCallback(async () => {
    setLoading(true);
    setError(null);
    setEmptyMessage(null);
    try {
      const res = await fetch(`/api/events/${eventId}/admin/ai-suggestions`, {
        method: "POST",
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: AISuggestion[];
        message?: string;
      };
      if (!json.success) {
        setError(json.message ?? "AI suggestions could not be loaded. Please try again.");
        setSuggestions([]);
      } else {
        const data = json.data ?? [];
        setSuggestions(data);
        if (data.length === 0) {
          setEmptyMessage(
            json.message ??
              "No new suggestions available. All possible pairs have already been matched or reviewed.",
          );
        }
      }
      setHasFetched(true);
    } catch {
      setError("AI suggestions could not be loaded. Please try again.");
      setSuggestions([]);
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  // Auto-fetch on first open so suggestions appear without an extra click.
  useEffect(() => {
    if (isOpen && canSuggest && !hasFetched && !loading) {
      void fetchSuggestions();
    }
  }, [isOpen, canSuggest, hasFetched, loading, fetchSuggestions]);

  async function handleAccept(s: AISuggestion) {
    const pairKey = `${s.attendeeAId}:${s.attendeeBId}`;
    setProcessingIds((prev) => new Set(prev).add(pairKey));
    try {
      const res = await fetch(`/api/events/${eventId}/admin/ai-suggestions/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attendeeAId: s.attendeeAId,
          attendeeBId: s.attendeeBId,
          reasoning: s.reasoning,
        }),
      });
      const json = (await res.json()) as { success: boolean; message?: string };
      if (json.success) {
        toast.success(
          "Match created successfully. Both attendees will be notified when notifications are sent.",
        );
        setSuggestions((prev) =>
          prev.filter(
            (x) => !(x.attendeeAId === s.attendeeAId && x.attendeeBId === s.attendeeBId),
          ),
        );
      } else {
        toast.error(json.message ?? "Failed to create match.");
      }
    } catch {
      toast.error("Failed to create match.");
    } finally {
      setProcessingIds((prev) => {
        const next = new Set(prev);
        next.delete(pairKey);
        return next;
      });
    }
  }

  async function handleDeny(s: AISuggestion) {
    const pairKey = `${s.attendeeAId}:${s.attendeeBId}`;
    setProcessingIds((prev) => new Set(prev).add(pairKey));
    try {
      await fetch(`/api/events/${eventId}/admin/ai-suggestions/deny`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attendeeAId: s.attendeeAId,
          attendeeBId: s.attendeeBId,
          reasoning: s.reasoning,
        }),
      });
      setSuggestions((prev) =>
        prev.filter(
          (x) => !(x.attendeeAId === s.attendeeAId && x.attendeeBId === s.attendeeBId),
        ),
      );
    } catch {
      // silent
    } finally {
      setProcessingIds((prev) => {
        const next = new Set(prev);
        next.delete(pairKey);
        return next;
      });
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="AI Match Suggestions" maxWidth="max-w-2xl">
      <div className='space-y-5'>
        {/* Trigger / refresh */}
        <div className='flex items-center justify-between'>
          <p className='text-sm text-muted-foreground'>
            {hasFetched
              ? "Ranked by AI confidence. Accept or deny each suggestion."
              : "Click below to generate AI-powered match suggestions for this event."}
          </p>
          <Button
            variant={hasFetched ? "outline" : "primary"}
            size='sm'
            onClick={fetchSuggestions}
            disabled={!canSuggest || loading}
            className='flex items-center gap-2 shrink-0'
          >
            {loading ? (
              <RefreshCw size={14} className='animate-spin' />
            ) : hasFetched ? (
              <RefreshCw size={14} />
            ) : (
              <Sparkles size={14} />
            )}
            {loading ? "Loading…" : hasFetched ? "Refresh" : "Get Suggestions"}
          </Button>
        </div>

        {/* Error */}
        {error && (
          <div className='flex items-center gap-2 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-sm'>
            <AlertCircle size={15} className='shrink-0' />
            {error}
          </div>
        )}

        {/* Empty */}
        {emptyMessage && !error && (
          <p className='text-sm text-muted-foreground italic'>{emptyMessage}</p>
        )}

        {/* Suggestion cards */}
        {suggestions.length > 0 && (
          <div className='space-y-3 max-h-[60vh] overflow-y-auto pr-1'>
            {suggestions.map((s) => {
              const pairKey = `${s.attendeeAId}:${s.attendeeBId}`;
              const isProcessing = processingIds.has(pairKey);
              return (
                <div
                  key={pairKey}
                  className='bg-white border border-border rounded-xl p-5 space-y-3 hover:border-primary/30 transition-all'
                >
                  {/* Header */}
                  <div className='flex items-center justify-between'>
                    <p className='text-xs font-semibold uppercase tracking-wider text-muted-foreground'>
                      Match suggestion
                    </p>
                    <span className='text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full'>
                      {s.confidence}% match
                    </span>
                  </div>

                  {/* Giver */}
                  <div>
                    <p className='text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5'>
                      Giver
                    </p>
                    <p className='font-semibold text-foreground text-sm'>{s.attendeeAName}</p>
                    {s.attendeeAOccupation && (
                      <p className='text-xs text-muted-foreground'>{s.attendeeAOccupation}</p>
                    )}
                    <div className='mt-1.5'>
                      <span
                        className='inline-block text-xs px-2 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-100'
                        title={s.attendeeAGive}
                      >
                        {s.attendeeAGive.length > 60
                          ? s.attendeeAGive.slice(0, 60) + "…"
                          : s.attendeeAGive}
                      </span>
                    </div>
                  </div>

                  {/* Receiver */}
                  <div>
                    <p className='text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5'>
                      Receiver
                    </p>
                    <p className='font-semibold text-foreground text-sm'>{s.attendeeBName}</p>
                    {s.attendeeBOccupation && (
                      <p className='text-xs text-muted-foreground'>{s.attendeeBOccupation}</p>
                    )}
                    <div className='mt-1.5'>
                      <span
                        className='inline-block text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100'
                        title={s.attendeeBDream}
                      >
                        {s.attendeeBDream.length > 60
                          ? s.attendeeBDream.slice(0, 60) + "…"
                          : s.attendeeBDream}
                      </span>
                    </div>
                  </div>

                  {/* Reasoning */}
                  {s.reasoning && (
                    <p className='text-xs text-muted-foreground italic border-t border-border pt-2'>
                      {s.reasoning}
                    </p>
                  )}

                  {/* Actions */}
                  <div className='flex items-center gap-2 pt-1'>
                    <Button
                      variant='primary'
                      size='sm'
                      onClick={() => handleAccept(s)}
                      disabled={isProcessing}
                      className='flex items-center gap-1.5 flex-1'
                    >
                      <Check size={13} />
                      Accept
                    </Button>
                    <Button
                      variant='outline'
                      size='sm'
                      onClick={() => handleDeny(s)}
                      disabled={isProcessing}
                      className='flex items-center gap-1.5 flex-1'
                    >
                      <X size={13} />
                      Deny
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Manual matching escape hatch */}
        <div className='border-t border-border pt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3'>
          <p className='text-xs text-muted-foreground'>
            Prefer to pick the giver, give, receiver and dream yourself?
          </p>
          <Button
            variant='outline'
            size='sm'
            onClick={onSwitchToManual}
            disabled={!canManualMatch}
            className='flex items-center gap-1.5 shrink-0'
          >
            <PencilLine size={14} />
            Manual Matching
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const { data: event, isLoading: eventLoading, isError } = useEvent(id);
  const { data: adminAttendees = [], isLoading: attendeesLoading } = useAdminAttendees(id);
  const { data: existingMatches = [] } = useAdminMatches(id);

  const [search, setSearch] = useState("");
  const [matchOpen, setMatchOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const filtered = useMemo(() => {
    if (!search.trim()) return adminAttendees;
    const q = search.toLowerCase();
    return adminAttendees.filter((entry) => {
      if (entry.attendee.name.toLowerCase().includes(q)) return true;
      if (entry.attendee.email.toLowerCase().includes(q)) return true;
      if (entry.dreams.some((d) => d.description.toLowerCase().includes(q))) return true;
      if (entry.gives.some((g) => g.description.toLowerCase().includes(q))) return true;
      return false;
    });
  }, [adminAttendees, search]);

  if (eventLoading || attendeesLoading) {
    return (
      <div className='max-w-5xl mx-auto animate-pulse'>
        <div className='h-8 w-32 bg-black/5 rounded mb-6' />
        <div className='h-12 w-2/3 bg-black/5 rounded mb-4' />
        <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className='h-40 bg-black/5 rounded-xl' />
          ))}
        </div>
      </div>
    );
  }

  if (isError || !event) notFound();

  const hasGivesOrDreams = adminAttendees.some(
    (e) => e.gives.length > 0 || e.dreams.length > 0,
  );
  const canSuggest = adminAttendees.length >= 2 && hasGivesOrDreams;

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
          <h1 className='text-2xl font-bold tracking-tight bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent'>
            Match Panel
          </h1>
          <p className='text-sm text-muted-foreground mt-1'>{event.name}</p>
        </div>

        <div className='flex items-center gap-2'>
          <Button
            variant='primary'
            onClick={() => setAiOpen(true)}
            className='flex items-center gap-2'
            disabled={adminAttendees.length < 2 || !hasGivesOrDreams}
          >
            <Sparkles size={16} />
            Create Match
          </Button>
        </div>
      </div>

      {/* Search */}
      <div className='relative mb-6'>
        <Search
          size={16}
          className='absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground'
        />
        <input
          type='text'
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder='Search by name, email, or keyword in dreams or gives…'
          className='w-full pl-9 pr-4 py-2.5 text-sm border border-border rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-colors'
        />
      </div>

      {/* Attendee Cards */}
      {adminAttendees.length === 0 ? (
        <div className='text-center py-16 text-muted-foreground'>
          <p className='text-sm italic'>
            No attendees yet. Invite attendees to get started.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className='text-center py-16 text-muted-foreground'>
          <p className='text-sm italic'>No attendees match your search.</p>
        </div>
      ) : (
        <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
          {filtered.map(({ attendee, dreams, gives }) => {
            const matchCount = existingMatches.filter(
              (m) => m.attendeeAId === attendee.id || m.attendeeBId === attendee.id,
            ).length;

            return (
              <Link
                key={attendee.id}
                href={`/dashboard/events/${id}/matches/${attendee.id}`}
                className='block bg-white border border-border rounded-xl p-5 space-y-3 hover:border-primary/40 hover:shadow-sm transition-all cursor-pointer'
              >
                <div className='flex items-start justify-between gap-2'>
                  <div>
                    <p className='font-semibold text-foreground'>{attendee.name}</p>
                    <p className='text-xs text-muted-foreground'>{attendee.email}</p>
                  </div>
                  <div className='flex items-center gap-2 shrink-0'>
                    {matchCount > 0 && (
                      <span className='text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium'>
                        {matchCount} match{matchCount !== 1 ? "es" : ""}
                      </span>
                    )}
                    {attendee.onboardingCompleted ? (
                      <Badge variant='success'>Joined</Badge>
                    ) : (
                      <Badge variant='warning'>Invited</Badge>
                    )}
                  </div>
                </div>

                <div>
                  <p className='text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5'>
                    Dreams
                  </p>
                  {dreams.length === 0 ? (
                    <p className='text-xs text-muted-foreground/60 italic'>None yet</p>
                  ) : (
                    <div className='flex flex-wrap gap-1.5'>
                      {dreams.map((d) => (
                        <span
                          key={d.id}
                          className='inline-block text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100'
                          title={d.description}
                        >
                          {d.description.length > 40
                            ? d.description.slice(0, 40) + "…"
                            : d.description}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className='text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5'>
                    Gives
                  </p>
                  {gives.length === 0 ? (
                    <p className='text-xs text-muted-foreground/60 italic'>None yet</p>
                  ) : (
                    <div className='flex flex-wrap gap-1.5'>
                      {gives.map((g) => (
                        <span
                          key={g.id}
                          className='inline-block text-xs px-2 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-100'
                          title={g.description}
                        >
                          {g.description.length > 40
                            ? g.description.slice(0, 40) + "…"
                            : g.description}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Modals */}
      <CreateMatchModal
        eventId={id}
        adminAttendees={adminAttendees}
        existingMatches={existingMatches}
        isOpen={matchOpen}
        onClose={() => setMatchOpen(false)}
      />
      <AISuggestionsModal
        isOpen={aiOpen}
        onClose={() => setAiOpen(false)}
        onSwitchToManual={() => {
          setAiOpen(false);
          setMatchOpen(true);
        }}
        eventId={id}
        canSuggest={canSuggest}
        canManualMatch={adminAttendees.length >= 2 && hasGivesOrDreams}
      />
    </div>
  );
}

"use client";

import { Mail, Phone, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Avatar } from "@/components/atoms/avatar";

interface PersonCard {
  matchId: string;
  name: string;
  email: string;
  phone: string | null;
  photoUrl: string | null;
  occupation: string | null;
  whySentence: string | null;
  matchCount?: number;
}

interface PeopleWorthMeetingProps {
  eventId: string;
  token: string;
}

const HEADERS = {
  ongoing: "People in this community you should meet right now & why",
  pre_event:
    "The most valuable people attending this event\u2026 know them before you walk in & why",
};

export function PeopleWorthMeeting({
  eventId,
  token,
}: PeopleWorthMeetingProps): React.ReactElement | null {
  const [people, setPeople] = useState<PersonCard[]>([]);
  const [matchingMode, setMatchingMode] = useState<string>("pre_event");
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/event/${eventId}/people-worth-meeting?token=${token}`)
      .then((r) => r.json())
      .then((json) => {
        if (json.success && json.data) {
          setPeople(json.data.people ?? []);
          setMatchingMode(json.data.matchingMode ?? "pre_event");
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [eventId, token]);

  if (loading) {
    return (
      <div className="mb-8">
        <div className="h-6 w-64 bg-surface-2 rounded animate-pulse mb-4" />
        <div className="flex justify-center gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="w-48 h-52 bg-surface-2 rounded-xl animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (people.length === 0) return null;

  const expanded = people.find((p) => p.matchId === expandedId);
  const header =
    HEADERS[matchingMode as keyof typeof HEADERS] ?? HEADERS.pre_event;

  return (
    <div className="mb-8">
      <h2 className="text-lg font-bold text-foreground mb-1">
        People Worth Meeting
      </h2>
      <p className="text-sm text-muted-foreground mb-5">{header}</p>

      <div
        className={`flex flex-wrap gap-4 ${people.length < 5 ? "justify-center" : "justify-start"}`}
      >
        {people.map((person) => (
          <button
            key={person.matchId}
            type="button"
            onClick={() => setExpandedId(person.matchId)}
            className="w-44 bg-surface border border-border rounded-xl p-4 text-left hover:border-primary/40 hover:shadow-sm transition-all"
          >
            <Avatar
              photoUrl={person.photoUrl}
              name={person.name}
              email={person.email}
              className="mx-auto mb-3 h-14 w-14 text-lg"
            />
            <p className="text-sm font-semibold text-foreground text-center truncate">
              {person.name}
            </p>
            {person.matchCount && person.matchCount > 1 && (
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-primary text-center">
                {person.matchCount} matches
              </p>
            )}
            {person.whySentence && (
              <p className="text-xs text-muted-foreground mt-2 leading-snug line-clamp-3 text-center">
                {person.whySentence}
              </p>
            )}
          </button>
        ))}
      </div>

      {expanded && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <button
            type="button"
            className="absolute inset-0 cursor-default"
            onClick={() => setExpandedId(null)}
            aria-label="Close match details"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Match details for ${expanded.name}`}
            className="relative bg-surface rounded-xl shadow-[var(--card-shadow)] max-w-sm w-full mx-4 p-6"
          >
            <button
              type="button"
              onClick={() => setExpandedId(null)}
              className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors"
            >
              <X size={18} />
            </button>

            <div className="flex flex-col items-center text-center">
              <Avatar
                photoUrl={expanded.photoUrl}
                name={expanded.name}
                email={expanded.email}
                className="mb-4 h-20 w-20 text-2xl"
              />

              <h3 className="text-lg font-bold text-foreground">
                {expanded.name}
              </h3>
              {expanded.matchCount && expanded.matchCount > 1 && (
                <p className="mt-1 text-xs font-semibold text-primary">
                  {expanded.matchCount} matched reasons
                </p>
              )}
              {expanded.occupation && (
                <p className="text-sm text-muted-foreground mt-0.5">
                  {expanded.occupation}
                </p>
              )}

              {expanded.whySentence && (
                <p className="text-sm text-foreground/80 mt-3 leading-relaxed">
                  {expanded.whySentence}
                </p>
              )}

              <div className="w-full border-t border-border mt-5 pt-4 space-y-3">
                <a
                  href={`mailto:${expanded.email}`}
                  className="flex items-center gap-3 text-sm text-foreground hover:text-primary transition-colors"
                >
                  <Mail size={15} className="text-muted-foreground shrink-0" />
                  {expanded.email}
                </a>
                {expanded.phone && (
                  <a
                    href={`tel:${expanded.phone}`}
                    className="flex items-center gap-3 text-sm text-foreground hover:text-primary transition-colors"
                  >
                    <Phone
                      size={15}
                      className="text-muted-foreground shrink-0"
                    />
                    {expanded.phone}
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

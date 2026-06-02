"use client";

import { Mail, Phone, X } from "lucide-react";
import { useEffect, useState } from "react";

interface PersonCard {
  matchId: string;
  name: string;
  email: string;
  phone: string | null;
  photoUrl: string | null;
  occupation: string | null;
  whySentence: string | null;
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
        <div className="h-6 w-64 bg-black/5 rounded animate-pulse mb-4" />
        <div className="flex justify-center gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="w-48 h-52 bg-black/5 rounded-xl animate-pulse"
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
            className="w-44 bg-white border border-border rounded-xl p-4 text-left hover:border-primary/40 hover:shadow-sm transition-all"
          >
            {person.photoUrl ? (
              <img
                src={person.photoUrl}
                alt={person.name}
                className="w-14 h-14 rounded-full object-cover border border-border mx-auto mb-3"
              />
            ) : (
              <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
                <span className="text-lg font-bold text-primary">
                  {person.name.charAt(0).toUpperCase()}
                </span>
              </div>
            )}
            <p className="text-sm font-semibold text-foreground text-center truncate">
              {person.name}
            </p>
            {person.whySentence && (
              <p className="text-xs text-muted-foreground mt-2 leading-snug line-clamp-3 text-center">
                {person.whySentence}
              </p>
            )}
          </button>
        ))}
      </div>

      {expanded && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
          onClick={() => setExpandedId(null)}
          onKeyDown={(e) => e.key === "Escape" && setExpandedId(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-xl max-w-sm w-full mx-4 p-6 relative"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setExpandedId(null)}
              className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors"
            >
              <X size={18} />
            </button>

            <div className="flex flex-col items-center text-center">
              {expanded.photoUrl ? (
                <img
                  src={expanded.photoUrl}
                  alt={expanded.name}
                  className="w-20 h-20 rounded-full object-cover border border-border mb-4"
                />
              ) : (
                <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                  <span className="text-2xl font-bold text-primary">
                    {expanded.name.charAt(0).toUpperCase()}
                  </span>
                </div>
              )}

              <h3 className="text-lg font-bold text-foreground">
                {expanded.name}
              </h3>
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

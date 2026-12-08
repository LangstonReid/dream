"use client";

import { Calendar, ChevronDown, MapPin, Users } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AttendeePresenceRow } from "@/components/atoms/attendee-presence-row/attendee-presence-row";
import { Avatar } from "@/components/atoms/avatar";
import { Badge } from "@/components/atoms/badge";
import { formatCreatedDate } from "@/components/dream/event-stub";
import {
  AttendeeMatchesList,
  type AttendeeMatchView,
} from "@/components/organisms/attendee-matches-list/attendee-matches-list";
import { AttendeeMessagesPanel } from "@/components/organisms/attendee-messages-panel/attendee-messages-panel";
import { AttendeeProfileCard } from "@/components/organisms/attendee-profile-card/attendee-profile-card";
import { MyDreamsAndGives } from "@/components/organisms/my-dreams-gives/my-dreams-gives";
import { fill } from "@/lib/copy/account";
import { home } from "@/lib/copy/home";
import { createClient } from "@/lib/supabase/client";

interface DreamOrGive {
  id: string;
  description: string;
  category: string | null;
  tags: string[] | null;
}

interface PresencePerson {
  name: string;
  photoUrl: string | null;
}

interface AttendeeDashboardTabsProps {
  eventId: string;
  token: string;
  eventName: string;
  eventCategory: string | null;
  eventDescription: string | null;
  /** When the event was created: the only date it shows (FR-EVT-3). */
  eventCreatedAt: string | null;
  eventLocation: string | null;
  eventHostName: string | null;
  eventAttendeeCap: number | null;
  displayName: string;
  attendeeEmail: string;
  occupation: string | null;
  personalLink: string | null;
  photoUrl: string | null;
  oneLiner: string | null;
  phone: string | null;
  accentColor: string;
  dreams: DreamOrGive[];
  gives: DreamOrGive[];
  matches: AttendeeMatchView[];
  presenceList: PresencePerson[];
  totalPeerCount: number;
  attendeeId: string;
}

type TabKey = "matches" | "messages";
interface NewMessageWakeupEvent {
  matchId: string;
  messageId?: string;
  createdAt?: string;
  body?: string;
  senderAttendeeId?: string;
}

function groupedMatches(matches: AttendeeMatchView[]) {
  const groups = new Map<string, AttendeeMatchView>();
  for (const match of matches) {
    if (!groups.has(match.otherAttendeeId)) {
      groups.set(match.otherAttendeeId, match);
    }
  }
  return Array.from(groups.values());
}

export function AttendeeDashboardTabs({
  eventId,
  token,
  eventName,
  eventCategory,
  eventDescription,
  eventCreatedAt,
  eventLocation,
  eventHostName,
  eventAttendeeCap,
  displayName,
  attendeeEmail,
  occupation,
  personalLink,
  photoUrl,
  oneLiner,
  phone,
  accentColor,
  dreams,
  gives,
  matches,
  presenceList,
  totalPeerCount,
  attendeeId,
}: AttendeeDashboardTabsProps): React.ReactElement {
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<TabKey>(
    searchParams.get("tab") === "messages" ? "messages" : "matches",
  );
  const initialMessageMatchId = searchParams.get("match");
  const allMatchGroups = useMemo(() => groupedMatches(matches), [matches]);
  const matchCount = allMatchGroups.length;
  const initialMessageUnreadCount = useMemo(
    () =>
      matches
        .filter((match) => match.status === "unlocked")
        .reduce((sum, match) => sum + (match.unreadCount ?? 0), 0),
    [matches],
  );
  const [messageCount, setMessageCount] = useState(initialMessageUnreadCount);
  const [pendingMessages, setPendingMessages] = useState<
    NewMessageWakeupEvent[]
  >([]);
  const messageListenerRef = useRef<
    ((data: NewMessageWakeupEvent) => void) | null
  >(null);

  // Subscribe to personal notification channel for tab badge + message panel updates
  // This runs even when the Matches tab is active
  useEffect(() => {
    if (!attendeeId) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`attendee-notifications:${attendeeId}`)
      .on("broadcast", { event: "new_message" }, (payload) => {
        const data = payload.payload as NewMessageWakeupEvent;
        if (!data.matchId) return;
        if (messageListenerRef.current) {
          // Messages panel is mounted, it will report accurate count via onUnreadCountChange
          messageListenerRef.current(data);
        } else {
          // Messages panel not mounted, increment badge and queue
          setMessageCount((prev) => prev + 1);
          setPendingMessages((prev) => [...prev, data]);
        }
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [attendeeId]);

  const handleUnreadCountChange = useCallback((count: number) => {
    setMessageCount(count);
  }, []);

  const clearPendingMessages = useCallback(() => {
    setPendingMessages([]);
  }, []);

  useEffect(() => {
    if (searchParams.get("tab") === "messages") {
      setActiveTab("messages");
    }
  }, [searchParams]);

  const eventMeta = [
    eventCreatedAt
      ? {
          icon: <Calendar size={13} />,
          label: fill(home.events.created, {
            date: formatCreatedDate(eventCreatedAt) ?? "",
          }),
        }
      : null,
    eventLocation ? { icon: <MapPin size={13} />, label: eventLocation } : null,
    eventAttendeeCap
      ? {
          icon: <Users size={13} />,
          label: `${eventAttendeeCap.toLocaleString()} attendees`,
        }
      : null,
  ].filter(Boolean) as { icon: React.ReactNode; label: string }[];

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background">
      <nav className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-[1300px] items-center gap-8 px-5 sm:px-8">
          <TabButton
            active={activeTab === "matches"}
            count={matchCount}
            label="Matches"
            onClick={() => setActiveTab("matches")}
          />
          <TabButton
            active={activeTab === "messages"}
            count={messageCount}
            label="Messages"
            onClick={() => setActiveTab("messages")}
          />
        </div>
      </nav>

      {activeTab === "matches" && (
        <section className="shrink-0 border-b border-border bg-surface">
          <div className="mx-auto flex max-w-[1300px] flex-col gap-4 px-5 py-5 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              <Avatar
                photoUrl={photoUrl}
                name={displayName}
                email={attendeeEmail}
                size="xl"
                className="border border-border"
              />
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold text-foreground">
                  {displayName}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {occupation ? occupation.replace(/_/g, " ") : eventName}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              {eventCategory && (
                <Badge variant="primary">{eventCategory}</Badge>
              )}
              {eventMeta.map((item) => (
                <span
                  key={item.label}
                  className="inline-flex items-center gap-1.5"
                >
                  {item.icon}
                  {item.label}
                </span>
              ))}
              <span className="ml-auto text-2xl font-bold text-foreground lg:ml-8 font-heading">
                {matchCount}
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  {matchCount === 1 ? "match" : "matches"}
                </span>
              </span>
            </div>
          </div>
        </section>
      )}

      {activeTab === "matches" ? (
        <main className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-8">
          <div className="mx-auto mb-6 max-w-[1040px] space-y-4">
            <details className="group rounded-lg border border-border bg-surface shadow-sm">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4">
                <div>
                  <p className="text-sm font-bold text-foreground font-heading">
                    Profile, Dreams & Gives
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Your event context and saved attendee details are still
                    here.
                  </p>
                </div>
                <ChevronDown
                  size={18}
                  className="shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                />
              </summary>
              <div className="space-y-4 border-t border-border bg-surface-2 p-4">
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(360px,420px)]">
                  <div className="space-y-4">
                    <AttendeePresenceRow
                      attendees={presenceList}
                      totalCount={totalPeerCount}
                    />
                    {eventDescription && (
                      <div className="rounded-md border border-border/60 bg-surface-2 px-5 py-4">
                        <p className="text-sm leading-relaxed text-muted-foreground">
                          {eventDescription}
                        </p>
                        {eventHostName && (
                          <p className="mt-2 text-xs text-muted-foreground/70">
                            Hosted by{" "}
                            <span className="font-medium text-foreground">
                              {eventHostName}
                            </span>
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                  <AttendeeProfileCard
                    eventId={eventId}
                    token={token}
                    fullName={displayName}
                    email={attendeeEmail}
                    occupation={occupation}
                    personalLink={personalLink}
                    photoUrl={photoUrl}
                    oneLiner={oneLiner}
                    phone={phone}
                    accentColor={accentColor}
                  />
                </div>
                <MyDreamsAndGives
                  dreams={dreams}
                  gives={gives}
                  eventId={eventId}
                  token={token}
                />
              </div>
            </details>
          </div>

          <AttendeeMatchesList
            matches={matches}
            eventId={eventId}
            eventName={eventName}
            token={token}
            variant="clientGrid"
            currentName={displayName}
          />
        </main>
      ) : (
        <AttendeeMessagesPanel
          eventId={eventId}
          token={token}
          currentName={displayName}
          currentEmail={attendeeEmail}
          currentPhotoUrl={photoUrl}
          matches={matches}
          initialMatchId={initialMessageMatchId}
          onUnreadCountChange={handleUnreadCountChange}
          messageListenerRef={messageListenerRef}
          pendingMessages={pendingMessages}
          onPendingMessagesProcessed={clearPendingMessages}
        />
      )}
    </div>
  );
}

function TabButton({
  active,
  count,
  label,
  onClick,
}: {
  active: boolean;
  count: number;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "relative flex h-14 items-center gap-2 text-base font-bold transition-colors",
        active
          ? "text-foreground"
          : "text-muted-foreground hover:text-foreground",
      ].join(" ")}
    >
      {label}
      {count > 0 && (
        <span
          className={[
            "flex h-6 min-w-6 items-center justify-center rounded-full px-2 text-xs font-bold",
            active ? "bg-primary text-primary-foreground" : "bg-surface-3",
          ].join(" ")}
        >
          {count}
        </span>
      )}
      {active && (
        <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />
      )}
    </button>
  );
}

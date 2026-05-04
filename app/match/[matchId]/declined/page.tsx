import { cookies } from "next/headers";
import Link from "next/link";

import { WhitelabelHeader } from "@/components/atoms/whitelabel-header/whitelabel-header";
import { WhitelabelScope } from "@/components/atoms/whitelabel-scope/whitelabel-scope";
import { matchesService } from "@/lib/services";
import { createClient } from "@/lib/supabase/server";
import type { DbAttendee } from "@/types/database";
import { DeclineTrigger } from "./decline-trigger";

interface PageProps {
  params: Promise<{ matchId: string }>;
  searchParams: Promise<{ token?: string }>;
}

export default async function MatchDeclinedPage({
  params,
  searchParams,
}: PageProps): Promise<React.ReactElement> {
  const { matchId } = await params;
  const { token } = await searchParams;

  const supabase = createClient(cookies());
  const { data: match } = matchId
    ? await matchesService.getMatch(supabase, matchId)
    : { data: null };

  const eventId: string | null = match?.eventId ?? null;
  let eventName = "";
  let logoUrl: string | null = null;
  let accentColor: string | null = null;

  if (match) {
    const { data: event } = await supabase
      .from("events")
      .select("name, logo_url, accent_color")
      .eq("id", match.eventId)
      .single<{
        name: string;
        logo_url: string | null;
        accent_color: string | null;
      }>();
    eventName = event?.name ?? "";
    logoUrl = event?.logo_url ?? null;
    accentColor = event?.accent_color ?? null;
  }

  // Validate token belongs to a participant — needed for the dashboard back-link
  let dashboardToken: string | null = null;
  if (match && token) {
    const { data: attendee } = await supabase
      .from("event_attendees")
      .select("id")
      .eq("event_id", match.eventId)
      .eq("token", token)
      .single<DbAttendee>();
    if (
      attendee &&
      (attendee.id === match.attendeeAId || attendee.id === match.attendeeBId)
    ) {
      dashboardToken = token;
    }
  }

  return (
    <WhitelabelScope
      accentColor={accentColor}
      className="min-h-screen bg-background"
    >
      <WhitelabelHeader logoUrl={logoUrl} eventName={eventName} />
      {match && token && (
        <DeclineTrigger matchId={matchId} token={token} />
      )}
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-border rounded-2xl p-6 sm:p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center mx-auto">
            <span className="text-muted-foreground text-2xl">·</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            That&apos;s okay — we&apos;ll keep looking.
          </h1>
          <p className="text-sm text-muted-foreground">
            Not every match is the right one. We&apos;ll watch for someone
            better suited as the room fills up.
          </p>
          {dashboardToken && eventId && (
            <Link
              href={`/event/${eventId}/dashboard?token=${dashboardToken}`}
              className="inline-block pt-2 text-sm font-medium text-primary hover:underline"
            >
              Back to my dashboard →
            </Link>
          )}
        </div>
      </div>
    </WhitelabelScope>
  );
}

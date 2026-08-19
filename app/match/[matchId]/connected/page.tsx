import { cookies } from "next/headers";

import { WhitelabelHeader } from "@/components/atoms/whitelabel-header/whitelabel-header";
import { WhitelabelScope } from "@/components/atoms/whitelabel-scope/whitelabel-scope";
import { matchesService } from "@/lib/services";
import { createClient } from "@/lib/supabase/server";
import type { DbAttendee } from "@/types/database";
import { ConnectedForm } from "./connected-form";

interface PageProps {
  params: Promise<{ matchId: string }>;
  searchParams: Promise<{ token?: string }>;
}

export default async function MatchConnectedPage({
  params,
  searchParams,
}: PageProps): Promise<React.ReactElement> {
  const { matchId } = await params;
  const { token } = await searchParams;

  if (!token) {
    return <ErrorScreen message="This link is invalid." />;
  }

  const supabase = createClient(cookies());
  const { data: match } = await matchesService.getMatch(supabase, matchId);
  if (!match) {
    return <ErrorScreen message="This match could not be found." />;
  }

  const { data: attendee } = await supabase
    .from("event_attendees")
    .select("id")
    .eq("event_id", match.eventId)
    .eq("token", token)
    .single<DbAttendee>();

  if (
    !attendee ||
    (attendee.id !== match.attendeeAId && attendee.id !== match.attendeeBId)
  ) {
    return <ErrorScreen message="This link is no longer valid." />;
  }

  const { data: event } = await supabase
    .from("events")
    .select("name, logo_url, accent_color")
    .eq("id", match.eventId)
    .single<{
      name: string;
      logo_url: string | null;
      accent_color: string | null;
    }>();

  return (
    <WhitelabelScope
      accentColor={event?.accent_color ?? null}
      className="min-h-screen bg-background"
    >
      <WhitelabelHeader
        logoUrl={event?.logo_url ?? null}
        eventName={event?.name ?? ""}
      />
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-surface border border-border rounded-xl p-6 sm:p-8 space-y-5">
          <div className="text-center">
            <div className="w-14 h-14 rounded-md bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <span className="text-primary text-2xl">✓</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-primary to-foreground bg-clip-text text-transparent mb-2">
              You connected!
            </h1>
            <p className="text-sm text-muted-foreground">
              Glad to hear it. Want to share a quick note about how it went?
            </p>
          </div>
          <ConnectedForm matchId={matchId} token={token} />
        </div>
      </div>
    </WhitelabelScope>
  );
}

function ErrorScreen({ message }: { message: string }): React.ReactElement {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-surface border border-border rounded-xl p-8 text-center">
        <div className="w-12 h-12 rounded-xl bg-warning-bg flex items-center justify-center mx-auto mb-6">
          <span className="text-warning-fg text-xl">⊘</span>
        </div>
        <h1 className="text-xl font-bold text-foreground mb-3">
          Link Unavailable
        </h1>
        <p className="text-muted-foreground text-sm leading-relaxed">
          {message}
        </p>
      </div>
    </div>
  );
}

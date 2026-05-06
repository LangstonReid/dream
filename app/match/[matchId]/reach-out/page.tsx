import { cookies } from "next/headers";
import Link from "next/link";

import { WhitelabelHeader } from "@/components/atoms/whitelabel-header/whitelabel-header";
import { WhitelabelScope } from "@/components/atoms/whitelabel-scope/whitelabel-scope";
import { activityLogService, matchesService } from "@/lib/services";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { DbAttendee } from "@/types/database";
import { ACTIVITY_ACTIONS } from "@/types/entities";
import { ExpiredLinkRecovery } from "./expired-link-recovery";

interface PageProps {
  params: Promise<{ matchId: string }>;
  searchParams: Promise<{ token?: string }>;
}

export default async function MatchReachOutPage({
  params,
  searchParams,
}: PageProps): Promise<React.ReactElement> {
  const { matchId } = await params;
  const { token } = await searchParams;

  const supabase = createClient(cookies());
  const { data: match } = await matchesService.getMatch(supabase, matchId);

  if (!match) {
    return <ErrorScreen message="This match could not be found." />;
  }

  // Look up attendee by token regardless of expiry so we can offer recovery
  const { data: attendee } = token
    ? await supabase
        .from("event_attendees")
        .select("*")
        .eq("event_id", match.eventId)
        .eq("token", token)
        .single<DbAttendee>()
    : { data: null };

  const isParticipant =
    attendee &&
    (attendee.id === match.attendeeAId || attendee.id === match.attendeeBId);

  const isExpired =
    attendee?.token_expires_at &&
    new Date(attendee.token_expires_at) < new Date();

  const { data: event } = await supabase
    .from("events")
    .select("name, logo_url, accent_color")
    .eq("id", match.eventId)
    .single<{
      name: string;
      logo_url: string | null;
      accent_color: string | null;
    }>();

  // Invalid/missing token → recovery flow with magic link by email if known
  if (!token || !isParticipant || isExpired) {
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
          <div className="w-full max-w-md bg-white border border-border rounded-2xl p-6 sm:p-8 space-y-4 text-center">
            <h1 className="text-xl font-bold text-foreground">
              This link has expired
            </h1>
            <p className="text-sm text-muted-foreground">
              For your security, sign-in links are time-limited. We&apos;ll send
              you a fresh one.
            </p>
            {attendee?.email ? (
              <ExpiredLinkRecovery
                eventId={match.eventId}
                email={attendee.email}
              />
            ) : (
              <Link
                href={`/event/${match.eventId}/login`}
                className="inline-block text-sm font-medium text-primary hover:underline"
              >
                Go to sign in →
              </Link>
            )}
          </div>
        </div>
      </WhitelabelScope>
    );
  }

  // Identify the "other" attendee
  const otherAttendeeId =
    attendee.id === match.attendeeAId ? match.attendeeBId : match.attendeeAId;

  if (!otherAttendeeId) {
    return <ErrorScreen message="This match is not yet ready." />;
  }

  // Stamp the reach-out click once per (matchId, attendeeId) so the 72h
  // reminder cron has a baseline timestamp. Best-effort, non-blocking.
  const admin = createAdminClient();
  const { data: priorClick } = await admin
    .from("activity_log")
    .select("id")
    .eq("event_id", match.eventId)
    .eq("attendee_id", attendee.id)
    .eq("action", ACTIVITY_ACTIONS.ATTENDEE_REACH_OUT_CLICKED)
    .contains("metadata", { matchId })
    .limit(1);
  if (!priorClick || priorClick.length === 0) {
    void activityLogService.logActivity(admin, {
      eventId: match.eventId,
      attendeeId: attendee.id,
      action: ACTIVITY_ACTIONS.ATTENDEE_REACH_OUT_CLICKED,
      metadata: { matchId },
    });
  }

  const { data: other } = await supabase
    .from("event_attendees")
    .select("name, email")
    .eq("id", otherAttendeeId)
    .single<{ name: string; email: string }>();

  const { data: otherProfile } = await supabase
    .from("attendee_profiles")
    .select("full_name, occupation, phone")
    .eq("attendee_id", otherAttendeeId)
    .single<{
      full_name: string | null;
      occupation: string | null;
      phone: string | null;
    }>();

  const displayName = otherProfile?.full_name ?? other?.name ?? "your match";
  const occupation = otherProfile?.occupation ?? null;
  const email = other?.email ?? null;
  const phone = otherProfile?.phone ?? null;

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
        <div className="w-full max-w-md bg-white border border-border rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="text-center">
            <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-primary to-foreground bg-clip-text text-transparent mb-2">
              Reach out to {displayName.split(" ")[0]}
            </h1>
            <p className="text-sm text-muted-foreground">
              Here&apos;s what you need to drop them a note.
            </p>
          </div>

          <div className="border border-border rounded-xl p-4 space-y-3 bg-black/[0.02]">
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">
                Name
              </p>
              <p className="text-sm font-medium text-foreground">
                {displayName}
              </p>
              {occupation && (
                <p className="text-xs text-muted-foreground">{occupation}</p>
              )}
            </div>
            {email && (
              <div>
                <p className="text-xs uppercase tracking-wider text-muted-foreground">
                  Email
                </p>
                <a
                  href={`mailto:${email}`}
                  className="text-sm font-medium text-primary hover:underline break-all"
                >
                  {email}
                </a>
              </div>
            )}
            {phone && (
              <div>
                <p className="text-xs uppercase tracking-wider text-muted-foreground">
                  Phone
                </p>
                <a
                  href={`tel:${phone}`}
                  className="text-sm font-medium text-primary hover:underline"
                >
                  {phone}
                </a>
              </div>
            )}
          </div>

          <Link
            href={`/event/${match.eventId}/dashboard?token=${token}`}
            className="block text-center text-sm font-medium text-primary hover:underline"
          >
            Open my dashboard →
          </Link>
        </div>
      </div>
    </WhitelabelScope>
  );
}

function ErrorScreen({ message }: { message: string }): React.ReactElement {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-border rounded-2xl p-8 text-center">
        <div className="w-12 h-12 rounded-xl bg-amber-500/20 flex items-center justify-center mx-auto mb-6">
          <span className="text-amber-500 text-xl">⊘</span>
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

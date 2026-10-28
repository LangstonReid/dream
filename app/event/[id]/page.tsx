import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AttendeeActivityTracker } from "@/components/atoms/attendee-activity-tracker/attendee-activity-tracker";
import { WhitelabelScope } from "@/components/atoms/whitelabel-scope/whitelabel-scope";
import { OnboardingFlow } from "@/components/organisms/onboarding-flow";
import {
  attendeeCookieName,
  findAttendeeRow,
  resolvePageToken,
} from "@/lib/auth/attendee";
import { getAttendeeWords } from "@/lib/services/event-customization.service";
import { createAdminClient } from "@/lib/supabase/admin";
import type { DbAttendee } from "@/types/database";
import { ACTIVITY_ACTIONS } from "@/types/entities";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string; link?: string }>;
}

export default async function EventJoinPage({
  params,
  searchParams,
}: PageProps): Promise<React.ReactElement> {
  const { id: eventId } = await params;
  const query = await searchParams;
  const cookieStore = await cookies();
  const resolved = resolvePageToken(
    eventId,
    query.token,
    cookieStore.get(attendeeCookieName(eventId))?.value,
    `/event/${eventId}`,
  );
  if (resolved.redirectTo) redirect(resolved.redirectTo);
  const token = resolved.token;

  if (!token) {
    return (
      <ErrorState
        message={
          query.link === "expired"
            ? "This invitation link has expired. Please contact your event organizer to request a new one."
            : "This invitation link is invalid. Please contact your event organizer."
        }
      />
    );
  }

  // Look up attendee by event + token through the service-role client; expiry enforced.
  const { data: attendee, expired } = await findAttendeeRow(eventId, token);

  if (!attendee) {
    return (
      <ErrorState
        message={
          expired
            ? "This invitation link has expired. Please contact your event organizer to request a new one."
            : "This invitation link is invalid. Please contact your event organizer."
        }
      />
    );
  }

  // Already completed onboarding
  if (attendee.onboarding_completed) {
    return (
      <InfoState
        title="Already Joined"
        message="You have already joined this event. Please check your email for your dashboard link."
      />
    );
  }

  // Token expired
  if (
    attendee.token_expires_at &&
    new Date(attendee.token_expires_at) < new Date()
  ) {
    return (
      <ErrorState message="This invitation link has expired. Please contact your event organizer to request a new one." />
    );
  }

  // Fetch event name + status (+ branding bits)
  // Use admin client since the attendee token was already validated above
  // and the events table RLS only allows organizer reads.
  const admin = createAdminClient();
  const { data: event } = await admin
    .from("events")
    .select(
      "name, status, logo_url, accent_color, quality_calibration, onboarding_headline",
    )
    .eq("id", eventId)
    .single<{
      name: string;
      status: string;
      logo_url: string | null;
      accent_color: string | null;
      quality_calibration:
        | import("@/types/database").DbQualityCalibration
        | null;
      onboarding_headline: string | null;
    }>();

  if (event?.status !== "active") {
    return (
      <BlockedState message="This event is not currently accepting registrations. Please contact your event organizer." />
    );
  }

  const { words, tokens, minutes } = await getAttendeeWords(
    eventId,
    event.name,
  );

  return (
    <WhitelabelScope accentColor={event.accent_color}>
      <AttendeeActivityTracker
        eventId={eventId}
        token={token}
        action={ACTIVITY_ACTIONS.ATTENDEE_INVITE_CLICKED}
      />
      <OnboardingFlow
        pathType="invited"
        attendeeId={attendee.id}
        token={token}
        eventId={eventId}
        attendeeName={attendee.name}
        attendeeEmail={attendee.email}
        eventName={event?.name ?? "this event"}
        logoUrl={event.logo_url}
        qualityCalibration={event.quality_calibration}
        onboardingHeadline={event.onboarding_headline}
        words={words}
        tokens={tokens}
        minutes={minutes}
      />
    </WhitelabelScope>
  );
}

function BlockedState({ message }: { message: string }): React.ReactElement {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-surface border border-border rounded-xl p-8 text-center">
        <div className="w-12 h-12 rounded-xl bg-warning-bg flex items-center justify-center mx-auto mb-6">
          <span className="text-warning-fg text-xl">⊘</span>
        </div>
        <h1 className="text-xl font-bold text-foreground mb-3">
          Event Not Available
        </h1>
        <p className="text-muted-foreground text-sm leading-relaxed">
          {message}
        </p>
      </div>
    </div>
  );
}

function ErrorState({ message }: { message: string }): React.ReactElement {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-surface border border-border rounded-xl p-8 text-center">
        <div className="w-12 h-12 rounded-xl bg-danger-bg flex items-center justify-center mx-auto mb-6">
          <span className="text-danger-fg text-xl">✕</span>
        </div>
        <h1 className="text-xl font-bold text-foreground mb-3">
          Link Unavailable
        </h1>
        <p className="text-muted-foreground text-sm leading-relaxed">
          {message}
        </p>
        <Link
          href="/"
          className="inline-block mt-6 text-sm text-primary hover:underline"
        >
          Return to home
        </Link>
      </div>
    </div>
  );
}

function InfoState({
  title,
  message,
}: {
  title: string;
  message: string;
}): React.ReactElement {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-surface border border-border rounded-xl p-8 text-center">
        <div className="w-12 h-12 rounded-xl bg-success-bg flex items-center justify-center mx-auto mb-6">
          <span className="text-success-fg text-xl">✓</span>
        </div>
        <h1 className="text-xl font-bold bg-gradient-to-r from-primary to-foreground bg-clip-text text-transparent mb-3">
          {title}
        </h1>
        <p className="text-muted-foreground text-sm leading-relaxed">
          {message}
        </p>
      </div>
    </div>
  );
}

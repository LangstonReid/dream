import Link from "next/link";

import { WhitelabelScope } from "@/components/atoms/whitelabel-scope/whitelabel-scope";
import { ClosedEventScreen } from "@/components/organisms/closed-event-screen/closed-event-screen";
import { Onboarding } from "@/components/organisms/onboarding";
import { typefaceFor } from "@/lib/organizer/setup-defaults";
import { getAttendeeSetup } from "@/lib/services/event-customization.service";
import { createAdminClient } from "@/lib/supabase/admin";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ google?: string }>;
}

export default async function PublicJoinPage({
  params,
  searchParams,
}: PageProps): Promise<React.ReactElement> {
  const { id: eventId } = await params;
  const { google } = await searchParams;

  const supabase = createAdminClient();
  const { data: event } = await supabase
    .from("events")
    .select("name, status, logo_url, accent_color")
    .eq("id", eventId)
    .single<{
      name: string;
      status: string;
      logo_url: string | null;
      accent_color: string | null;
    }>();

  if (!event) {
    return (
      <ErrorScreen message="This event link is invalid or no longer available." />
    );
  }

  if (event.status === "archived") {
    return <ClosedEventScreen eventName={event.name} />;
  }

  if (event.status !== "active") {
    return (
      <ErrorScreen message="This event is not currently accepting registrations. Please contact the organizer." />
    );
  }

  const setup = await getAttendeeSetup(eventId, event);

  return (
    <WhitelabelScope
      accentColor={event.accent_color}
      secondaryColor={setup.look.secondary}
      typeface={typefaceFor(setup.look.typefacePair)}
      theme={setup.look.theme}
      className="min-h-screen bg-background"
    >
      <Onboarding
        eventId={eventId}
        eventName={event.name}
        logoUrl={event.logo_url}
        replyLink={setup.details.replyLink}
        setup={setup}
        googleReturn={google === "1"}
      />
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

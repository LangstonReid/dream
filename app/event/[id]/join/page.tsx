import Link from "next/link";

import { WhitelabelScope } from "@/components/atoms/whitelabel-scope/whitelabel-scope";
import { OnboardingFlow } from "@/components/organisms/onboarding-flow";
import { getAttendeeWords } from "@/lib/services/event-customization.service";
import { createAdminClient } from "@/lib/supabase/admin";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function PublicJoinPage({
  params,
}: PageProps): Promise<React.ReactElement> {
  const { id: eventId } = await params;

  const supabase = createAdminClient();
  const { data: event } = await supabase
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

  if (!event) {
    return (
      <ErrorScreen message="This event link is invalid or no longer available." />
    );
  }

  if (event.status !== "active") {
    return (
      <ErrorScreen message="This event is not currently accepting registrations. Please contact the organizer." />
    );
  }

  const { words, tokens, minutes } = await getAttendeeWords(
    eventId,
    event.name,
  );

  return (
    <WhitelabelScope
      accentColor={event.accent_color}
      className="min-h-screen bg-background"
    >
      <OnboardingFlow
        pathType="public"
        eventId={eventId}
        eventName={event.name}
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

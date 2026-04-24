import { cookies } from "next/headers";
import Link from "next/link";

import { WhitelabelHeader } from "@/components/atoms/whitelabel-header/whitelabel-header";
import { WhitelabelScope } from "@/components/atoms/whitelabel-scope/whitelabel-scope";
import { createClient } from "@/lib/supabase/server";
import { PublicJoinForm } from "./public-join-form";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function PublicJoinPage({
  params,
}: PageProps): Promise<React.ReactElement> {
  const { id: eventId } = await params;

  const supabase = createClient(cookies());
  const { data: event } = await supabase
    .from("events")
    .select(
      "name, host_name, status, cover_image_url, logo_url, accent_color, category",
    )
    .eq("id", eventId)
    .single<{
      name: string;
      host_name: string | null;
      status: string;
      cover_image_url: string | null;
      logo_url: string | null;
      accent_color: string | null;
      category: string | null;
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

  const accent = event.accent_color ?? "#ed295d";

  return (
    <WhitelabelScope
      accentColor={event.accent_color}
      className="min-h-screen bg-background"
    >
      <WhitelabelHeader logoUrl={event.logo_url} eventName={event.name} />
      <div className="flex items-center justify-center p-6 pt-2">
        <div className="w-full max-w-md bg-white border border-border rounded-2xl overflow-hidden shadow-sm">
          {event.cover_image_url ? (
            <img
              src={event.cover_image_url}
              alt={event.name}
              className="w-full h-36 object-cover"
            />
          ) : (
            <div
              className="h-20"
              style={{
                background: `linear-gradient(135deg, ${accent}33 0%, ${accent}66 100%)`,
              }}
            />
          )}

          <div className="p-6 sm:p-8 space-y-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground/70 mb-1">
                You&apos;re invited
              </p>
              <h1 className="text-2xl font-bold tracking-tight text-foreground leading-tight">
                {event.name}
              </h1>
              {event.host_name && (
                <p className="text-sm text-muted-foreground mt-1">
                  Hosted by{" "}
                  <span className="font-medium text-foreground">
                    {event.host_name}
                  </span>
                </p>
              )}
            </div>

            <p className="text-sm text-muted-foreground leading-relaxed">
              Enter your name and email below to join the event. You&apos;ll
              then share one thing you&apos;re looking for (a Dream) and one
              thing you can offer (a Give) — and we&apos;ll help you find the
              right person in the room.
            </p>

            <PublicJoinForm eventId={eventId} />

            <p className="text-[11px] text-muted-foreground/60 text-center leading-relaxed">
              By joining, you agree the organizer can match you with other
              attendees based on what you share.
            </p>
          </div>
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

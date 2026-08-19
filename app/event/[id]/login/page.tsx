import { cookies } from "next/headers";
import Link from "next/link";

import { WhitelabelHeader } from "@/components/atoms/whitelabel-header/whitelabel-header";
import { WhitelabelScope } from "@/components/atoms/whitelabel-scope/whitelabel-scope";
import { createClient } from "@/lib/supabase/server";
import { MagicLinkForm } from "./magic-link-form";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ expired?: string }>;
}

export default async function AttendeeLoginPage({
  params,
  searchParams,
}: PageProps): Promise<React.ReactElement> {
  const { id: eventId } = await params;
  const { expired } = await searchParams;

  const supabase = createClient(cookies());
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

  return (
    <WhitelabelScope
      accentColor={event.accent_color}
      className="min-h-screen bg-background"
    >
      <WhitelabelHeader logoUrl={event.logo_url} eventName={event.name} />
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-surface border border-border rounded-xl p-6 sm:p-8 space-y-5">
          <div className="text-center">
            <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-primary to-foreground bg-clip-text text-transparent mb-2">
              Sign in to {event.name}
            </h1>
            <p className="text-sm text-muted-foreground">
              {expired
                ? "That link expired. Enter your email and we'll send you a new one."
                : "Enter your email and we'll send you a link."}
            </p>
          </div>
          <MagicLinkForm eventId={eventId} eventName={event.name} />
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

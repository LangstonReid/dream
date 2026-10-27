import { format } from "date-fns";
import { ChevronLeft, Users } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Avatar } from "@/components/atoms/avatar";
import { Badge } from "@/components/atoms/badge";
import { WhitelabelHeader } from "@/components/atoms/whitelabel-header/whitelabel-header";
import { WhitelabelScope } from "@/components/atoms/whitelabel-scope/whitelabel-scope";
import { AttendeeMatchDetailActions } from "@/components/organisms/attendee-match-detail/actions";
import {
  attendeeCookieName,
  findAttendeeRow,
  resolvePageToken,
} from "@/lib/auth/attendee";
import { DEFAULT_EVENT_ACCENT_COLOR } from "@/lib/constants";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  DbAttendee,
  DbAttendeeProfile,
  DbDream,
  DbEvent,
  DbGive,
  DbMatch,
} from "@/types/database";

interface PageProps {
  params: Promise<{ id: string; matchId: string }>;
  searchParams: Promise<{ token?: string }>;
}

interface AttendeeLite {
  id: string;
  name: string;
  email: string;
}

type PromptItem = Pick<DbDream | DbGive, "id" | "description" | "category">;

export default async function AttendeeMatchDetailPage({
  params,
  searchParams,
}: PageProps): Promise<React.ReactElement> {
  const { id: eventId, matchId } = await params;
  const query = await searchParams;
  const cookieStore = await cookies();
  const resolved = resolvePageToken(
    eventId,
    query.token,
    cookieStore.get(attendeeCookieName(eventId))?.value,
    `/event/${eventId}/dashboard/matches/${matchId}`,
  );
  if (resolved.redirectTo) redirect(resolved.redirectTo);
  const token = resolved.token;

  // No token means the Dream session (if any) identifies the attendee.

  const admin = createAdminClient();

  const [{ data: attendee }, { data: match }, { data: event }] =
    await Promise.all([
      findAttendeeRow(eventId, token),
      admin
        .from("matches")
        .select("*")
        .eq("id", matchId)
        .eq("event_id", eventId)
        .single<DbMatch>(),
      admin.from("events").select("*").eq("id", eventId).single<DbEvent>(),
    ]);

  if (!attendee || !attendee.onboarding_completed) {
    redirect(`/event/${eventId}`);
  }

  if (
    !match ||
    match.status === "deleted" ||
    match.status === "declined" ||
    (match.attendee_a_id !== attendee.id && match.attendee_b_id !== attendee.id)
  ) {
    redirect(`/event/${eventId}/dashboard`);
  }

  const otherAttendeeId =
    match.attendee_a_id === attendee.id
      ? match.attendee_b_id
      : match.attendee_a_id;

  if (!otherAttendeeId) {
    redirect(`/event/${eventId}/dashboard`);
  }

  const [
    viewerProfileRes,
    otherAttendeeRes,
    otherProfileRes,
    matchedDreamRes,
    matchedGiveRes,
    otherDreamsRes,
    otherGivesRes,
  ] = await Promise.all([
    admin
      .from("attendee_profiles")
      .select("*")
      .eq("attendee_id", attendee.id)
      .maybeSingle<DbAttendeeProfile>(),
    admin
      .from("event_attendees")
      .select("id, name, email")
      .eq("id", otherAttendeeId)
      .single<AttendeeLite>(),
    admin
      .from("attendee_profiles")
      .select("*")
      .eq("attendee_id", otherAttendeeId)
      .maybeSingle<DbAttendeeProfile>(),
    match.dream_id
      ? admin
          .from("dreams")
          .select("id, description, category")
          .eq("id", match.dream_id)
          .maybeSingle<PromptItem>()
      : Promise.resolve({ data: null as PromptItem | null }),
    match.give_id
      ? admin
          .from("gives")
          .select("id, description, category")
          .eq("id", match.give_id)
          .maybeSingle<PromptItem>()
      : Promise.resolve({ data: null as PromptItem | null }),
    admin
      .from("dreams")
      .select("id, description, category")
      .eq("attendee_id", otherAttendeeId)
      .eq("event_id", eventId)
      .order("created_at", { ascending: true })
      .limit(3),
    admin
      .from("gives")
      .select("id, description, category")
      .eq("attendee_id", otherAttendeeId)
      .eq("event_id", eventId)
      .order("created_at", { ascending: true })
      .limit(3),
  ]);

  const viewerProfile = viewerProfileRes.data;
  const otherAttendee = otherAttendeeRes.data;
  const otherProfile = otherProfileRes.data;

  if (!otherAttendee) {
    redirect(`/event/${eventId}/dashboard`);
  }

  const viewerName = viewerProfile?.full_name ?? attendee.name;
  const otherName = otherProfile?.full_name ?? otherAttendee.name;
  const otherFirstName = firstName(otherName);
  const viewerIsGiver = isViewerGiver(match, attendee.id);
  const viewerContribution = viewerIsGiver
    ? matchedGiveRes.data?.description
    : matchedDreamRes.data?.description;
  const matchedCategory =
    matchedDreamRes.data?.category ??
    matchedGiveRes.data?.category ??
    event?.category ??
    "Match";
  const otherDreams = (otherDreamsRes.data ?? []) as PromptItem[];
  const otherGives = (otherGivesRes.data ?? []) as PromptItem[];
  const revealed = match.status === "unlocked";
  const canRespond = match.status === "notified" && !viewerIsGiver;
  const dashboardHref = `/event/${eventId}/dashboard`;
  const accentColor = event?.accent_color ?? DEFAULT_EVENT_ACCENT_COLOR;

  return (
    <WhitelabelScope
      accentColor={event?.accent_color}
      className="min-h-screen bg-background"
    >
      <WhitelabelHeader
        logoUrl={event?.logo_url}
        eventName={event?.name}
        className="bg-surface border-b border-border/60"
      />

      <main className="px-5 py-8 sm:px-8">
        <div className="mx-auto max-w-[860px]">
          <Link
            href={dashboardHref}
            className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ChevronLeft size={16} />
            All matches
          </Link>

          <section className="rounded-lg border border-border bg-surface p-6 shadow-sm">
            <div className="flex min-w-0 gap-4">
              <div className="relative flex h-16 w-[5.75rem] shrink-0 items-center">
                <Avatar
                  photoUrl={viewerProfile?.photo_url}
                  name={viewerName}
                  email={attendee.email}
                  size="xl"
                  className="absolute left-0 border-2 border-white"
                />
                <Avatar
                  photoUrl={otherProfile?.photo_url}
                  name={otherName}
                  email={otherAttendee.email}
                  size="xl"
                  className="absolute left-9 border-2 border-white"
                />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl font-bold text-foreground">
                  You <span className="text-muted-foreground">×</span>{" "}
                  {revealed || canRespond ? otherName : "Your match"}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {otherProfile?.occupation
                    ? `${otherProfile.occupation} · `
                    : ""}
                  Matched {format(new Date(match.created_at), "MMMM d, yyyy")}
                </p>
                <Badge variant="primary" className="mt-4">
                  <Users size={12} />
                  {formatCategory(matchedCategory)}
                </Badge>
              </div>
            </div>
          </section>

          <section className="mt-5 rounded-lg border border-border bg-surface p-6 shadow-sm">
            <SectionTitle color={accentColor}>
              Why Dream matched you
            </SectionTitle>
            <p className="mt-5 text-base leading-relaxed text-muted-foreground">
              {/*
                We deliberately skip match.why_sentence here and always use
                buildWhyText. The why_sentence column is cached from whichever
                attendee first triggered the Why API, it carries one role's
                perspective ("You can help them" vs "They can help you").
                Using it directly would show the wrong framing to the other
                attendee. buildWhyText always derives the correct giver/receiver
                sentence from the viewer's role. why_sentence is still used by
                the Why API for client-side card views.
              */}
              {buildWhyText({
                otherFirstName,
                viewerIsGiver,
                dreamText: matchedDreamRes.data?.description ?? null,
                giveText: matchedGiveRes.data?.description ?? null,
              })}
            </p>
          </section>

          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <PromptListCard
              title={`${otherFirstName}'s dreams`}
              color="#4c7ca8"
              items={otherDreams}
              fallback={matchedDreamRes.data}
            />
            <PromptListCard
              title={`What ${otherFirstName} can offer`}
              color="#5d8c68"
              items={otherGives}
              fallback={matchedGiveRes.data}
            />
          </div>

          <section className="mt-5 rounded-lg border border-border bg-surface p-6 shadow-sm">
            <SectionTitle color={accentColor}>
              What you're bringing to this match
            </SectionTitle>
            <p className="mt-5 text-base leading-relaxed text-foreground">
              {viewerContribution || "Your profile details for this match."}
            </p>
          </section>

          <div className="mt-6">
            <AttendeeMatchDetailActions
              eventId={eventId}
              matchId={matchId}
              token={token ?? ""}
              otherFirstName={otherFirstName}
              canRespond={canRespond}
              revealed={revealed}
            />
          </div>
        </div>
      </main>
    </WhitelabelScope>
  );
}

function SectionTitle({
  color,
  children,
}: {
  color: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <h2 className="flex items-center gap-3 text-sm font-bold text-foreground">
      <span
        className="h-5 w-1 rounded-full"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
      {children}
    </h2>
  );
}

function PromptListCard({
  title,
  color,
  items,
  fallback,
}: {
  title: string;
  color: string;
  items: PromptItem[];
  fallback: PromptItem | null;
}): React.ReactElement {
  const prompts = items.length > 0 ? items : fallback ? [fallback] : [];

  return (
    <section className="rounded-lg border border-border bg-surface p-6 shadow-sm">
      <SectionTitle color={color}>{title}</SectionTitle>
      {prompts.length > 0 ? (
        <ul className="mt-5 space-y-4">
          {prompts.map((item) => (
            <li key={item.id} className="flex gap-3 text-base leading-relaxed">
              <span
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: color }}
                aria-hidden="true"
              />
              <span className="text-foreground">{item.description}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-5 text-sm text-muted-foreground">
          Nothing added here yet.
        </p>
      )}
    </section>
  );
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "them";
}

function isViewerGiver(match: DbMatch, attendeeId: string): boolean {
  return (
    (match.attendee_a_id === attendeeId && match.direction === "a_gives_b") ||
    (match.attendee_b_id === attendeeId && match.direction === "b_gives_a")
  );
}

function formatCategory(category: string): string {
  return category.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function buildWhyText({
  otherFirstName,
  viewerIsGiver,
  dreamText,
  giveText,
}: {
  otherFirstName: string;
  viewerIsGiver: boolean;
  dreamText: string | null;
  giveText: string | null;
}): string {
  if (viewerIsGiver && dreamText) {
    return `${otherFirstName}'s dream connects directly to what you offered: ${dreamText}`;
  }
  if (!viewerIsGiver && giveText) {
    return `${otherFirstName} can help with the offer they shared: ${giveText}`;
  }
  return "This match connects one attendee's dream with another attendee's give.";
}

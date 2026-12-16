"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import { fill } from "@/lib/copy/account";
import { home } from "@/lib/copy/home";
import { matchHref } from "@/lib/home-links";
import type { HomeData } from "@/lib/services/home.service";
import { EventStub, NextEventStub } from "./event-stub";
import { Handoff } from "./handoff";
import { useHomeBase } from "./home-base";
import { SectionLabel } from "./primitives";

function greeting(firstName: string): string {
  const h = new Date().getHours();
  const key = h < 12 ? "morning" : h < 18 ? "afternoon" : "evening";
  return fill(home.greeting[key], { first_name: firstName });
}

function relative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.round(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 14) return `${d}d ago`;
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function activityLine(a: HomeData["activity"][number]): string {
  const v = {
    organizer: a.organizerName ?? "Your host",
    event: a.eventName ?? "an event",
    name: a.otherFirstName ?? "someone",
  };
  const key = a.kind as keyof typeof home.log;
  const template = home.log[key];
  return typeof template === "string" ? fill(template, v) : a.kind;
}

export function HomeView({
  data,
  showHandoff,
  fromEvent,
  email,
}: {
  data: HomeData;
  showHandoff: boolean;
  fromEvent: { name: string; organizerName: string } | null;
  email: string;
}): React.ReactElement {
  const router = useRouter();
  const { base, demo } = useHomeBase();
  const [handoff, setHandoff] = useState(showHandoff && !!fromEvent);
  const finishHandoff = useCallback(() => {
    setHandoff(false);
    void fetch("/api/account/intro-seen", { method: "POST" });
    router.replace("/home");
  }, [router]);

  const firstWeek =
    data.firstEvent &&
    Date.now() - new Date(data.person.created_at).getTime() <
      7 * 24 * 3600 * 1000;
  const orientation =
    firstWeek && data.firstEvent
      ? fill(home.orientation.invited, { event: data.firstEvent.name })
      : home.orientation.default;

  return (
    <div className="flex flex-col gap-10">
      {handoff && fromEvent ? (
        <Handoff
          eventName={fromEvent.name}
          organizerName={fromEvent.organizerName}
          email={email}
          onDone={finishHandoff}
        />
      ) : null}

      <section data-tour="home-greeting">
        <h1 className="font-display text-[40px] leading-[1.05] tracking-[-0.01em] text-foreground sm:text-[48px]">
          {greeting(data.firstName)}
        </h1>
        <p className="mt-3 text-[16px] text-text-dim">{orientation}</p>
      </section>

      <section data-tour="home-events">
        <SectionLabel>{home.events.label}</SectionLabel>
        {data.events.length === 0 ? (
          <div className="flex flex-col gap-4 md:flex-row md:items-end">
            <div className="max-w-[420px] border border-border bg-surface p-5">
              <p className="text-[16px] font-semibold text-foreground">
                {home.events.none_title}
              </p>
              <p className="mt-2 text-[14px] leading-[1.6] text-text-dim">
                {home.events.none_body}
              </p>
            </div>
            <NextEventStub />
          </div>
        ) : (
          <div className="-mx-5 flex snap-x gap-4 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:px-8">
            {data.events.map((event, i) => (
              <div key={event.id} className="snap-start">
                <EventStub
                  event={event}
                  latest={i === 0}
                  settle={i === 0 && showHandoff}
                />
              </div>
            ))}
            <div className="snap-start">
              <NextEventStub />
            </div>
          </div>
        )}
      </section>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
        {data.events.length > 0 ? (
          <section data-tour="home-waiting">
            <SectionLabel
              right={
                data.waiting.length > 4 ? (
                  <Link
                    href={`${base}/matches`}
                    className="text-[13px] font-medium text-primary no-underline hover:underline"
                  >
                    {home.waiting.all} →
                  </Link>
                ) : null
              }
            >
              {home.waiting.label}
            </SectionLabel>
            {data.waiting.length === 0 ? (
              <div className="flex items-center gap-4 border border-dashed border-border-strong bg-surface-2 p-5 text-[14px] text-text-dim">
                <HarpGlyph />
                {data.latestEvent
                  ? fill(home.waiting.empty, { event: data.latestEvent.name })
                  : home.waiting.empty_generic}
              </div>
            ) : (
              <ul className="flex flex-col gap-3">
                {data.waiting.slice(0, 4).map((m) => (
                  <li key={m.id}>
                    <Link
                      href={matchHref(base, demo, m)}
                      className="flex items-center gap-4 border border-border bg-surface p-4 no-underline transition-colors hover:bg-hover"
                    >
                      <Avatar name={m.otherName} url={m.otherPhotoUrl} />
                      <div className="min-w-0 flex-1">
                        <p className="dream-label mb-1 truncate">
                          {m.eventName}
                        </p>
                        <p className="truncate text-[16px] font-semibold text-foreground">
                          {m.otherName}
                        </p>
                        <p className="truncate text-[13px] text-text-dim">
                          {m.reason === "reply"
                            ? `${m.unread} new ${m.unread === 1 ? "message" : "messages"}`
                            : m.reason === "accept"
                              ? m.acceptedByThem
                                ? `${m.otherName.split(" ")[0]} accepted. Your turn.`
                                : "A match to accept"
                              : "You're introduced"}
                        </p>
                      </div>
                      <span aria-hidden="true" className="text-text-faint">
                        →
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : (
          <section>
            <SectionLabel
              right={
                <Link
                  href={`${base}/dreams`}
                  className="text-[13px] font-medium text-primary no-underline hover:underline"
                >
                  {home.entries.view_all} →
                </Link>
              }
            >
              {home.entries.label}
            </SectionLabel>
            <EntriesSummary data={data} />
          </section>
        )}

        <section>
          <SectionLabel>{home.log.label}</SectionLabel>
          {data.activity.length === 0 ? (
            <p className="text-[14px] text-text-dim">{home.entries.none}</p>
          ) : (
            <ol className="relative flex flex-col gap-3 border-l border-dotted border-border-strong pl-5">
              {data.activity.slice(0, 8).map((a, i) => (
                <li
                  key={a.id}
                  className="relative text-[14px] leading-[1.5] text-foreground dream-rise"
                  style={{ animationDelay: `${i * 20}ms` }}
                >
                  <span
                    aria-hidden="true"
                    className="absolute -left-[26px] top-[7px] h-[9px] w-[9px] rounded-full border-2 border-[color:var(--paper)] bg-primary"
                  />
                  {activityLine(a)}
                  <span className="ml-2 text-[12px] text-text-faint">
                    {relative(a.createdAt)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      {data.events.length > 0 ? (
        <section>
          <SectionLabel
            right={
              <Link
                href={`${base}/dreams`}
                className="text-[13px] font-medium text-primary no-underline hover:underline"
              >
                {home.entries.view_all} →
              </Link>
            }
          >
            {home.entries.label}
          </SectionLabel>
          <EntriesSummary data={data} />
        </section>
      ) : null}
    </div>
  );
}

function EntriesSummary({ data }: { data: HomeData }): React.ReactElement {
  return (
    <div className="border border-border bg-surface p-4">
      <p className="text-[14px] text-text-dim">
        {fill(home.entries.summary, {
          d: data.totals.dreams,
          g: data.totals.gives,
          n: data.totals.events,
        })}
      </p>
      {data.entries.length > 0 ? (
        <ul className="mt-3 grid gap-2 sm:grid-cols-3">
          {data.entries.slice(0, 3).map((e) => (
            <li
              key={e.id}
              className="flex gap-2 border border-border bg-surface-2 p-3"
            >
              <span
                aria-hidden="true"
                className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                style={{
                  background:
                    e.kind === "dream"
                      ? "var(--role-catcher)"
                      : "var(--role-maker)",
                }}
              />
              <div className="min-w-0">
                <p className="line-clamp-2 text-[14px] text-foreground">
                  {e.description}
                </p>
                <p className="dream-label mt-1 truncate">
                  {e.eventName ?? "Not tied to an event"}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Link
          href="/join/onboarding"
          className="mt-3 inline-block text-[14px] font-medium text-primary no-underline hover:underline"
        >
          Write your first dream →
        </Link>
      )}
    </div>
  );
}

export function Avatar({
  name,
  url,
}: {
  name: string;
  url: string | null;
}): React.ReactElement {
  if (url) {
    // biome-ignore lint/performance/noImgElement: remote user photos of unknown origin
    return (
      <img
        src={url}
        alt=""
        className="h-11 w-11 shrink-0 rounded-full object-cover"
      />
    );
  }
  const parts = name.trim().split(/\s+/);
  const initials = (
    (parts[0]?.[0] ?? "") +
    (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")
  ).toUpperCase();
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-3 text-[13px] font-semibold text-foreground">
      {initials || "?"}
    </span>
  );
}

/** Three strings at rest. The empty-state glyph. */
function HarpGlyph(): React.ReactElement {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M4 24 Q 14 4 24 24"
        fill="none"
        stroke="var(--mute)"
        strokeWidth="1"
      />
      <path
        d="M8 24 Q 14 8 20 24"
        fill="none"
        stroke="var(--mute)"
        strokeWidth="1"
      />
      <path
        d="M12 24 Q 14 12 16 24"
        fill="none"
        stroke="var(--mute)"
        strokeWidth="1"
      />
    </svg>
  );
}

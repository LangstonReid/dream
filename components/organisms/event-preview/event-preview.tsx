"use client";

import { format, isValid } from "date-fns";
import {
  Calendar,
  ChevronDown,
  Eye,
  Mail,
  MessageSquare,
  MoreHorizontal,
  Star,
  Users,
} from "lucide-react";
import { DEFAULT_EVENT_ACCENT_COLOR } from "@/lib/constants";

interface EventPreviewProps {
  name: string;
  hostName: string;
  description: string;
  category: string;
  eventDate: string;
  location: string;
  attendeeCap: string;
  accentColor: string;
  coverPreviewUrl: string;
  logoPreviewUrl?: string;
  onboardingHeadline?: string;
}

const PLACEHOLDER = {
  name: "Your event name",
  category: "Category",
  description: "Your event description will appear here as you type.",
  hostName: "Your name or organization",
  date: "Event date",
  location: "Location",
  attendees: "0 attendees",
} as const;

function formatPreviewDate(value: string): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  return isValid(parsed) ? format(parsed, "PPP") : null;
}

export function EventPreview({
  name,
  hostName,
  description,
  category,
  eventDate,
  location,
  attendeeCap,
  accentColor,
  coverPreviewUrl,
  logoPreviewUrl,
  onboardingHeadline,
}: EventPreviewProps): React.ReactElement {
  const accent = accentColor || DEFAULT_EVENT_ACCENT_COLOR;
  const dateLabel = formatPreviewDate(eventDate);
  const attendeeCount =
    attendeeCap && Number(attendeeCap) > 0 ? Number(attendeeCap) : null;
  const eventName = name || PLACEHOLDER.name;
  const categoryLabel = category || PLACEHOLDER.category;

  return (
    <div className="flex h-full flex-col">
      <div className="mb-3 flex items-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-success-bd bg-success-bg px-2.5 py-1 text-[11px] font-semibold text-success-fg">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success-fg opacity-75" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success-fg" />
          </span>
          Attendee View
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden rounded-xl border border-border-strong bg-surface shadow-sm">
        <div className="flex h-9 items-center gap-2 border-b border-border bg-surface px-3">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff6b6b]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#f7bf2e]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#35c985]" />
          <div className="ml-3 h-5 flex-1 rounded-md bg-surface-3 px-3 text-[10px] leading-5 text-muted-foreground">
            dream.app/attendee/matches
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-background">
          <header className="border-b border-border bg-surface">
            <div className="flex items-center justify-between gap-3 px-4 py-4">
              <div className="flex min-w-0 items-center gap-3">
                {logoPreviewUrl ? (
                  // biome-ignore lint/performance/noImgElement: local upload preview uses an object URL.
                  <img
                    src={logoPreviewUrl}
                    alt={`${eventName} logo`}
                    className="h-9 w-9 shrink-0 rounded-lg object-contain"
                  />
                ) : (
                  <span
                    className="h-9 w-9 shrink-0 rounded-lg"
                    style={{ backgroundColor: accent }}
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0">
                  <p
                    className={[
                      "truncate text-[18px] font-bold leading-tight tracking-normal text-heading font-heading",
                      name ? "" : "text-muted-foreground/60",
                    ].join(" ")}
                  >
                    {eventName}
                  </p>
                </div>
              </div>
              <span className="h-2.5 w-20 rounded-full bg-surface-3" />
            </div>
          </header>

          <nav className="border-b border-border bg-surface">
            <div className="flex items-center gap-7 px-4">
              <PreviewTab active accent={accent} label="Matches" count="1" />
              <PreviewTab accent={accent} label="Messages" count="1" />
            </div>
          </nav>

          <section className="border-b border-border bg-surface">
            <div className="flex flex-col gap-4 px-4 py-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <PreviewAvatar accent={accent} initials="PS" />
                <div className="min-w-0">
                  <p className="truncate text-base font-extrabold text-heading font-heading">
                    Priya Sharma
                  </p>
                  <p className="mt-0.5 truncate text-sm text-muted-foreground">
                    {eventName}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span
                  className="rounded-full border px-2.5 py-1 font-semibold"
                  style={{
                    borderColor: `${accent}55`,
                    backgroundColor: `${accent}18`,
                    color: accent,
                  }}
                >
                  {categoryLabel}
                </span>
                <MetaPill icon={<Calendar size={12} />} label={dateLabel} />
                <MetaPill label={location || PLACEHOLDER.location} />
                <MetaPill
                  icon={<Users size={12} />}
                  label={
                    attendeeCount
                      ? `${attendeeCount.toLocaleString()} attendees`
                      : PLACEHOLDER.attendees
                  }
                />
                <span className="ml-auto text-xl font-extrabold text-heading">
                  1
                  <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                    match
                  </span>
                </span>
              </div>
            </div>
          </section>

          <main className="px-4 py-5">
            <div className="mx-auto max-w-[430px] space-y-4">
              <div className="rounded-lg border border-border bg-surface shadow-sm">
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <div>
                    <p className="text-sm font-bold text-heading font-heading">
                      Profile, Dreams & Gives
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {onboardingHeadline ||
                        "Tell us your Dreams. Someone in this room can make them real."}
                    </p>
                    {hostName && (
                      <p className="mt-1 text-[11px] text-muted-foreground/80">
                        Hosted by{" "}
                        <span className="font-semibold text-heading">
                          {hostName}
                        </span>
                      </p>
                    )}
                  </div>
                  <ChevronDown size={16} className="text-muted-foreground" />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <FilterChip label="Receiving" icon={<Star size={12} />} />
                <FilterChip label="Giving" icon={<Mail size={12} />} />
                <FilterChip label="Most recent" />
              </div>

              {coverPreviewUrl && (
                <div className="overflow-hidden rounded-xl border border-border bg-surface">
                  {/* biome-ignore lint/performance/noImgElement: local upload preview uses an object URL. */}
                  <img
                    src={coverPreviewUrl}
                    alt={`${eventName} cover preview`}
                    className="h-24 w-full object-cover"
                  />
                </div>
              )}

              <article className="rounded-lg border border-border bg-surface p-5 shadow-sm">
                <div className="mb-5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Eye size={13} />
                    Only visible to both of you
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-3 text-muted-foreground">
                    <MoreHorizontal size={16} />
                  </span>
                </div>

                <div className="mb-5 flex items-center gap-2">
                  <PreviewAvatar accent={accent} initials="P" size="sm" />
                  <span className="text-sm font-bold text-heading">You</span>
                  <span className="text-sm text-muted-foreground">
                    matched with
                  </span>
                  <PreviewAvatar accent={accent} initials="M" muted size="sm" />
                  <span className="text-sm font-bold text-heading">Marcus</span>
                </div>

                <p className="text-sm leading-6 text-muted-foreground">
                  for{" "}
                  <span className="font-extrabold text-heading">
                    I can introduce founders to product designers and QA
                    engineers who have ...
                  </span>
                </p>

                <div className="mt-5 flex items-center gap-2">
                  <button
                    type="button"
                    className="inline-flex items-center gap-2 rounded-sm px-4 py-2.5 text-sm font-bold text-white"
                    style={{ backgroundColor: accent }}
                  >
                    <MessageSquare size={15} />
                    Message
                  </button>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-3 text-muted-foreground">
                    <Mail size={16} />
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-3 text-muted-foreground">
                    <Star size={16} />
                  </span>
                </div>
              </article>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

function PreviewTab({
  active = false,
  accent,
  label,
  count,
}: {
  active?: boolean;
  accent: string;
  label: string;
  count: string;
}): React.ReactElement {
  return (
    <button
      type="button"
      className="relative flex items-center gap-2 py-4 text-sm font-bold"
      style={{ color: active ? "var(--heading)" : "var(--text-dim)" }}
    >
      {label}
      <span
        className="inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold"
        style={{
          backgroundColor: active ? accent : "var(--surface-3)",
          color: active ? "var(--primary-ink)" : "var(--text-dim)",
        }}
      >
        {count}
      </span>
      {active && (
        <span
          className="absolute bottom-0 left-0 h-0.5 w-full rounded-full"
          style={{ backgroundColor: accent }}
        />
      )}
    </button>
  );
}

function PreviewAvatar({
  accent,
  initials,
  muted = false,
  size = "md",
}: {
  accent: string;
  initials: string;
  muted?: boolean;
  size?: "sm" | "md";
}): React.ReactElement {
  return (
    <span
      className={[
        "flex shrink-0 items-center justify-center rounded-full border font-extrabold",
        size === "sm" ? "h-8 w-8 text-xs" : "h-14 w-14 text-base",
      ].join(" ")}
      style={{
        backgroundColor: muted ? `${accent}18` : `${accent}22`,
        borderColor: `${accent}35`,
        color: accent,
      }}
    >
      {initials}
    </span>
  );
}

function MetaPill({
  icon,
  label,
}: {
  icon?: React.ReactNode;
  label: string | null;
}): React.ReactElement {
  return (
    <span className="inline-flex items-center gap-1.5">
      {icon}
      {label ?? PLACEHOLDER.date}
    </span>
  );
}

function FilterChip({
  icon,
  label,
}: {
  icon?: React.ReactNode;
  label: string;
}): React.ReactElement {
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-muted-foreground shadow-sm"
    >
      {icon}
      {label}
    </button>
  );
}

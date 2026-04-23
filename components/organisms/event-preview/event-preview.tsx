"use client";

import { format, isValid } from "date-fns";
import { Calendar, ImageIcon, MapPin, Users } from "lucide-react";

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
}: EventPreviewProps): React.ReactElement {
  const accent = accentColor || "#f97316";
  const hasCover = !!coverPreviewUrl;
  const dateLabel = formatPreviewDate(eventDate);
  const attendeeCount =
    attendeeCap && Number(attendeeCap) > 0 ? Number(attendeeCap) : null;

  return (
    <div className="flex flex-col h-full">
      {/* ── Live Preview Badge ──────────────────────────────── */}
      <div className="flex items-center mb-3">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-green-50 border border-green-200 text-[11px] font-semibold text-green-700">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full rounded-full bg-green-500 opacity-75 animate-ping" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-green-500" />
          </span>
          Attendee View
        </span>
      </div>

      {/* ── Preview Frame ───────────────────────────────────── */}
      <div className="flex-1 rounded-2xl border border-border overflow-hidden bg-[#f7f7f8]">
        {/* Hero */}
        <div className="relative">
          {hasCover ? (
            // ── Cover image hero ─────────────────────────────
            <div className="relative h-52 sm:h-72 overflow-hidden">
              <img
                src={coverPreviewUrl}
                alt={name || "Cover preview"}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 px-5 pb-6 pt-4">
                <div className="max-w-3xl mx-auto">
                  <span
                    className={[
                      "inline-block text-[10px] font-bold uppercase tracking-widest border px-2.5 py-1 rounded-full mb-2 backdrop-blur-sm",
                      category
                        ? "text-white/90 bg-white/20 border-white/25"
                        : "text-white/40 bg-white/10 border-white/15 italic",
                    ].join(" ")}
                  >
                    {category || PLACEHOLDER.category}
                  </span>
                  <h1
                    className={[
                      "text-2xl font-bold leading-tight mb-2",
                      name ? "text-white" : "text-white/40 italic",
                    ].join(" ")}
                  >
                    {name || PLACEHOLDER.name}
                  </h1>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span
                      className={[
                        "flex items-center gap-1.5",
                        dateLabel ? "text-white/85" : "text-white/40 italic",
                      ].join(" ")}
                    >
                      <Calendar size={12} className="shrink-0" />
                      {dateLabel ?? PLACEHOLDER.date}
                    </span>
                    <span
                      className={[
                        "flex items-center gap-1.5",
                        location ? "text-white/85" : "text-white/40 italic",
                      ].join(" ")}
                    >
                      <MapPin size={12} className="shrink-0" />
                      {location || PLACEHOLDER.location}
                    </span>
                    <span
                      className={[
                        "flex items-center gap-1.5",
                        attendeeCount
                          ? "text-white/85"
                          : "text-white/40 italic",
                      ].join(" ")}
                    >
                      <Users size={12} className="shrink-0" />
                      {attendeeCount
                        ? `${attendeeCount.toLocaleString()} attendees`
                        : PLACEHOLDER.attendees}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            // ── Empty / accent-color hero ────────────────────
            <div
              className="relative h-52 sm:h-72 flex items-end"
              style={{
                background: `linear-gradient(135deg, ${accent}22 0%, ${accent}44 100%)`,
              }}
            >
              {/* Faded sample-image overlay */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="flex flex-col items-center gap-1 opacity-40">
                  <ImageIcon size={36} className="text-foreground/40" />
                  <p className="text-[10px] uppercase tracking-widest text-foreground/40 font-semibold">
                    Your cover image
                  </p>
                </div>
              </div>
              <div
                className="absolute inset-0"
                style={{ backgroundColor: `${accent}18` }}
              />
              <div className="relative w-full px-5 pb-6">
                <div className="max-w-3xl mx-auto">
                  <span
                    className={[
                      "inline-block text-[10px] font-bold uppercase tracking-widest border px-2.5 py-1 rounded-full mb-2",
                      category
                        ? "bg-white/70 text-foreground border-black/10 backdrop-blur-sm"
                        : "bg-white/40 text-foreground/40 border-black/5 italic backdrop-blur-sm",
                    ].join(" ")}
                  >
                    {category || PLACEHOLDER.category}
                  </span>
                  <h1
                    className={[
                      "text-2xl font-bold leading-tight mb-2",
                      name ? "text-foreground" : "text-foreground/40 italic",
                    ].join(" ")}
                  >
                    {name || PLACEHOLDER.name}
                  </h1>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span
                      className={[
                        "flex items-center gap-1.5",
                        dateLabel
                          ? "text-muted-foreground"
                          : "text-foreground/40 italic",
                      ].join(" ")}
                    >
                      <Calendar size={12} className="shrink-0" />
                      {dateLabel ?? PLACEHOLDER.date}
                    </span>
                    <span
                      className={[
                        "flex items-center gap-1.5",
                        location
                          ? "text-muted-foreground"
                          : "text-foreground/40 italic",
                      ].join(" ")}
                    >
                      <MapPin size={12} className="shrink-0" />
                      {location || PLACEHOLDER.location}
                    </span>
                    <span
                      className={[
                        "flex items-center gap-1.5",
                        attendeeCount
                          ? "text-muted-foreground"
                          : "text-foreground/40 italic",
                      ].join(" ")}
                    >
                      <Users size={12} className="shrink-0" />
                      {attendeeCount
                        ? `${attendeeCount.toLocaleString()} attendees`
                        : PLACEHOLDER.attendees}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Description block */}
        <div className="max-w-3xl mx-auto px-5 py-6">
          <div className="bg-white border border-border/60 rounded-2xl px-5 py-4">
            <p
              className={[
                "text-sm leading-relaxed",
                description
                  ? "text-muted-foreground"
                  : "text-foreground/30 italic",
              ].join(" ")}
            >
              {description || PLACEHOLDER.description}
            </p>
            <p
              className={[
                "text-xs mt-2",
                hostName
                  ? "text-muted-foreground/70"
                  : "text-foreground/30 italic",
              ].join(" ")}
            >
              Hosted by{" "}
              <span
                className={
                  hostName
                    ? "font-medium text-foreground"
                    : "italic text-foreground/40"
                }
              >
                {hostName || PLACEHOLDER.hostName}
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

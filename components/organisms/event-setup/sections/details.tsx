"use client";

/**
 * Event details.
 *
 * Half of what organizers mean by "customization" is just getting these right,
 * because the header, the welcome page and the footer all read from them.
 */

import { Check, Copy, X } from "lucide-react";
import { useEffect, useState } from "react";
import {
  EVENT_TYPES,
  type EventType,
  TYPE_NOUN,
} from "@/lib/organizer/setup-defaults";
import {
  Field,
  Group,
  inputClass,
  Locked,
  SoonRow,
  TextField,
  Toggle,
} from "../controls";
import type { SectionProps } from "./types";

/** Slugs already taken. In this build the check is local and instant. */
const TAKEN_SLUGS = ["dream", "app", "admin", "login", "winter-summit"];

export function DetailsSection({
  draft,
  patch,
  onFocusField,
}: SectionProps): React.ReactElement {
  const d = draft.details;
  const [slugState, setSlugState] = useState<"idle" | "ok" | "taken">("idle");

  // The check runs as they type so a taken slug never survives to Save.
  useEffect(() => {
    if (!d.slug) return setSlugState("idle");
    setSlugState(TAKEN_SLUGS.includes(d.slug) ? "taken" : "ok");
  }, [d.slug]);

  const set = <K extends keyof typeof d>(key: K, value: (typeof d)[K]) =>
    patch({ details: { ...d, [key]: value } });

  return (
    <>
      <Group label="Basics">
        <Field
          label="Event name"
          counter={{ length: d.name.length, max: 80 }}
          helper="Shown in the header, the welcome lede, and the footer."
        >
          <input
            value={d.name}
            onFocus={() => onFocusField("welcome", "headline")}
            onChange={(e) => set("name", e.target.value.slice(0, 80))}
            className={inputClass}
          />
        </Field>

        <Field label="Sub-name" helper="Optional. Shown after a middle dot.">
          <input
            value={d.subname ?? ""}
            placeholder="Autumn Table"
            onChange={(e) => set("subname", e.target.value || null)}
            className={inputClass}
          />
        </Field>

        <Field label="Timezone">
          <select
            value={d.timezone}
            onChange={(e) => set("timezone", e.target.value)}
            className={inputClass}
          >
            {[
              "America/New_York",
              "America/Chicago",
              "America/Los_Angeles",
              "Europe/London",
              "Europe/Berlin",
              "Asia/Singapore",
            ].map((zone) => (
              <option key={zone} value={zone}>
                {zone.split("/")[1].replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="Type"
          helper={`Copy will call your people "${TYPE_NOUN[d.type]}".`}
        >
          <select
            value={d.type}
            onChange={(e) => set("type", e.target.value as EventType)}
            className={inputClass}
          >
            {EVENT_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Location">
          <div className="space-y-2">
            <input
              value={d.location ?? ""}
              disabled={d.isVirtual}
              placeholder={
                d.isVirtual ? "Online" : "Blackwood Hall, Brooklyn NY"
              }
              onChange={(e) => set("location", e.target.value || null)}
              className={`${inputClass} disabled:cursor-not-allowed disabled:opacity-50`}
            />
            <Toggle
              label="This event is virtual"
              checked={d.isVirtual}
              onChange={(next) => {
                // A virtual room rarely needs a phone number, so the default
                // moves with the toggle. The organizer can put it back.
                patch({
                  details: { ...d, isVirtual: next },
                  ...(next
                    ? {
                        questions: {
                          ...draft.questions,
                          fields: {
                            ...draft.questions.fields,
                            phone: "hidden",
                          },
                        },
                      }
                    : {}),
                });
              }}
              helper={
                d.isVirtual
                  ? "Phone collection was set to hidden. You can turn it back on in Questions."
                  : undefined
              }
            />
          </div>
        </Field>

        <Field label="Capacity" helper="Optional.">
          <input
            type="number"
            min={0}
            value={d.capacity ?? ""}
            onChange={(e) =>
              set("capacity", e.target.value ? Number(e.target.value) : null)
            }
            className={inputClass}
          />
        </Field>
      </Group>

      <Group label="Description">
        <TextField
          label="Short description"
          value={d.description}
          onChange={(value) => set("description", value)}
          placeholder="An evening for founders building in health, fintech and climate."
          max={200}
          multiline
          helper="Shown on the attendee profile and your events list."
        />
        <TextField
          label="Host name"
          value={d.hostName}
          onChange={(value) => set("hostName", value)}
          placeholder={d.name}
          helper="Used by the {Host} token in your footer copy."
        />
      </Group>

      <Group label="Links">
        <Field
          label="Portal URL"
          helper="Lowercase letters and hyphens."
          onReset={null}
        >
          <div className="flex items-center gap-1.5">
            <span className="shrink-0 text-[12px] text-text-faint">
              dream.app/e/
            </span>
            <div className="relative flex-1">
              <input
                value={d.slug}
                onChange={(e) =>
                  set(
                    "slug",
                    e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"),
                  )
                }
                className={`${inputClass} pr-8`}
              />
              {slugState !== "idle" && (
                <span className="absolute right-2 top-1/2 -translate-y-1/2">
                  {slugState === "ok" ? (
                    <Check size={14} className="text-success-fg" />
                  ) : (
                    <X size={14} className="text-danger-fg" />
                  )}
                </span>
              )}
            </div>
            <button
              type="button"
              aria-label="Copy portal URL"
              onClick={() =>
                navigator.clipboard.writeText(
                  `${window.location.origin}/event/${d.slug}/join`,
                )
              }
              className="shrink-0 rounded-sm border border-border p-2 text-muted-foreground transition-colors hover:text-foreground"
            >
              <Copy size={13} />
            </button>
          </div>
          {slugState === "taken" && (
            <p className="mt-1 text-[12px] text-danger-fg">
              That address is taken. Try another.
            </p>
          )}
        </Field>

        <TextField
          label="Reply link"
          value={d.replyLink}
          onChange={(value) => set("replyLink", value)}
          placeholder="mailto:you@example.com"
          onFocus={() => onFocusField("welcome", "footer")}
          helper="The welcome footer hides its right item when this is empty."
        />
      </Group>

      <Group label="Locale">
        <SoonRow
          label="Run this event in another language"
          helper="English only for now."
        />
        <Locked
          label="Date and phone formatting"
          value="Follows the attendee's device"
          reason="Formatting follows each attendee's own locale so dates read correctly wherever they are."
        />
      </Group>
    </>
  );
}

"use client";

/**
 * The optional profile fields: where they live, LinkedIn and Instagram.
 *
 * They sit on the details step, under the identity form, as the setup editor's
 * preview shows them to the organizer. Each is switched on or off by the
 * event's Questions tab, and nothing here can stop an attendee continuing.
 */

import { parsePhoneNumberFromString } from "libphonenumber-js";

import { normalizeHandle, validateOptionalUrl } from "@/lib/onboarding/link";
import { LOCATION } from "@/lib/onboarding/strings";
import { inputClass, inputErrorClass } from "./fields";
import { LocationFields } from "./location-fields";
import type { Identity } from "./types";

/**
 * Where they live. Its own quiet block, just under "Your details", so it
 * reads as part of who they are rather than a form field to clear. Both
 * halves are optional and nothing here can stop an attendee finishing.
 */
export function WhereYouLive({
  identity,
  onChange,
}: {
  identity: Identity;
  onChange: (patch: Partial<Identity>) => void;
}) {
  return (
    <section
      aria-labelledby="review-location"
      className="rounded-lg border border-dashed border-border bg-surface-2/50 px-5 py-4"
    >
      <div className="flex items-center gap-2">
        <h3 id="review-location" className="text-[13px] font-bold text-heading">
          {LOCATION.title}
        </h3>
        <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-text-faint">
          {LOCATION.optional}
        </span>
      </div>
      <p className="mt-0.5 text-[13px] leading-snug text-text-dim">
        {LOCATION.lede}
      </p>
      <div className="mt-4">
        <LocationFields
          value={{ city: identity.city, country: identity.country }}
          onChange={onChange}
          // The number itself knows best; the picker only says where it
          // started, and a typed +44 outranks a US default.
          suggestCountry={
            parsePhoneNumberFromString(
              identity.phoneInput,
              identity.phoneCountry,
            )?.country ?? identity.phoneCountry
          }
          inputClassName={`${inputClass} mt-1 py-2 sm:text-[14px]`}
          labelClassName="text-[11px] font-bold uppercase tracking-wide text-text-faint"
        />
      </div>
    </section>
  );
}

/**
 * The optional block.
 *
 * Deliberately quieter than "Your details": smaller heading, tighter rows, no
 * edit affordance because the fields are the fields. Nothing here can stop an
 * attendee finishing, so nothing here validates until it has something to
 * validate.
 */
export function OptionalDetails({
  identity,
  onChange,
  show,
}: {
  identity: Identity;
  onChange: (patch: Partial<Identity>) => void;
  /** Which of the optional fields this event switched on. */
  show: { linkedin: boolean; instagram: boolean };
}) {
  const linkedinError = validateOptionalUrl(identity.linkedin);
  if (!show.linkedin && !show.instagram) return null;

  return (
    <section className="rounded-lg border border-dashed border-border bg-surface-2/50 px-5 py-4">
      <h3 className="text-[13px] font-bold text-heading">
        Optional, but helps us match you better
      </h3>
      <p className="mt-0.5 text-[13px] leading-snug text-text-dim">
        Skip any of these. You can finish without them.
      </p>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {show.linkedin && (
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-wide text-text-faint">
              LinkedIn
            </span>
            <input
              type="url"
              inputMode="url"
              autoComplete="url"
              value={identity.linkedin}
              onChange={(e) => onChange({ linkedin: e.target.value })}
              placeholder="linkedin.com/in/you"
              className={`${inputClass} mt-1 py-2 sm:text-[14px] ${
                linkedinError ? inputErrorClass : ""
              }`}
            />
          </label>
        )}

        {show.instagram && (
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-wide text-text-faint">
              Instagram
            </span>
            <input
              value={identity.instagram}
              onChange={(e) =>
                onChange({ instagram: normalizeHandle(e.target.value) })
              }
              placeholder="yourhandle"
              className={`${inputClass} mt-1 py-2 sm:text-[14px]`}
            />
          </label>
        )}
      </div>

      {show.linkedin && linkedinError && (
        <p className="mt-2 text-[13px] text-danger-fg">{linkedinError}</p>
      )}
    </section>
  );
}

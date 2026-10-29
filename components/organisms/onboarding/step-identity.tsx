"use client";

/**
 * The first step: who you are.
 *
 * Collects everything a match needs to reach you: name, email, phone and one
 * link. Phone is asked once, here, and never again.
 */

import type { CountryCode } from "libphonenumber-js";

import { GoogleButton } from "@/components/dream/google-button";
import { account } from "@/lib/copy/account";
import { formatPhoneInput } from "@/lib/onboarding/phone";
import { TRUST_LINE_SHORT } from "@/lib/onboarding/strings";
import { useOnboarding } from "./config";
import { Field, inputClass, inputErrorClass, StepHeader } from "./fields";
import { OptionalDetails, WhereYouLive } from "./optional-details";
import type { Errors, Identity } from "./types";

/** Regions offered in the phone selector. Add rows as events go global. */
const REGIONS: Array<{ code: CountryCode; label: string; dial: string }> = [
  { code: "US", label: "United States", dial: "+1" },
  { code: "CA", label: "Canada", dial: "+1" },
  { code: "GB", label: "United Kingdom", dial: "+44" },
  { code: "IE", label: "Ireland", dial: "+353" },
  { code: "AU", label: "Australia", dial: "+61" },
  { code: "DE", label: "Germany", dial: "+49" },
  { code: "FR", label: "France", dial: "+33" },
  { code: "ES", label: "Spain", dial: "+34" },
  { code: "IN", label: "India", dial: "+91" },
  { code: "SG", label: "Singapore", dial: "+65" },
];

export function StepIdentity({
  identity,
  errors,
  onChange,
  compact = false,
  stepCount = 5,
  emailLocked = false,
  googleNext = null,
}: {
  identity: Identity;
  errors: Errors;
  onChange: (patch: Partial<Identity>) => void;
  /** Inside the review edit panel: drop the step header and the side rail. */
  compact?: boolean;
  /** Steps in the whole flow: 5 for an event, 3 for standalone onboarding. */
  stepCount?: number;
  /** The address is already proven (Google), so it cannot be edited. */
  emailLocked?: boolean;
  /** Offers "Continue with Google" and returns to this path. Public joins only. */
  googleNext?: string | null;
}) {
  const { config } = useOnboarding();
  const offered = REGIONS.filter((region) =>
    config.phoneRegions.includes(region.code),
  );
  const regions = offered.length > 0 ? offered : REGIONS;
  const cls = (key: string) =>
    `${inputClass} ${errors[key] ? inputErrorClass : ""}`;

  return (
    <div>
      {!compact && (
        <StepHeader
          eyebrow={`Step 1 of ${stepCount}`}
          title="First, who is joining?"
          subtitle="This is how the people you match with will reach you. Nothing here is public, and contact details are revealed only after both sides accept a match."
        />
      )}

      <div className={compact ? "" : "max-w-[680px]"}>
        {googleNext && !compact && (
          <div className="mb-5">
            <GoogleButton next={googleNext} />
            <p className="mt-4 text-center text-[13px] text-text-faint">
              {account.google.or}
            </p>
          </div>
        )}
        <div
          className={
            compact
              ? "flex flex-col gap-5"
              : "flex flex-col gap-5 rounded-lg border border-border bg-surface p-6"
          }
        >
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field
              label="First name"
              htmlFor="ob-first"
              error={errors.firstName}
            >
              <input
                id="ob-first"
                className={cls("firstName")}
                value={identity.firstName}
                onChange={(e) => onChange({ firstName: e.target.value })}
                placeholder="First name"
                autoComplete="given-name"
              />
            </Field>

            <Field label="Last name" htmlFor="ob-last" error={errors.lastName}>
              <input
                id="ob-last"
                className={cls("lastName")}
                value={identity.lastName}
                onChange={(e) => onChange({ lastName: e.target.value })}
                placeholder="Last name"
                autoComplete="family-name"
              />
            </Field>
          </div>

          <Field label="Email" htmlFor="ob-email" error={errors.email}>
            <input
              id="ob-email"
              type="email"
              className={cls("email")}
              value={identity.email}
              onChange={(e) => onChange({ email: e.target.value })}
              placeholder="you@company.com"
              autoComplete="email"
              readOnly={emailLocked}
              aria-readonly={emailLocked || undefined}
            />
          </Field>

          {config.phone !== "hidden" && (
            <Field
              label="Phone"
              labelSuffix={
                config.phone === "optional" ? "(optional)" : undefined
              }
              htmlFor="ob-phone"
              error={errors.phone}
              hint={TRUST_LINE_SHORT}
            >
              <div className="flex flex-col gap-2 sm:flex-row">
                <select
                  aria-label="Phone region"
                  className={`${inputClass} sm:w-[190px] sm:shrink-0`}
                  value={identity.phoneCountry}
                  onChange={(e) =>
                    onChange({ phoneCountry: e.target.value as CountryCode })
                  }
                >
                  {regions.map((region) => (
                    <option key={region.code} value={region.code}>
                      {region.label} ({region.dial})
                    </option>
                  ))}
                </select>
                <input
                  id="ob-phone"
                  type="tel"
                  className={`${cls("phone")} min-w-0 flex-1`}
                  value={identity.phoneInput}
                  onChange={(e) =>
                    onChange({
                      phoneInput: formatPhoneInput(
                        e.target.value,
                        identity.phoneCountry,
                      ),
                    })
                  }
                  placeholder="(415) 555-0100"
                  autoComplete="tel"
                />
              </div>
            </Field>
          )}

          {config.personalLink !== "hidden" && (
            <Field
              label="Personal link"
              labelSuffix={
                config.personalLink === "optional"
                  ? "(optional: LinkedIn, your site, or a social @handle)"
                  : "(LinkedIn, your site, or a social @handle)"
              }
              htmlFor="ob-link"
              error={errors.personalLink}
              hint="Whatever you would want a stranger to see."
            >
              <input
                id="ob-link"
                className={cls("personalLink")}
                value={identity.personalLink}
                onChange={(e) => onChange({ personalLink: e.target.value })}
                placeholder="linkedin.com/in/you"
                autoComplete="url"
              />
            </Field>
          )}
        </div>

        {/* The optional fields the event switched on, as the setup preview
            shows them: quiet, under the form, never required. */}
        {(config.optional.linkedin || config.optional.instagram) && (
          <div className="mt-5">
            <OptionalDetails
              identity={identity}
              onChange={onChange}
              show={config.optional}
            />
          </div>
        )}
        {config.optional.country && (
          <div className="mt-5">
            <WhereYouLive identity={identity} onChange={onChange} />
          </div>
        )}
      </div>
    </div>
  );
}

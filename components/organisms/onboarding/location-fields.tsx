"use client";

/**
 * Where someone lives: a city and a country, both optional.
 *
 * Shared by the onboarding review step and the Account page, so the two ask
 * the same way and store the same shape. The city is free text, trimmed. The
 * country is typed against the real list and stored as its ISO code, because
 * a code is what a matcher can group on; anything that is not a country falls
 * away on blur rather than being kept as typed.
 *
 * If the phone number already says which country someone is probably in, a
 * one-tap suggestion sits under the field. It is never filled in for them.
 */

import { MapPin } from "lucide-react";
import { useId, useState } from "react";

import {
  COUNTRIES,
  countryCodeFor,
  countryNameFor,
} from "@/lib/onboarding/countries";
import { LOCATION } from "@/lib/onboarding/strings";

export interface LocationValue {
  city: string;
  /** ISO 3166-1 alpha-2, or "" when not given. */
  country: string;
}

/** "Brooklyn, United States", "Lisbon", "Portugal", or "". */
export const formatLocation = ({ city, country }: LocationValue): string =>
  [city.trim(), country ? countryNameFor(country) : ""]
    .filter(Boolean)
    .join(", ");

export function LocationFields({
  value,
  onChange,
  suggestCountry,
  inputClassName,
  labelClassName,
}: {
  value: LocationValue;
  onChange: (patch: Partial<LocationValue>) => void;
  /** A likely country code, offered as a tap, never applied on its own. */
  suggestCountry?: string | null;
  inputClassName: string;
  labelClassName: string;
}): React.ReactElement {
  const listId = useId();
  // Typed text is held locally so the box does not fight the person mid-word.
  const [countryText, setCountryText] = useState(() =>
    value.country ? countryNameFor(value.country) : "",
  );
  const suggestion =
    suggestCountry && !value.country && !countryText
      ? countryNameFor(suggestCountry)
      : "";
  const shown = formatLocation(value);

  return (
    <div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block">
          <span className={labelClassName}>{LOCATION.city}</span>
          <input
            autoComplete="address-level2"
            value={value.city}
            maxLength={80}
            onChange={(e) => onChange({ city: e.target.value })}
            onBlur={(e) => onChange({ city: e.target.value.trim() })}
            placeholder={LOCATION.cityPlaceholder}
            className={inputClassName}
          />
        </label>

        <div>
          <label className="block">
            <span className={labelClassName}>{LOCATION.country}</span>
            <input
              list={listId}
              autoComplete="country-name"
              value={countryText}
              onChange={(e) => {
                setCountryText(e.target.value);
                onChange({ country: countryCodeFor(e.target.value) ?? "" });
              }}
              onBlur={(e) => {
                const code = countryCodeFor(e.target.value);
                setCountryText(code ? countryNameFor(code) : "");
                onChange({ country: code ?? "" });
              }}
              placeholder={LOCATION.countryPlaceholder}
              className={inputClassName}
            />
            <datalist id={listId}>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.name} />
              ))}
            </datalist>
          </label>
          {suggestion && suggestCountry && (
            <button
              type="button"
              onClick={() => {
                setCountryText(suggestion);
                onChange({ country: suggestCountry });
              }}
              className="loc-suggest mt-2 inline-flex items-center gap-1.5 rounded-full border border-dashed border-border-strong px-3 py-1 text-[12px] font-semibold text-text-dim transition-colors hover:border-primary hover:text-primary"
            >
              <span aria-hidden="true">+</span>
              <span className="sr-only">{LOCATION.suggestLabel}</span>
              {suggestion}
            </button>
          )}
        </div>
      </div>

      {/* A read-back, so the person sees exactly what will be shared. */}
      <p
        className={`mt-3 flex min-h-5 items-center gap-1.5 text-[13px] transition-opacity duration-300 ${shown ? "opacity-100" : "opacity-0"}`}
      >
        <MapPin
          size={14}
          strokeWidth={2}
          aria-hidden="true"
          className={`text-primary ${shown ? "loc-pin" : ""}`}
          key={`${value.country}-${value.city.trim() ? 1 : 0}`}
        />
        <span className="text-text-dim">
          {shown ? LOCATION.readBack(shown) : ""}
        </span>
      </p>
    </div>
  );
}

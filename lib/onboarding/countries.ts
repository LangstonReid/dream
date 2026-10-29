/**
 * The country list for the optional profile block.
 *
 * Built from libphonenumber-js's region list rather than a hand-kept array, so
 * it cannot drift, and named through Intl with an explicit locale so the
 * server and the browser render the same strings.
 */

import { getCountries } from "libphonenumber-js";

export interface Country {
  /** ISO 3166-1 alpha-2. Stored, because it is what a matcher can group on. */
  code: string;
  /** Shown. */
  name: string;
}

const names = new Intl.DisplayNames(["en"], { type: "region" });

export const COUNTRIES: Country[] = getCountries()
  .map((code) => ({ code, name: names.of(code) ?? code }))
  .filter((c) => c.name !== c.code)
  .sort((a, b) => a.name.localeCompare(b.name, "en"));

const BY_NAME = new Map(COUNTRIES.map((c) => [c.name.toLowerCase(), c.code]));
const BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c.name]));

/** The stored code for a typed country name, or null if it is not one. */
export const countryCodeFor = (typed: string): string | null =>
  BY_NAME.get(typed.trim().toLowerCase()) ?? null;

/** The display name for a stored code. */
export const countryNameFor = (code: string): string => BY_CODE.get(code) ?? "";

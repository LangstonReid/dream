/**
 * What the API accepts when an organizer publishes a customization.
 *
 * The editor already limits what a person can type, but the endpoint can be
 * called directly, so every rule that protects attendees lives here as well:
 * colours must be hex, the logo must be one of our own storage URLs, and the
 * wording has a length cap and only the tokens the attendee app can fill.
 */

import { z } from "zod";

import { DEFAULT_EVENT_ACCENT_COLOR } from "@/lib/constants";
import { checkColor } from "./color";
import { TYPEFACE_PAIRS, unknownTokens } from "./setup-defaults";

const HEX = /^#[0-9a-fA-F]{6}$/;
const hexColour = z.string().regex(HEX, "Use a six digit hex colour.");

/** A blank field means "use the Dream default", which is stored as null. */
const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((value) => (value ? value : null))
    .refine((value) => value === null || unknownTokens(value).length === 0, {
      message: "Unknown token.",
    });

const STORAGE_PATH = "/storage/v1/object/public/";
const SAFE_PATH = /^[A-Za-z0-9/_.-]+$/;

/**
 * Where uploaded logos live. Anything else is refused, so an organizer cannot
 * point attendees at another site. The address is parsed, not prefix matched,
 * and must already be in its canonical form: the logo is later written into
 * email HTML, and a quote or space after a matching prefix would break out of
 * the attribute.
 */
export function isOwnStorageUrl(value: string): boolean {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return (
    url.href === value &&
    url.origin === new URL(base).origin &&
    url.pathname.startsWith(STORAGE_PATH) &&
    SAFE_PATH.test(url.pathname) &&
    url.username === "" &&
    url.password === "" &&
    url.search === "" &&
    url.hash === ""
  );
}

export const lookSchema = z.object({
  primary: hexColour,
  secondary: hexColour,
  logoUrl: z
    .string()
    .max(2048)
    .refine(isOwnStorageUrl, "Upload the logo first.")
    .nullable(),
  typefacePair: z.enum(
    TYPEFACE_PAIRS.map((pair) => pair.id) as [string, ...string[]],
  ),
  theme: z.enum(["light", "dark", "system"]),
  celebration: z.enum(["full", "quiet", "none"]),
});

const destination = z.object({
  kind: z.enum(["dashboard", "event", "calendar", "none"]),
  url: z
    .string()
    .trim()
    .max(2048)
    .nullable()
    .transform((value) => (value ? value : null))
    .refine((value) => {
      if (value === null) return true;
      try {
        return new URL(value).protocol === "https:";
      } catch {
        return false;
      }
    }, "Use a link that starts with https."),
});

export const wordsSchema = z.object({
  welcome: z.object({
    headline: z.object({
      before: text(60),
      emphasis: text(60),
      after: text(60),
      italic: z.boolean(),
    }),
    ledeOne: text(280),
    ledeTwo: text(280),
    cta: text(40),
    footerLeft: text(120),
  }),
  roles: z.object({
    preset: z.enum(["dream", "offering", "connector", "custom"]),
    maker: text(30),
    catcher: text(30),
  }),
  completion: z.object({
    headline: text(120),
    body: text(400),
    cta: text(40),
    destination,
  }),
});

export const publishCustomizationSchema = z.object({
  look: lookSchema,
  words: wordsSchema,
});

export type PublishCustomizationInput = z.infer<
  typeof publishCustomizationSchema
>;

/**
 * The safe fallback for an unreadable accent colour (FR-CUS-4).
 *
 * The nearest readable shade of the organizer's own hue if there is one, and
 * the Dream default otherwise. Returns the colour to store and whether it was
 * changed, so the response can tell the editor.
 */
export function readablePrimary(hex: string): {
  primary: string;
  adjusted: boolean;
} {
  const check = checkColor(hex);
  if (check?.passes) return { primary: hex.toLowerCase(), adjusted: false };
  return {
    primary: (check?.suggestion ?? DEFAULT_EVENT_ACCENT_COLOR).toLowerCase(),
    adjusted: true,
  };
}

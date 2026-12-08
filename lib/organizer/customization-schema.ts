/**
 * What the API accepts when an organizer publishes a customization.
 *
 * The editor already limits what a person can type, but the endpoint can be
 * called directly, so every rule that protects attendees lives here as well:
 * colours must be hex, the logo must be one of our own storage URLs, and the
 * wording has a length cap and only the tokens the attendee app can fill.
 */

import { z } from "zod";
import {
  MAX_MATCHES_PER_PERSON,
  MIN_MATCHES_PER_PERSON,
} from "@/lib/ai-matching/match-limits";

import { DEFAULT_EVENT_ACCENT_COLOR } from "@/lib/constants";
import { safeHref } from "@/lib/safe-href";
import { checkColor } from "./color";
import {
  EVENT_TYPES,
  MAX_SHOWING,
  MIN_SHOWING,
  TYPEFACE_PAIRS,
  unknownTokens,
} from "./setup-defaults";
import {
  MAX_SUGGESTED_GIVES,
  SUGGESTED_GIVE_MAX_LENGTH,
  SUGGESTED_GIVE_MIN_LENGTH,
} from "./suggested-gives";
import { ORGANIZER_CATEGORIES } from "./vocabulary";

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

const CATEGORY_KEYS = ORGANIZER_CATEGORIES.map((c) => c.value) as [
  string,
  ...string[],
];

/** A blank override means "use the shipped label", stored as null. */
const override = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((value) => (value ? value : null));

/**
 * One side's chips. Keys are the platform's own, each at most once, and the
 * count stays inside what the editor allows. Hiding a category only drops it
 * from this list: Dreams and Gives already written under it are untouched.
 */
const showingSchema = z
  .array(
    z.object({
      key: z.enum(CATEGORY_KEYS),
      labelOverride: override(18),
      meaningOverride: override(120),
    }),
  )
  .min(MIN_SHOWING)
  .max(MAX_SHOWING)
  .refine((rows) => new Set(rows.map((r) => r.key)).size === rows.length, {
    message: "Each category can only appear once.",
  });

export const categoriesSchema = z.object({
  showing: showingSchema,
  giveShowing: showingSchema,
  freeWrite: z.object({
    enabled: z.boolean(),
    placeholder: override(120),
  }),
});

const isTimezone = (value: string): boolean => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

/** A reply link is a mailto address or a web link, nothing that runs script. */
const isReplyLink = (value: string): boolean =>
  /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(value) ||
  (/^https:\/\//i.test(value) && safeHref(value) !== null);

/**
 * The Details tab. Name, description, host name, location and capacity are
 * written to the event; the rest is kept with the customization. The capacity
 * rules that depend on current attendees are checked in the route.
 */
export const detailsSchema = z.object({
  name: z.string().trim().min(1).max(80),
  subname: override(60),
  timezone: z.string().max(64).refine(isTimezone, "Choose a valid timezone."),
  type: z.enum(EVENT_TYPES.map((t) => t.value) as [string, ...string[]]),
  isVirtual: z.boolean(),
  location: override(120),
  capacity: z.number().int().min(1).max(100000).nullable(),
  description: override(200),
  hostName: override(80),
  replyLink: override(200).refine(
    (value) => value === null || isReplyLink(value),
    "Use a mailto address or a link that starts with https.",
  ),
});

/** What an organizer calls each field, for the message when one is refused. */
const FIELD_LABELS: Record<string, string> = {
  "details.name": "Event name",
  "details.subname": "Sub-name",
  "details.capacity": "Capacity",
  "details.description": "Short description",
  "details.hostName": "Host name",
  "details.location": "Location",
  "details.replyLink": "Reply link",
  "categories.showing": "The Dream list",
  "categories.giveShowing": "The Give list",
  "look.logoUrl": "Logo",
  "questions.dreamsRequested": "Dreams requested",
  "questions.givesRequested": "Gives requested",
  "questions.suggestedGives": "Suggested gives",
  "matching.maxPerAttendee": "Maximum matches per attendee",
};

interface RefusedField {
  code: string;
  message: string;
  path: PropertyKey[];
  origin?: string;
  minimum?: number | bigint;
  maximum?: number | bigint;
}

/**
 * A sentence an organizer can act on. Messages we wrote ourselves pass
 * through; the generic length and size ones are replaced, because "Too small:
 * expected number to be >=1" means nothing to the person who typed it.
 */
export function describeRefusal(issue: RefusedField): string {
  const tooSmall = issue.code === "too_small";
  if (!tooSmall && issue.code !== "too_big") return issue.message;

  const path = issue.path.filter((part) => typeof part === "string");
  const label = FIELD_LABELS[path.slice(0, 2).join(".")] ?? "One of the fields";
  const limit = Number(tooSmall ? issue.minimum : issue.maximum);

  if (issue.origin === "array")
    return `${label} needs ${tooSmall ? "at least" : "no more than"} ${limit} categories.`;
  if (issue.origin === "string")
    return tooSmall
      ? `${label} cannot be empty.`
      : `${label} can be up to ${limit} characters.`;
  return `${label} must be ${tooSmall ? "at least" : "at most"} ${limit}.`;
}

const fieldMode = z.enum(["required", "optional", "hidden"]);

/** One example offer. The category is one the platform already knows. */
const suggestedGiveSchema = z.object({
  text: z
    .string()
    .trim()
    .min(SUGGESTED_GIVE_MIN_LENGTH)
    .max(SUGGESTED_GIVE_MAX_LENGTH),
  category: z.enum(CATEGORY_KEYS),
});

/**
 * The Questions tab as the editor holds it. Every event asks for at least one
 * Dream and one Give, because a ready attendee needs both (FR-MAT-1).
 */
export const questionsSchema = z.object({
  dreamsRequested: z.number().int().min(1).max(3),
  givesRequested: z.number().int().min(1).max(3),
  // Drafts saved before this existed have no list: that means none.
  // A row the organizer added and left blank is dropped, not refused.
  suggestedGives: z.preprocess(
    (rows) =>
      Array.isArray(rows)
        ? rows.filter(
            (row) =>
              typeof row?.text !== "string" || row.text.trim().length > 0,
          )
        : rows,
    z.array(suggestedGiveSchema).max(MAX_SUGGESTED_GIVES).default([]),
  ),
  fields: z.object({ phone: fieldMode, personalLink: fieldMode }),
  phoneRegions: z
    .array(z.string().regex(/^[A-Z]{2}$/))
    .max(250)
    .refine((codes) => new Set(codes).size === codes.length, {
      message: "Each phone region can only appear once.",
    }),
  optionalBlock: z.object({
    linkedin: z.boolean(),
    country: z.boolean(),
    instagram: z.boolean(),
  }),
  steps: z.object({ warmup: z.boolean(), socialProof: z.boolean() }),
  customFields: z.array(z.never()).max(0),
});

/**
 * The Matching tab. Strictness and the limit per person are live: publishing
 * sets the event's threshold and limit (see publish_event_customization). The
 * rest is stored and not read yet.
 */
export const matchingSchema = z.object({
  strictness: z.enum(["relaxed", "balanced", "strict"]),
  maxPerAttendee: z
    .number()
    .int()
    .min(MIN_MATCHES_PER_PERSON)
    .max(MAX_MATCHES_PER_PERSON),
  autoNotify: z.boolean(),
  allowDecline: z.boolean(),
});

export const publishCustomizationSchema = z.object({
  look: lookSchema,
  words: wordsSchema,
  categories: categoriesSchema,
  details: detailsSchema,
  questions: questionsSchema,
  matching: matchingSchema,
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

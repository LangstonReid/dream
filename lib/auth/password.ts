import { passwordRefused } from "@/lib/copy/password";

/**
 * Password rules for Dream accounts. Ten characters or more, not on the
 * common list, not the email's local part. No character-class rules; length
 * and unpredictability are what matter.
 */

const COMMON = new Set(
  `password password1 password12 password123 passw0rd 1234567890 12345678910 qwertyuiop qwerty1234 qwertyui abcdefghij abc1234567 iloveyou12 letmein123 welcome123 welcome1 admin12345 administrator football12 baseball12 basketball sunshine12 princess12 dragon1234 monkey1234 shadow1234 master1234 superman12 batman1234 trustno1 whatever12 charlie123 michael123 jennifer12 jordan1234 michelle12 computer12 internet12 starwars12 pokemon123 liverpool1 chocolate1 butterfly1 1q2w3e4r5t zaq12wsxcd 1qaz2wsx3edc 0987654321 1234512345 1111111111 0000000000 aaaaaaaaaa asdfghjkl1 asdfghjkl; qazwsxedc1 changeme12 secret1234 freedom123 hello12345 summer2024 summer2025 summer2026 winter2025 spring2026 january2026 december25 dreamdream dream12345 dreaminc12 passwordpassword`.split(
    /\s+/,
  ),
);

export type PasswordVerdict =
  | { ok: true; strength: "ok" | "good" | "strong" }
  | { ok: false; reason: "short" | "common" | "email" };

export function validatePassword(
  password: string,
  email: string | null | undefined,
): PasswordVerdict {
  if (password.length < 10) return { ok: false, reason: "short" };
  const lower = password.toLowerCase();
  if (
    COMMON.has(lower) ||
    /^(.)\1+$/.test(lower) ||
    /^(0123456789|1234567890|qwertyuiop)/.test(lower)
  ) {
    return { ok: false, reason: "common" };
  }
  const local = email?.split("@")[0]?.toLowerCase();
  if (
    local &&
    local.length >= 4 &&
    (lower === local || lower.includes(local))
  ) {
    return { ok: false, reason: "email" };
  }
  const classes =
    Number(/[a-z]/.test(password)) +
    Number(/[A-Z]/.test(password)) +
    Number(/\d/.test(password)) +
    Number(/[^A-Za-z0-9]/.test(password));
  const entropyish = password.length + classes * 2;
  if (entropyish >= 22) return { ok: true, strength: "strong" };
  if (entropyish >= 15) return { ok: true, strength: "good" };
  return { ok: true, strength: "ok" };
}

const WORDS =
  `harbor quiet lantern meadow copper willow ember canyon velvet orbit summit river cedar marble tundra prairie violet amber falcon otter maple pebble breeze glacier saffron indigo cobalt walnut linen coral thistle heron fjord lagoon quartz juniper birch sparrow ridge dune moss clover plum acorn candle compass anchor ladder window garden pocket saddle kettle button ribbon mirror basket carpet pillow blanket teacup spoon pencil paper notebook hammer nail wrench rope thread needle fabric feather shell stone brick timber beam arch gate bridge tower castle village market bakery orchard vineyard pasture stable barn silo mill forge foundry studio gallery theater library archive chapel plaza fountain harbor pier lighthouse island reef tide wave current eddy stream brook pond marsh valley plateau mesa butte crag cliff bluff shore beach cove bay inlet strait channel delta estuary source spring well cistern aqueduct canal lock dam levee dock wharf quay jetty berth mooring cargo crate barrel cask keg flask bottle jar tin box chest trunk drawer shelf cabinet closet attic cellar porch balcony terrace patio veranda gazebo pergola trellis fence hedge lawn path lane alley avenue boulevard`.split(
    /\s+/,
  );

/** Three random words joined by hyphens, e.g. `harbor-quiet-lantern`. */
export function generatePassword(): string {
  const pick = () => {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return WORDS[(buf[0] ?? 0) % WORDS.length] ?? "dream";
  };
  const words = new Set<string>();
  while (words.size < 3) words.add(pick());
  return [...words].join("-");
}

export interface PasswordRejection {
  status: number;
  message: string;
  /** True when it is not the person's doing, so the caller should log it. */
  unexpected: boolean;
}

/**
 * Turns an auth provider error from a password change into a status and a
 * message the person can act on, instead of one generic failure.
 */
export function describePasswordRejection(error: {
  code?: string;
  status?: number;
  reasons?: string[];
}): PasswordRejection {
  const reasons = error.reasons ?? [];
  if (error.code === "weak_password") {
    const message = reasons.includes("pwned")
      ? passwordRefused.leaked
      : reasons.includes("length")
        ? passwordRefused.short
        : reasons.includes("characters")
          ? passwordRefused.characters
          : passwordRefused.weak;
    return { status: 400, message, unexpected: false };
  }
  if (error.code === "same_password") {
    return { status: 400, message: passwordRefused.same, unexpected: false };
  }
  if (error.code === "reauthentication_needed") {
    return {
      status: 403,
      message: passwordRefused.signInAgain,
      unexpected: false,
    };
  }
  return { status: 500, message: passwordRefused.generic, unexpected: true };
}

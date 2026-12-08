// Kept under the legacy name so existing email templates remain compatible.
export const DREAM_ORANGE = "#363C83";
export const DREAM_BLACK = "#0b0b0b";
export const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL ?? process.env.APP_BASE_URL ?? "";

const SUPABASE_PUBLIC_URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(
  /\/$/,
  "",
);
const DREAM_LOGO_BASE_URL = SUPABASE_PUBLIC_URL
  ? `${SUPABASE_PUBLIC_URL}/storage/v1/object/public/cover-images/brand`
  : "https://dream.inc/brand/wordmark";
// PNG, not SVG: Gmail and Outlook do not render SVG images in email.
export const DREAM_LOGO_DARK_URL = `${DREAM_LOGO_BASE_URL}/dream-logo-dark.png`;
export const DREAM_LOGO_LIGHT_URL = `${DREAM_LOGO_BASE_URL}/dream-logo-light.png`;

export interface Brand {
  logoUrl: string | null;
  accentColor: string;
  organizerName: string;
}

export function resolveBrand(input: {
  logoUrl?: string | null;
  accentColor?: string | null;
  organizerName?: string | null;
}): Brand {
  return {
    logoUrl: input.logoUrl ?? null,
    accentColor: input.accentColor?.trim() ? input.accentColor : DREAM_ORANGE,
    organizerName: input.organizerName ?? "the team",
  };
}

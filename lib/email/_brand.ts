export const DREAM_ORANGE = "#FF6B35";
export const DREAM_BLACK = "#0b0b0b";
export const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "";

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
    accentColor:
      input.accentColor && input.accentColor.trim()
        ? input.accentColor
        : DREAM_ORANGE,
    organizerName: input.organizerName ?? "the team",
  };
}

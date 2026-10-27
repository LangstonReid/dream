/**
 * Colour maths for the Look section.
 *
 * The organizer picks a brand colour; the product has to keep buttons readable
 * and text on paper legible. These functions check that and, when a colour
 * fails, find the nearest shade of the same hue that passes. They never change
 * a value on their own: the suggestion is offered, the organizer applies it.
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export function hexToRgb(hex: string): Rgb | null {
  const clean = hex.trim().replace(/^#/, "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return {
    r: Number.parseInt(full.slice(0, 2), 16),
    g: Number.parseInt(full.slice(2, 4), 16),
    b: Number.parseInt(full.slice(4, 6), 16),
  };
}

export const rgbToHex = ({ r, g, b }: Rgb): string =>
  `#${[r, g, b]
    .map((v) =>
      Math.round(Math.min(255, Math.max(0, v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

const channel = (v: number): number => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

export const luminance = ({ r, g, b }: Rgb): number =>
  0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);

export function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Mixes toward black or white by `amount`, keeping the hue. */
export const shade = (
  rgb: Rgb,
  amount: number,
  toward: "black" | "white",
): Rgb => {
  const target = toward === "black" ? 0 : 255;
  return {
    r: rgb.r + (target - rgb.r) * amount,
    g: rgb.g + (target - rgb.g) * amount,
    b: rgb.b + (target - rgb.b) * amount,
  };
};

export const WHITE: Rgb = { r: 255, g: 255, b: 255 };
/** The attendee paper, light theme. */
export const PAPER: Rgb = { r: 252, g: 250, b: 247 };

export interface ContrastCheck {
  /** Colour against the paper it sits on as text and borders. */
  onPaper: number;
  /** White button label on the colour. */
  asButton: number;
  passes: boolean;
  /** Nearest shade of the same hue that clears both, or null if it already does. */
  suggestion: string | null;
}

/**
 * Both jobs the primary has to do at once.
 *
 * A colour can be perfectly readable as a button and far too pale as a link,
 * so both are measured and a suggestion has to fix whichever failed without
 * breaking the other.
 */
export function checkColor(hex: string): ContrastCheck | null {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;

  const measure = (c: Rgb) => ({
    onPaper: contrast(c, PAPER),
    asButton: contrast(WHITE, c),
  });

  const base = measure(rgb);
  const ok = (m: { onPaper: number; asButton: number }) =>
    m.onPaper >= 4.5 && m.asButton >= 4.5;

  if (ok(base)) {
    return { ...base, passes: true, suggestion: null };
  }

  // Walk the same hue toward black, then toward white, and take the first
  // shade that satisfies both. Darkening almost always wins for brand colours,
  // which is why it is tried first.
  for (const toward of ["black", "white"] as const) {
    for (let step = 1; step <= 20; step += 1) {
      const candidate = shade(rgb, step * 0.05, toward);
      if (ok(measure(candidate))) {
        return { ...base, passes: false, suggestion: rgbToHex(candidate) };
      }
    }
  }
  return { ...base, passes: false, suggestion: null };
}

/** A darker step of the primary, used as the default secondary. */
export function deriveSecondary(primaryHex: string): string {
  const rgb = hexToRgb(primaryHex);
  if (!rgb) return "#0da08f";
  return rgbToHex(shade(rgb, 0.35, "black"));
}

/**
 * The celebration palette.
 *
 * Derived entirely from the event's own two colours plus two neutrals. The
 * previous version mixed brand tokens with three hardcoded hex values, so an
 * organizer whose palette clashed with mustard and faded red met them on the
 * highest-emotion screen in the flow with no way to change it.
 */
export function celebrationPalette(
  primary: string,
  secondary: string,
): string[] {
  const p = hexToRgb(primary) ?? { r: 54, g: 60, b: 131 };
  const s = hexToRgb(secondary) ?? { r: 13, g: 160, b: 143 };
  return [
    rgbToHex(p),
    rgbToHex(shade(p, 0.3, "white")),
    rgbToHex(s),
    rgbToHex(shade(s, 0.3, "white")),
    // Two neutrals from the brand paper, so the burst has air in it.
    "#fffefc",
    rgbToHex(shade(p, 0.72, "white")),
  ];
}

/**
 * The two dominant colours in an image, for "Extract from logo".
 *
 * Buckets pixels coarsely and ignores near-white and near-black, which are
 * background and outline in almost every logo.
 */
export async function extractLogoColors(src: string): Promise<string[]> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const size = 64;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve([]);
      ctx.drawImage(img, 0, 0, size, size);
      let data: Uint8ClampedArray;
      try {
        data = ctx.getImageData(0, 0, size, size).data;
      } catch {
        // A cross-origin logo taints the canvas; no palette is better than a
        // thrown error in the middle of the editor.
        return resolve([]);
      }

      const buckets = new Map<string, { count: number; rgb: Rgb }>();
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) continue;
        const rgb = { r: data[i], g: data[i + 1], b: data[i + 2] };
        const lum = luminance(rgb);
        if (lum > 0.88 || lum < 0.03) continue;
        const key = [rgb.r, rgb.g, rgb.b]
          .map((v) => Math.round(v / 24))
          .join(",");
        const existing = buckets.get(key);
        buckets.set(key, {
          count: (existing?.count ?? 0) + 1,
          rgb: existing?.rgb ?? rgb,
        });
      }

      resolve(
        [...buckets.values()]
          .sort((a, b) => b.count - a.count)
          .slice(0, 4)
          .map((entry) => rgbToHex(entry.rgb)),
      );
    };
    img.onerror = () => resolve([]);
    img.src = src;
  });
}

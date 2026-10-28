/**
 * Checks an uploaded event logo (FR-CUS-4).
 *
 * The client's design promises "PNG or SVG, up to 1MB", and the editor also
 * takes JPG. The browser's reported type and the file name are both chosen by
 * the sender, so the type is read from the file's own first bytes instead. An
 * SVG is text that can carry scripts, so it is also refused if it contains
 * anything active.
 */

export const MAX_LOGO_BYTES = 1024 * 1024;

export type LogoType = {
  mime: "image/png" | "image/jpeg" | "image/svg+xml";
  ext: "png" | "jpg" | "svg";
};

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG = [0xff, 0xd8, 0xff];

const startsWith = (bytes: Uint8Array, signature: number[]): boolean =>
  signature.every((byte, i) => bytes[i] === byte);

/** The logo type the bytes really are, or null when it is not one we accept. */
export function detectLogoType(bytes: Uint8Array): LogoType | null {
  if (startsWith(bytes, PNG)) return { mime: "image/png", ext: "png" };
  if (startsWith(bytes, JPEG)) return { mime: "image/jpeg", ext: "jpg" };

  const head = new TextDecoder().decode(bytes.slice(0, 2048)).trimStart();
  if (
    /^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!doctype[^>]*>\s*)?<svg[\s>]/i.test(
      head,
    )
  )
    return { mime: "image/svg+xml", ext: "svg" };
  return null;
}

/**
 * True when an SVG holds only drawing. Scripts, event handlers, embedded
 * documents and any link that leaves the file are refused, because the file is
 * served from a public address and opened by attendees' browsers.
 */
export function isSafeSvg(svg: string): boolean {
  const forbidden = [
    /<script/i,
    /<foreignObject/i,
    /<iframe|<embed|<object/i,
    /<!ENTITY/i,
    /\son[a-z]+\s*=/i,
    /javascript:/i,
  ];
  if (forbidden.some((pattern) => pattern.test(svg))) return false;

  // href is only allowed to point inside the file, as in a gradient reference.
  for (const match of svg.matchAll(
    /(?:xlink:)?href\s*=\s*["']([^"']*)["']/gi,
  )) {
    if (!match[1].trim().startsWith("#")) return false;
  }
  return true;
}

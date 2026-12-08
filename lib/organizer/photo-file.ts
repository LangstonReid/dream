/**
 * Checks an uploaded profile photo. The type the browser reports is chosen by
 * the sender, so the real type is read from the file's own first bytes, as the
 * event logo upload does. PNG, JPEG and WEBP are accepted. SVG is not: a photo
 * has no need for it, and an SVG is text that can carry script.
 */

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export type PhotoType = {
  mime: "image/png" | "image/jpeg" | "image/webp";
  ext: "png" | "jpg" | "webp";
};

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG = [0xff, 0xd8, 0xff];

const startsWith = (bytes: Uint8Array, signature: number[]): boolean =>
  signature.every((byte, i) => bytes[i] === byte);

const ascii = (bytes: Uint8Array, from: number, to: number): string =>
  String.fromCharCode(...bytes.slice(from, to));

/** The photo type the bytes really are, or null when it is not one we accept. */
export function detectPhotoType(bytes: Uint8Array): PhotoType | null {
  if (startsWith(bytes, PNG)) return { mime: "image/png", ext: "png" };
  if (startsWith(bytes, JPEG)) return { mime: "image/jpeg", ext: "jpg" };
  // WEBP is a RIFF file: "RIFF", four size bytes, then "WEBP".
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

/**
 * The storage path of a photo this app stored for this organizer, or null for
 * anything else (an older photo, another organizer's, an outside address).
 */
export function ownedPhotoPath(
  url: string | null | undefined,
  prefix: string,
): string | null {
  if (!url || !url.startsWith(prefix)) return null;
  const marker = "/cover-images/";
  const at = url.indexOf(marker);
  return at === -1 ? null : url.slice(at + marker.length);
}

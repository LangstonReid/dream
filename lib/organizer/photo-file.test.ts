import { describe, expect, it } from "vitest";

import { detectPhotoType, ownedPhotoPath } from "./photo-file";

const bytes = (...values: number[]) => new Uint8Array(values);
const text = (value: string) => new TextEncoder().encode(value);

describe("detectPhotoType", () => {
  it("recognises PNG, JPEG and WEBP by their bytes", () => {
    expect(
      detectPhotoType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)),
    )?.toEqual({ mime: "image/png", ext: "png" });
    expect(detectPhotoType(bytes(0xff, 0xd8, 0xff, 0xe0))).toEqual({
      mime: "image/jpeg",
      ext: "jpg",
    });
    expect(
      detectPhotoType(
        new Uint8Array([
          ...text("RIFF"),
          0,
          0,
          0,
          0,
          ...text("WEBP"),
          ...text("VP8 "),
        ]),
      ),
    ).toEqual({ mime: "image/webp", ext: "webp" });
  });

  it("refuses text, SVG, GIF and an empty file, whatever they claim to be", () => {
    expect(detectPhotoType(text("hello"))).toBeNull();
    expect(
      detectPhotoType(text('<svg xmlns="http://www.w3.org/2000/svg"/>')),
    ).toBeNull();
    expect(detectPhotoType(text("GIF89a"))).toBeNull();
    expect(detectPhotoType(new Uint8Array())).toBeNull();
  });

  it("does not take a RIFF file that is not WEBP (a WAV, say)", () => {
    const wav = new Uint8Array([...text("RIFF"), 0, 0, 0, 0, ...text("WAVE")]);
    expect(detectPhotoType(wav)).toBeNull();
  });
});

describe("ownedPhotoPath", () => {
  const prefix =
    "https://x.supabase.co/storage/v1/object/public/cover-images/profiles/u1/";

  it("gives the storage path of this organizer's own photo", () => {
    expect(ownedPhotoPath(`${prefix}abc.png`, prefix)).toBe(
      "profiles/u1/abc.png",
    );
  });

  it("gives nothing for any other address or nothing at all", () => {
    expect(
      ownedPhotoPath("https://lh3.googleusercontent.com/a.png", prefix),
    ).toBeNull();
    expect(ownedPhotoPath(null, prefix)).toBeNull();
    expect(
      ownedPhotoPath(
        "https://x.supabase.co/storage/v1/object/public/cover-images/profiles/u2/abc.png",
        prefix,
      ),
    ).toBeNull();
  });
});

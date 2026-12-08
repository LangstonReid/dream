import { describe, expect, it } from "vitest";

import { detectLogoType, isSafeSvg } from "./logo-file";

const bytes = (text: string) => new TextEncoder().encode(text);

describe("detectLogoType", () => {
  it("recognises PNG and JPEG by their first bytes", () => {
    const png = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0,
    ]);
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0]);
    expect(detectLogoType(png)?.ext).toBe("png");
    expect(detectLogoType(jpeg)?.ext).toBe("jpg");
  });

  it("recognises an SVG with or without an xml header", () => {
    expect(
      detectLogoType(bytes('<svg xmlns="http://www.w3.org/2000/svg"/>'))?.ext,
    ).toBe("svg");
    expect(
      detectLogoType(
        bytes('<?xml version="1.0"?>\n<svg viewBox="0 0 1 1"></svg>'),
      )?.ext,
    ).toBe("svg");
  });

  it("refuses everything else, whatever the file is called", () => {
    expect(
      detectLogoType(bytes("<html><script>alert(1)</script></html>")),
    ).toBeNull();
    expect(detectLogoType(bytes("GIF89a"))).toBeNull();
    expect(detectLogoType(new Uint8Array())).toBeNull();
  });
});

describe("isSafeSvg", () => {
  it("accepts plain drawing, including internal references", () => {
    expect(
      isSafeSvg(
        '<svg><defs><linearGradient id="g"/></defs><use href="#g"/><rect fill="url(#g)"/></svg>',
      ),
    ).toBe(true);
  });

  it("refuses scripts, handlers, embedded content and outside links", () => {
    expect(isSafeSvg("<svg><script>alert(1)</script></svg>")).toBe(false);
    expect(isSafeSvg('<svg onload="alert(1)"></svg>')).toBe(false);
    expect(isSafeSvg("<svg><foreignObject/></svg>")).toBe(false);
    expect(isSafeSvg('<svg><a href="javascript:alert(1)"/></svg>')).toBe(false);
    expect(
      isSafeSvg('<svg><image href="https://example.com/x.png"/></svg>'),
    ).toBe(false);
  });
});

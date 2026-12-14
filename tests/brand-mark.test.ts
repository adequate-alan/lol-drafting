import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BRAND_CHARCOAL, BRAND_CREAM, BRAND_CROSS, BRAND_GOLD, BRAND_STAR } from "@/lib/brand-mark";

// alan's Cross Stroke star is one artwork everywhere: header mark, favicon, Home Screen icons. Only the fills change.
const paths = (file: string) => [...readFileSync(file, "utf8").matchAll(/<path fill="([^"]+)" d="([^"]+)"/g)].map((m) => [m[1], m[2]]);

describe("brand mark", () => {
  for (const file of ["assets/app-icon.svg", "app/icon.svg"]) {
    it(`${file} draws the exact star: gold star, cream cross stroke, charcoal backing, nothing else`, () => {
      expect(paths(file)).toEqual([[BRAND_GOLD, BRAND_STAR], [BRAND_CREAM, BRAND_CROSS]]);
      const svg = readFileSync(file, "utf8");
      expect(svg).toContain(`fill="${BRAND_CHARCOAL}"`);
      expect(svg).toContain('transform="translate(15 16) scale(.76)"');
      expect(svg).not.toMatch(/<text|Gradient|filter|opacity/);
    });
  }
  it("keeps the geometry of the artwork from PR #279", () => {
    expect(BRAND_STAR.startsWith("M17 91C31 69 49 46 72 20")).toBe(true);
    expect(BRAND_CROSS.startsWith("M14 56C38 44 71 36 108 34")).toBe(true);
  });
});

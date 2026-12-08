import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Comp Library swaps count (alan, 2026-12-08, audit L3): the "3 swaps" text is faint at rest but never dimmed with
// opacity. At 45% opacity it fell below the 4.5:1 contrast floor for text (PRODUCT.md, WCAG 2.2 AA).
describe("swaps count", () => {
  const css = readFileSync("app/globals.css", "utf8");
  const rule = css.slice(css.indexOf("\n.lu-swaps {"), css.indexOf("}", css.indexOf("\n.lu-swaps {")));
  it("rests in the faint text colour at full opacity", () => {
    expect(rule).toContain("color: var(--text-faint)");
    expect(rule).not.toMatch(/opacity:\s*\.\d/);
  });
  it("is not dimmed by any other rule", () => {
    for (const r of css.split("}").filter((x) => /\.lu-swaps\b[^{]*\{/.test(x))) expect(r.split("{")[1]).not.toMatch(/opacity:\s*(0?\.\d+|0)\s*[;}]/);
  });
});

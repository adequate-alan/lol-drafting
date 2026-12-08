import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Phone tap targets (alan, 2026-12-08, audit M7): larger targets on touch screens only, each ending where the next
// control begins. Sizes and overlaps are measured in the browser (smoke "phone targets"); this guards the rules.
describe("phone tap targets", () => {
  const css = readFileSync("app/globals.css", "utf8");
  const start = css.indexOf("Phone tap targets (alan, 2026-12-08, audit M7)");
  const block = css.slice(css.indexOf("@media (pointer: coarse) {", start), css.indexOf("\n}\n", start));

  it("lives in a touch-only block, so desktop density is unchanged", () => {
    expect(start).toBeGreaterThan(0);
    expect(block.startsWith("@media (pointer: coarse) {")).toBe(true);
  });
  it("makes the whole header cell the sort target without unsticking the header", () => {
    expect(block).toContain('th > button.sort::after { content: ""; position: absolute; inset: 0; }');
    expect(block).not.toMatch(/\bth[^{]*\{[^}]*position: relative/);
  });
  it("grows lane lines by padding and drops their overlapping margin", () => {
    expect(block).toContain(".lane-read.pop-trigger { padding-block: 5px; }");
    expect(block).toContain(".lane-read.pop-trigger::after { content: none; }");
    expect(block).toContain(".lane-reads-more a { padding-block: 2px 8px; }");
  });
  it("gives search fields the touch height and the swaps count a margin inside its slot", () => {
    expect(block).toContain('.toolbar input[type="search"], .comp-filters input[type="search"] { height: 32px; }');
    expect(block).toContain('.lu-swaps::after { content: ""; position: absolute; inset: -6px -4px; }');
  });
});

// Pro Builds recorded-games strip (alan's motion brief, Dec 11, 2026, pattern 9): only a pick in the ordered strip marks a
// direction; the detail is the element that slides.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const src = readFileSync(new URL("../components/views/ProBuildsView.tsx", import.meta.url), "utf8");
const design = readFileSync(new URL("../DESIGN.md", import.meta.url), "utf8");

describe("games strip slide", () => {
  it("a pick marks the side it sits on, relative to the open game, before changing it", () => {
    expect(src).toMatch(/onClick=\{\(\) => \{ if \(i !== at\) slide\(i > at \? 1 : -1\); onPick\(x\.game\.id\); \}\}/);
  });
  it("the build detail is what slides, keyed on the open game", () => {
    expect(src).toMatch(/const slide = useDirectionalSwap\(detail, \[r\.key\]\)/);
    expect(src).toMatch(/<div ref=\{detail\} className="build-game-swap"><GameDetail/);
  });
  it("DESIGN.md names it and keeps filters, players, champions and tabs on the plain swap", () => {
    expect(design).toMatch(/\*\*Recorded games strip\*\*[^\n]*Filters, players, champions and tabs keep the plain swap/);
  });
});

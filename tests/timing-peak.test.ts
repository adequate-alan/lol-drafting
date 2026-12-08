import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { strongestPhases, strongestText } from "@/lib/timing-peak";

// Comp Check timing: only the strongest phase is emphasised (alan, 2026-12-08, audit T2).
describe("strongest phase", () => {
  it("marks the single highest phase", () => {
    expect(strongestPhases({ early: 2, mid: 4, late: 3 })).toEqual(["mid"]);
    expect(strongestPhases({ early: 5, mid: 4, late: 3 })).toEqual(["early"]);
  });
  it("marks both when two tie for the top, and none when all three are equal", () => {
    expect(strongestPhases({ early: 4, mid: 4, late: 2 })).toEqual(["early", "mid"]);
    expect(strongestPhases({ early: 1, mid: 3, late: 3 })).toEqual(["mid", "late"]);
    expect(strongestPhases({ early: 3, mid: 3, late: 3 })).toEqual([]);
  });
  it("is relative: a weak phase can be the strongest and the words say only that, with its value", () => {
    expect(strongestPhases({ early: 1, mid: 2, late: 1 })).toEqual(["mid"]);
    expect(strongestText({ early: 1, mid: 2, late: 1 })).toBe("Strongest phase for this composition: Mid (2 of 5).");
    expect(strongestText({ early: 4, mid: 4, late: 2 })).toBe("Strongest phases for this composition, tied: Early (4 of 5) and Mid (4 of 5).");
    expect(strongestText({ early: 3, mid: 3, late: 3 })).toBe("No phase is stronger than the others for this composition.");
  });
  it("the panel keeps every value and the sentence, says it without colour, and never prints the word peak", () => {
    const src = readFileSync("components/CompCheck.tsx", "utf8");
    const at = src.indexOf('className="cc-timing"');
    const block = src.slice(at, at + 900);
    expect(block).toMatch(/\{r\.timing!\[k\]\}\/5/);
    expect(block).toMatch(/sr-only">\{strongestText\(r\.timing\)\}/);
    expect(block).toMatch(/\{r\.timing\.text\}/);
    expect(block).not.toMatch(/>\s*·?\s*peak\s*</i);
    const css = readFileSync("app/globals.css", "utf8");
    expect(css).toMatch(/\.cc-phase\.peak \.cc-k, \.cc-phase\.peak \.cc-v \{[^}]*font-weight: var\(--w-strong\)/);
  });
  it("is display only: the model never imports it", () => {
    for (const f of ["lib/model-v2/plan.ts", "lib/model-v2/analyze.ts", "lib/recommend.ts", "lib/candidates.ts"]) expect(readFileSync(f, "utf8")).not.toMatch(/timing-peak/);
  });
});

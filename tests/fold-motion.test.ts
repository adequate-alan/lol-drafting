// Disclosure fold (alan's motion brief, Dec 11, 2026, pattern 12): closing folds, and a toggle mid-motion turns around
// from the height on screen in the time the remaining distance needs.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FOLD_MIN_MS, FOLD_MS, foldFrames, foldMs } from "@/lib/fold-motion";

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

describe("fold timing", () => {
  it("a full open or close takes the whole 180ms", () => {
    expect(foldMs(0, 300, 300)).toBe(FOLD_MS);
    expect(foldMs(300, 0, 300)).toBe(FOLD_MS);
  });
  it("turning around halfway takes half the time, never less than the floor", () => {
    expect(foldMs(150, 300, 300)).toBe(90);
    expect(foldMs(299, 300, 300)).toBe(FOLD_MIN_MS);
  });
  it("an empty body still gets the floor, not zero or NaN", () => {
    expect(foldMs(0, 0, 0)).toBe(FOLD_MIN_MS);
  });
});

describe("fold keyframes", () => {
  it("start from the height on screen and carry the top margin with the height", () => {
    const [a, b] = foldFrames(150, 0, 8, 300);
    expect(a).toMatchObject({ height: "150px", marginTop: "4px", overflow: "hidden" });
    expect(b).toMatchObject({ height: "0px", marginTop: "0px" });
  });
  it("an open ends at the full margin, so the body lands where it rests", () => {
    expect(foldFrames(0, 300, 12, 300)[1]).toMatchObject({ height: "300px", marginTop: "12px" });
  });
});

describe("Disclosure wiring", () => {
  const src = read("components/Disclosure.tsx");
  it("the summary click is handled (keys reach it as a click), and reduced motion skips the motion", () => {
    expect(src).toMatch(/<summary onClick=\{toggle\}>/);
    expect(src).toMatch(/prefers-reduced-motion: reduce/);
  });
  it("a reversal reads the height on screen rather than restarting from an end", () => {
    expect(src).toMatch(/slide\(el, el\.getBoundingClientRect\(\)\.height, el\.scrollHeight\)/);
    expect(src).toMatch(/slide\(el, el\.getBoundingClientRect\(\)\.height, 0,/);
  });
  it("the chevron turns back as the fold starts, not when it ends", () => {
    expect(read("app/globals.css")).toMatch(/\.disclosure\.closing > summary::before \{ transform: none; \}/);
  });
  it("DESIGN.md says closing folds for Draft Assistant and keeps the shared rule as written", () => {
    const d = read("DESIGN.md");
    expect(d).toMatch(/\*\*Disclosure fold\*\*/);
    expect(d).toMatch(/5\. \*\*Disclosure:\*\* a section the user opens grows from 0 to its height over 180ms/);
  });
});

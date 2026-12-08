import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sharedCaveats } from "@/components/LaneMatchups";

// Lane matchups under their slots (alan, 2026-12-08, audit M2): each read sits in its lane's column of the board, and
// a caveat is said once for the row only when it is true of all five lanes. Layout only: the reads come from
// laneMatchups unchanged (tests/lane-matchups.test.ts).
const ROLES = ["TOP", "JUNGLE", "MID", "BOT", "SUPPORT"] as const;
const reads = (stale: boolean[]) => stale.map((s, i) => ({ role: ROLES[i], stale: s }));
const all = (v: boolean) => Object.fromEntries(ROLES.map((r) => [r, v]));

describe("shared lane caveats", () => {
  it("merges a caveat only when all five lanes carry it", () => {
    expect(sharedCaveats(reads([true, true, true, true, true]), all(true))).toEqual({ stale: true, likely: true });
    expect(sharedCaveats(reads([true, true, false, true, true]), all(true))).toEqual({ stale: false, likely: true });
    expect(sharedCaveats(reads([true, true, true, true, true]), { ...all(true), MID: false })).toEqual({ stale: true, likely: false });
  });
  it("never merges with fewer than five lanes read, even when every read shares the caveat", () => {
    expect(sharedCaveats(reads([true, true, true, true]), all(true))).toEqual({ stale: false, likely: false });
    expect(sharedCaveats([], all(true))).toEqual({ stale: false, likely: false });
  });
});

describe("lane matchup layout", () => {
  const css = readFileSync("app/globals.css", "utf8");
  const tsx = readFileSync("components/LaneMatchups.tsx", "utf8");
  it("places each read in its own lane column on desktop and tablet", () => {
    expect(tsx).toMatch(/style=\{\{ gridColumn: LANE_COLUMN\[m\.role\] \}\}/);
    expect(css).toMatch(/\.lane-cells \{ display: grid; grid-template-columns: repeat\(5, minmax\(0, 1fr\)\); gap: var\(--s1\) var\(--s3\); \}/);
  });
  it("hides a lane's caveat only under the matching row-wide flag, and only above phone width", () => {
    const wide = css.slice(css.indexOf("audit M2"));
    expect(wide).toMatch(/@media \(min-width: 761px\) \{[\s\S]*\.lane-reads\.all-stale \.lane-cav\.stale, \.lane-reads\.all-likely \.lane-cav\.likely \{ display: none; \}/);
    expect(css).toMatch(/\n\.lane-shared \{ display: none; \}/); // phones keep every caveat on its lane, so no row note
  });
  it("keeps every caveat in the markup, so phones and the evidence card lose nothing", () => {
    expect(tsx).toContain("older patch</span>");
    expect(tsx).toContain("likely opponent</span>");
    expect(tsx).toContain("role not confirmed.");
  });
});

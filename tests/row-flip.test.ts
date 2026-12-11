// Animated sorting (alan's motion brief, 2026-12-11, pattern 10). Source-level checks; the rendered glide (rows on
// screen only, latest sort wins, filters never animate, focus and open rows kept) is measured in a browser.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const hook = read("components/useRowFlip.ts");

describe("row glide on a re-sort", () => {
  it("animates transform only, from the drawn position, and cancels an earlier glide first", () => {
    expect(hook).toMatch(/tr\.animate\(\[\{ transform: `translateY\(\$\{dy\}px\)` \}, \{ transform: "none" \}\]/);
    expect(hook).toMatch(/a\.id === "row-flip" && a\.cancel\(\)/);
    expect(hook).toMatch(/getBoundingClientRect\(\)\.top - base/);
    expect(hook).not.toMatch(/\b(height|width|top|left):\s/);
  });
  it("only a sort glides: the same rows must be shown, rows off screen are skipped, and it is capped", () => {
    expect(hook).toMatch(/keys\.some\(\(k\) => !s\.tops\.has\(k\)\)\) return;/);
    expect(hook).toMatch(/if \(r\.bottom < top \|\| r\.top > bottom\) continue;/);
    expect(hook).toMatch(/const MAX_ROWS = 60;/);
  });
  it("is off under reduced motion and never delays the sort", () => {
    expect(hook).toMatch(/reduced\(\)\) return;/);
    expect(hook).not.toMatch(/setTimeout|await|requestAnimationFrame/);
  });
  it("Champion Pool and Meta Pro Priority glide; the sort itself is unchanged", () => {
    const pool = read("components/views/PoolView.tsx"), pri = read("components/ProPriority.tsx");
    expect(pool).toMatch(/onClick=\{\(\) => \{ glide\(\); set\("sort", k === "tier" \? undefined : k\); \}\}/);
    expect(pool).toMatch(/data-row-key=\{key\}/);
    expect(pri).toMatch(/onClick=\{\(\) => \{ glide\(\); set\("sort", k === "presence" \? undefined : k\); \}\}/);
    expect(pri).toMatch(/data-row-key=\{k\}/);
    expect(pool).toMatch(/const rows = sortRows\(/);
    expect(pri).toMatch(/const rows = sortRows\(forRole\(b\.rows, role\), sort, tabRole\);/);
  });
});

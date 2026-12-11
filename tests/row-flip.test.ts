// Animated sorting (alan's motion brief, 2026-12-11, pattern 10; DESIGN.md "Sort-only row glide"). Source-level checks only: the rendered
// behaviour (a filter, search, tournament or patch mid-glide stops every glide; a second sort continues from the drawn
// position) is checked in a browser by scripts/smoke-row-glide.mjs, part of scripts/smoke-pages.mjs.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const hook = read("components/useRowFlip.ts");

describe("row glide on a re-sort", () => {
  it("is restrained: transform only, --dur-slide, few rows, a short distance", () => {
    expect(hook).toMatch(/const MAX_ROWS = 30, MAX_SHIFT = 96/);
    expect(hook).toMatch(/getPropertyValue\("--dur-slide"\)/);
    expect(hook).toMatch(/tr\.animate\(\[\{ transform: `translateY\(\$\{dy\}px\)` \}, \{ transform: "none" \}\]/);
    expect(hook).not.toMatch(/opacity|\b(height|width|left):\s/);
  });
  it("any change to the rows that is not a pure re-sort stops every running glide", () => {
    expect(hook).toMatch(/\}, \[order, rows, box\]\);/);
    expect(hook).toMatch(/if \(!s \|\| s\.order === order \|\| !same\(s\.rows, rows\) \|\| reduced\(\)\) \{ stop\(body\); return; \}/);
  });
  it("reads layout from offsetTop and a glide's own eased progress, never a moving row's box", () => {
    expect(hook).toMatch(/tr\.offsetTop \+ offsetOf\(tr\)/);
    expect(hook).toMatch(/getComputedTiming\(\)\.progress/);
    expect(hook).not.toMatch(/tr\.getBoundingClientRect/);
  });
  it("never delays the sort", () => {
    expect(hook).not.toMatch(/setTimeout|await|requestAnimationFrame/);
  });
  it("Champion Pool and Meta Pro Priority pass their sort and shown rows; the sort itself is unchanged", () => {
    const pool = read("components/views/PoolView.tsx"), pri = read("components/ProPriority.tsx");
    expect(pool).toMatch(/useRowFlip\(tableBox, sort, rows\.map\(\(r\) => r\.role \+ r\.id\)\.join\("\|"\)\)/);
    expect(pool).toMatch(/onClick=\{\(\) => \{ glide\(\); set\("sort", k === "tier" \? undefined : k\); \}\}/);
    expect(pri).toMatch(/onClick=\{\(\) => \{ glide\(\); set\("sort", k === "presence" \? undefined : k\); \}\}/);
    expect(pri).toMatch(/const rows = sortRows\(forRole\(b\.rows, role\), sort, tabRole\);/);
  });
  it("the rendered regression is part of the smoke run", () => {
    expect(read("scripts/smoke-pages.mjs")).toMatch(/await import\("\.\/smoke-row-glide\.mjs"\)/);
  });
  it("DESIGN.md names the sort-only glide as the one exception to instant tables, with its limits", () => {
    const design = read("DESIGN.md");
    expect(design).toMatch(/\*\*Sort-only row glide\*\*/);
    expect(design).toMatch(/up to 30 rows on screen glide at most 96px/);
    expect(design).toMatch(/stops every glide at once/);
    expect(design).toMatch(/Tables, sorts, filters and search results never fade/);
  });
});

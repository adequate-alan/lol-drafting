// The sliding selection covers every true tab strip (alan's motion brief, 2026-12-11). The rendered behaviour (each strip
// on each page selects at once, the copy lands, a mid-slide change continues from where the copy is drawn, arrow keys,
// reduced motion, desktop and 390px) is checked in a browser by scripts/smoke-tab-slide.mjs; these pin the wiring.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : /\.tsx$/.test(p) ? [p] : []; });

describe("sliding selection on true tabs", () => {
  it("every tablist uses a strip class the sliding layer moves", () => {
    const strip = /className=\{?["`](tabs|seg|drawer-tabs|role-tabs)\b/;
    for (const f of [...files("components"), ...files("app")]) {
      for (const line of read(f).split("\n").filter((l) => /role="tablist"/.test(l))) expect(line, f).toMatch(strip);
    }
  });
  it("the layer is mounted once, starts a running slide from the drawn copy, and moves no copy under reduced motion", () => {
    expect(read("app/(app)/layout.tsx")).toMatch(/<SlideSelection \/>/);
    const s = read("components/SlideSelection.tsx");
    expect(s).toMatch(/a slide still running starts from where its copy is now/);
    expect(s).toMatch(/if \(reduced\(\)\) return;/);
  });
  it("the copy waits for the clicked option to render, not for a frame count, and only the latest switch slides (alan, 2026-12-22)", () => {
    const s = read("components/SlideSelection.tsx");
    expect(s).toMatch(/!arrived\(s, now\)\) \{ if \(performance\.now\(\) < until\) waiting = requestAnimationFrame\(tick\); return; \}/);
    expect(s).toMatch(/cancelAnimationFrame\(waiting\);\n\s+\/\/ React commits/);
    expect(s).not.toMatch(/frames < \d+/);
  });
  it("a Pro Drafts tab tap is compared with the last tab tapped, not the one still on screen (alan, 2026-12-22)", () => {
    expect(read("components/views/ProDraftsView.tsx")).toMatch(/if \(\(asked\.current \?\? f\)\.tab === tab\) return;/);
  });
  it("the rendered checks run in the smoke script at desktop and phone width", () => {
    expect(read("scripts/smoke-pages.mjs")).toMatch(/for \(const w of \[1440, 390\]\) await tabSlideChecks\(page, base, check, "chromium", w\)/);
  });
});

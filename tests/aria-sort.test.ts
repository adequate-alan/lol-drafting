import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Sorted columns (alan, 2026-12-08, audit L2): aria-sort is only valid on a column header, so it sits on the <th>,
// never on the sort button inside it. On a button, screen readers ignore it and the sorted column goes unannounced.
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : p.endsWith(".tsx") ? [p] : []; });

describe("aria-sort", () => {
  const tags = [...files("components"), ...files("app")].flatMap((p) => [...readFileSync(p, "utf8").matchAll(/<([A-Za-z.]+)\b[^<]*?aria-sort=/g)].map((m) => `${p}: <${m[1]}>`));
  it("is used", () => expect(tags.length).toBeGreaterThan(1));
  it("sits on a column header, never on a button", () => {
    for (const t of tags) expect(t).toMatch(/<th>$/);
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// One-click lock (alan, 2026-12-08, audit H2): every candidate row shows its Lock all the time, on pointer and touch
// screens alike, and only the previewed row's Lock is gold.
describe("candidate list Lock button", () => {
  const css = readFileSync("app/globals.css", "utf8");
  const rules = css.split("}").filter((r) => r.includes(".fit-lock-btn"));

  it("is never hidden behind hover or a preview", () => {
    expect(rules.length).toBeGreaterThan(0);
    for (const r of rules) expect(r).not.toMatch(/visibility:\s*hidden|display:\s*none/);
  });

  it("is quiet at rest, so the previewed row holds the only gold Lock", () => {
    expect(css).toMatch(/\.fit-row:not\(\.previewed\) \.fit-lock-btn \{ background: transparent;/);
  });

  it("keeps a tall tap target on touch screens that stays clear of the chevron", () => {
    expect(css).toMatch(/\.fit-lock-btn::after \{ content: ""; position: absolute; inset: -10px -2px; \}/);
  });
});

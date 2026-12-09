import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Phone menu targets (alan, 2026-12-09): 44px rows in the phone menu only. Sizes are measured in the browser; this
// guards the rules and that the desktop row is untouched.
describe("phone menu targets", () => {
  const css = readFileSync("app/globals.css", "utf8");
  const start = css.indexOf("Phone menu touch targets (alan, 2026-12-09)");
  const phone = css.lastIndexOf("@media (max-width: 960px) {", start);

  it("lives in the phone shell block", () => {
    expect(start).toBeGreaterThan(0);
    expect(css.slice(phone, start)).not.toContain("\n}\n");
  });
  it("makes menu rows 44px and lets a tall menu scroll", () => {
    const block = css.slice(start, css.indexOf("\n}\n", start));
    expect(block).toContain(".nav-item, .theme-toggle { height: 44px; }");
    expect(block).toContain(".side-mascot { min-height: 44px; }");
    expect(block).toContain(".sidebar { overflow-y: auto; overscroll-behavior: contain; }");
    expect(block).toContain('.menu-btn::after { content: ""; position: absolute; inset: -6px; }');
  });
  it("keeps the desktop row at 28px", () => {
    expect(css.slice(0, phone)).toMatch(/\.nav-item \{\s*position: relative; display: flex; align-items: center; gap: var\(--s4\); height: 28px;/);
  });
});

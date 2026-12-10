import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Phone text fields never zoom the page (alan, 2026-12-10): iOS Safari zooms on a focused field under 16px.
// Computed sizes are measured in the browser; this guards the rule and that the viewport is never restricted.
describe("phone text fields: no Safari zoom", () => {
  const css = readFileSync("app/globals.css", "utf8");
  const start = css.indexOf("Phone text fields: no Safari zoom (alan, 2026-12-10");
  const block = css.slice(css.indexOf("@media (pointer: coarse) {", start));

  it("sets every touch text field to 16px in a touch-only block at the end of the stylesheet", () => {
    expect(start).toBeGreaterThan(0);
    expect(block).toContain('html input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), html select, html textarea { font-size: 16px; }');
    // the block is the last thing in the stylesheet, so no later rule sizes a field again
    expect(css.slice(css.indexOf("@media (pointer: coarse) {", start)).trimEnd().endsWith("}")).toBe(true);
    expect(css.slice(start).match(/@media/g)?.length).toBe(1);
  });
  it("only shrinks placeholders, never the field", () => {
    expect(block).toContain("html .draft-slot input::placeholder, html .enemy-add input::placeholder, html .ban-add input::placeholder { font-size: var(--fs-sm); }");
  });
  it("does not restrict zoom or the viewport", () => {
    const layout = readFileSync("app/layout.tsx", "utf8");
    expect(layout).not.toMatch(/maximum-scale|user-scalable|maximumScale|userScalable/);
    expect(css).not.toMatch(/touch-action:\s*(none|pan-x pan-y)\s*;[^}]*\}\s*$/);
  });
  it("keeps the champion, enemy and ban results above the keyboard", () => {
    for (const f of ["components/DraftRoom.tsx", "components/EnemyRoles.tsx", "components/Bans.tsx"]) {
      const src = readFileSync(f, "utf8");
      expect(src, f).toContain("useKeyboardRoom(input, ");
      expect(src, f).toContain("style={room === undefined ? undefined : { maxHeight: room }}");
    }
  });
});

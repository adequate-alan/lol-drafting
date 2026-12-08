import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Slot controls (alan, 2026-12-08, audit M1): Change and remove are visible without hover, and the keyboard removes a
// pick only from the slot's own button.
describe("locked slot controls", () => {
  const css = readFileSync("app/globals.css", "utf8");
  const room = readFileSync("components/DraftRoom.tsx", "utf8");

  it("never hides Change or remove until hover", () => {
    const rules = css.split("}").filter((r) => /\.slot-(change|remove)\b[^{]*\{/.test(r));
    expect(rules.length).toBeGreaterThan(0);
    for (const r of rules) expect(r).not.toMatch(/opacity:\s*0\b|visibility:\s*hidden/);
  });

  it("removes by key only when the slot's own button is the target", () => {
    expect(room).toMatch(/\(e\.key === "Delete" \|\| e\.key === "Backspace"\) && e\.target === e\.currentTarget/);
    // The picker's own rule is unchanged: an empty field while changing a pick.
    expect(room).toMatch(/editing && !text && \(e\.key === "Delete" \|\| e\.key === "Backspace"\)/);
  });

  it("gives enemy slots one corner control and keeps their role tag clear of it", () => {
    expect(room).toMatch(/\{!menu && <button type="button" className="slot-remove"/);
    expect(css).toMatch(/\.draft-slot\.enemy\.locked \.role-tag \{ box-sizing: border-box; padding-right: 58px; \}/);
    expect(css).toMatch(/\.draft-slot \.slot-change\.pop-trigger \{ position: absolute; \}/);
  });
});

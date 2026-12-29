import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Unconfirmed enemy role on phones (alan, 2026-12-08, audit L4): a "?" on the portrait and words in the name, never the
// border or surface treatment alone.
describe("phone enemy slots: unconfirmed role", () => {
  const room = readFileSync("components/DraftRoom.tsx", "utf8");
  const css = readFileSync("app/globals.css", "utf8");
  it("draws the mark only for an unconfirmed role and hides it from screen readers, which get words instead", () => {
    expect(room).toMatch(/\{provisional && <span className="slot-unsure" aria-hidden="true">\?<\/span>\}/);
    expect(room).toMatch(/\{provisional && <span className="slot-unsure-text">, \{unsureText\(role, tagNote\)\}<\/span>\}/);
    expect(room).toMatch(/role not confirmed/);
  });
  it("shows the mark and the spoken words where the role note has no room (to 1279px); wider screens keep the visible note", () => {
    expect(css).toMatch(/\.slot-unsure, \.slot-unsure-text \{ display: none; \}/);
    const at = css.indexOf(".slot-unsure, .slot-unsure-text { display: none; }");
    const block = css.slice(at, at + 900);
    expect(block).toMatch(/@media \(max-width: 1279px\)/);
    expect(block).toMatch(/\.slot-auto \{ display: none; \}/);
    expect(block).toMatch(/\.slot-unsure \{[^}]*display: grid/);
    expect(block).toMatch(/\.slot-unsure-text \{[^}]*clip-path: inset\(50%\)/);
  });
  it("gives an unconfirmed role a quieter surface without dashed lines", () => {
    expect(css).toMatch(/\.draft-slot\.enemy\.provisional:not\(\.editing\)\s*\{[^}]*background:\s*var\(--surface-sunken\)/);
    expect(css).not.toMatch(/:\s*[^;{}]*\bdashed\b[^;{}]*[;}]/);
  });
});

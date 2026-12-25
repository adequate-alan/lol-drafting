import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Pro Drafts speed (alan, 2026-12-08, audit H5): above phone width each game is its own grid with fixed columns, so
// games off screen skip layout and paint. Every game stays in the page (no windowing), and the table keeps its roles.
describe("Pro Drafts table layout", () => {
  const css = readFileSync("app/globals.css", "utf8");
  const view = readFileSync("components/views/ProDraftsView.tsx", "utf8");
  const block = css.slice(css.indexOf("/* Pro Drafts speed"), css.indexOf("/* Phones: a compact match view"));

  it("skips layout for games off screen on desktop as well as phones", () => {
    expect(block).toMatch(/@media \(min-width: 761px\)/);
    expect(block).toMatch(/tbody\.game-rows \{ content-visibility: auto; contain-intrinsic-size: auto \d+px; \}/);
    expect(css).toMatch(/@media \(max-width: 760px\) \{[^}]*\}\s*\.drafts-table tbody\.game-rows \{ content-visibility: auto;/);
  });

  it("gives the header and every game the same fixed columns", () => {
    expect(block).toMatch(/\.drafts-table > table > thead, \.drafts-table tbody\.game-rows \{ display: grid; grid-template-columns: var\(--drafts-game-col\) var\(--drafts-team-col\) repeat\(5, minmax\(150px, 1fr\)\); \}/);
  });

  it("never hides a game from the page: no windowing, paging or content-visibility: hidden", () => {
    expect(css).not.toMatch(/content-visibility:\s*hidden/);
    expect(view).toMatch(/\{games\.map\(/);
    expect(view).not.toMatch(/games\.slice\(/);
  });

  it("names the table's roles, since its display is no longer a table's", () => {
    for (const r of ['<table role="table">', '<thead role="rowgroup">', '<tbody role="rowgroup" className={`game-rows', '<tr role="row" key={d.id}', '<td role="cell" className="game-cell"', '<td role="cell" key={r} className="pick-cell">'])
      expect(view).toContain(r);
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Dotted runs (alan, 2026-12-08, audit M4): items joined by "·" never open a wrapped line with the separator. Every
// item carries its own dot in front and the run is shifted and clipped by one dot slot, so a dot at a line start is
// never painted. The old "item + item::before" rules painted the dot on whichever item followed, wrapped or not.
describe("dotted runs", () => {
  const css = readFileSync("app/globals.css", "utf8");
  const block = css.slice(css.indexOf("Dotted runs (alan, 2026-12-08"));

  it("has one shared rule that shifts and clips the run by exactly one dot slot", () => {
    expect(block).toMatch(/--dot-slot: calc\(\.2em \+ var\(--dot-gap\)\);/);
    expect(block).toMatch(/margin-left: calc\(-1 \* var\(--dot-slot\)\); clip-path: inset\(-6px -100vw -6px var\(--dot-slot\)\);/);
  });

  it("gives the dot a fixed width so the slot matches it", () => {
    expect(block).toMatch(/content: "·"; display: inline-block; width: \.2em; margin-right: var\(--dot-gap\);/);
  });

  it("covers every run that used to draw its dot on the following item", () => {
    for (const run of [".sig-line", ".pro-freshness", ".scout .scout-tags", ".shell-tags", ".shell-evidence", ".pn-meta"]) expect(block).toContain(run);
  });

  it("leaves no sibling-drawn dot behind for those runs", () => {
    for (const old of [".sig + .sig::before", ".pro-freshness > span + span::before", ".scout-tags span + span::before", ".shell-tag + .shell-tag::before", ".shell-evidence span + span::before", ".pn-meta > * + *::before"]) expect(css).not.toContain(old);
  });

  it("keeps phones stacking the data status without dots", () => {
    expect(block).toMatch(/@media \(max-width: 620px\) \{\s*\.pro-freshness \{ margin-left: 0; clip-path: none; \}\s*\.pro-freshness > span::before \{ content: none; \}/);
  });
});

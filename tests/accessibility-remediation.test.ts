import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Accessibility remediation (alan, 2027-01-02): names, contrast and target size were measured in the browser (axe on
// every page at six widths in both themes, plus hover / pressed / focus states). This guards the rules those
// measurements rest on, so a later edit cannot quietly undo them.
const css = readFileSync("app/globals.css", "utf8");

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? sources(p) : p.endsWith(".tsx") ? [p] : []; });
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lum = (c: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const ratio = (a: string, b: string) => { const x = lum(rgb(a)), y = lum(rgb(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const over = (fg: string, alpha: number, bg: string) => "#" + rgb(fg).map((v, i) => Math.round(v * alpha + rgb(bg)[i] * (1 - alpha)).toString(16).padStart(2, "0")).join("");

/** One theme block's tokens, with var() references to other tokens resolved. */
function tokens(block: string): (name: string) => string {
  const root = css.slice(css.indexOf(":root {"), css.indexOf("/* Light:"));
  const own = css.slice(css.indexOf(block), css.indexOf("\n}\n", css.indexOf(block)));
  const read = (src: string) => Object.fromEntries([...src.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
  const map: Record<string, string> = { ...read(root), ...read(own) };
  const get = (name: string): string => { const v = map[name]; const ref = v?.match(/^var\((--[a-z0-9-]+)\)$/); return ref ? get(ref[1]) : v; };
  return get;
}

describe("accessible names", () => {
  it("keeps the champion's name on the Gen.G road table's phone buttons instead of removing it", () => {
    expect(css).not.toMatch(/\.road-table \.cell-name \{[^}]*display: none/);
    expect(css).toContain(".road-table .cell-name { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }");
    // The hidden text is anchored inside its cell, so it cannot widen the scrolling table.
    expect(css).toContain(".road-table .cell-champ { position: relative; }");
  });
  it("names every champion button that shows only a portrait", () => {
    const bare: string[] = [];
    for (const file of [...sources("components"), ...sources("app")]) {
      for (const m of readFileSync(file, "utf8").matchAll(/<InteractiveChampion\b([^>]*)>\s*<ChampIcon\b[^>]*\/>\s*<\/InteractiveChampion>/g)) {
        if (!/\blabel=/.test(m[1])) bare.push(file);
      }
    }
    expect(bare).toEqual([]);
  });
  it("passes the label through as the button's accessible name", () => {
    expect(readFileSync("components/InteractiveChampion.tsx", "utf8")).toContain("aria-label={label}");
  });
});

describe("brand link and phone top bar", () => {
  const sidebar = readFileSync("components/Sidebar.tsx", "utf8");
  it("names the brand link by its visible words, with no label that leaves the tagline out", () => {
    const link = sidebar.slice(sidebar.indexOf('<Link href="/" className="brand"'), sidebar.indexOf("</Link>", sidebar.indexOf('<Link href="/" className="brand"')));
    expect(link).not.toContain("aria-label");
    expect(link).toContain('Draft Assistant{" "}<span className="brand-sub">League drafting tool</span>');
    expect(link).toContain('<BrandMark />'); // the mark stays decorative (aria-hidden in BrandMark)
    expect(sidebar).toMatch(/<svg className=\{className\} viewBox="9 7 109 109" aria-hidden="true">/);
  });
  it("puts the phone top bar in one banner landmark", () => {
    expect(sidebar).toContain('<header className="topbar">');
    expect(sidebar).not.toContain('<div className="topbar">');
    // One top-level header only: page headers live inside <main>, so they are not banners.
    expect(sidebar.match(/<header\b/g)).toHaveLength(1);
    expect(readFileSync("app/layout.tsx", "utf8")).not.toMatch(/<header\b|role="banner"/);
  });
});

describe.each([
  ["light", ':root, :root[data-theme="light"] {'],
  ["dark", ':root[data-theme="dark"] {'],
])("contrast tokens, %s theme", (theme, block) => {
  const t = tokens(block);
  // Dark's selected tint is a 12% gold wash: resolve it over the surface it sits on.
  const selected = (on: string) => (theme === "dark" ? over("#D2B983", 0.12, t(on)) : t("--accent-subtle"));

  it("quiet text holds 4.5:1 on the page, surfaces, hover and selected tints", () => {
    for (const bg of [t("--bg"), t("--surface"), t("--surface-raised"), t("--surface-subtle"), t("--surface-sunken"), t("--surface-hover"), t("--surface-pop"), t("--surface-pop-hover"), selected("--bg"), selected("--surface")]) {
      expect(ratio(t("--text-faint"), bg), `--text-faint on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("text on a pressed surface holds 4.5:1", () => {
    for (const press of [t("--surface-press"), t("--surface-pop-press")]) {
      for (const name of ["--press-faint", "--press-accent-text", "--press-logic", "--press-pro", "--press-caution", "--press-success", "--text-muted"]) {
        expect(ratio(t(name), press), `${name} on ${press}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
  it("a field's edge and the focus ring hold 3:1 against the page and the surface", () => {
    for (const bg of [t("--bg"), t("--surface")]) {
      expect(ratio(t("--control-border"), bg), `--control-border on ${bg}`).toBeGreaterThanOrEqual(3);
      expect(ratio(t("--focus"), bg), `--focus on ${bg}`).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("states and targets", () => {
  it("hands pressed rows the pressed text cuts wherever the pressed surface is applied", () => {
    const pressed = css.split("\n").filter((l) => /background: var\(--surface-press\)/.test(l) && !l.trim().startsWith("/*"));
    expect(pressed.length).toBeGreaterThanOrEqual(6);
    for (const line of pressed) expect(line).toContain("--text-faint: var(--press-faint);");
  });
  it("draws keyboard focus in the focus colour, never in the lighter gold", () => {
    const rules = css.split("\n").filter((l) => /:focus-visible[^{]*\{/.test(l) && /outline: \d/.test(l));
    expect(rules.length).toBeGreaterThan(5);
    for (const rule of rules) if (!rule.includes(".botnav-item")) expect(rule, rule.slice(0, 60)).not.toMatch(/outline: [^;]*var\(--accent\)/);
    expect(css).toContain("input:focus-visible { border-color: var(--focus);");
    expect(css).toContain(".select-trigger:focus-visible { border-color: var(--focus); }");
  });
  it("gives fields the 3:1 edge", () => {
    expect(css).toMatch(/input, select \{[^}]*border: 1px solid var\(--control-border\)/);
    expect(css).toMatch(/\.select-trigger \{[^}]*border: 1px solid var\(--control-border\)/);
    expect(css).toMatch(/\.check input \{[^}]*border: 1px solid var\(--control-border\)/);
  });
  it("keeps the 24px targets that were measured", () => {
    expect(css).toContain(".record-items > .pop-trigger, .record-items > a { padding-block: 5px; margin-block: -5px; }");
    expect(css).toMatch(/\.record-more \{[^}]*min-width: 24px; margin-block: -5px;[^}]*padding: 5px var\(--s2\)/);
    expect(css).toContain(".slot-remove { right: 1px; width: 24px; height: 24px; }");
    expect(css).toContain(".pattern > .row > .game-link { padding-top: 8px; margin-top: -8px; }");
    expect(css).toContain(".source-links:not(.game-panel-meta *) > a { padding-block: 5px; margin-block: -5px; }");
    expect(css).toMatch(/th button\.sort \{ all: unset; cursor: pointer; padding-block: 5px; \}/);
  });
  it("lets a keyboard reach the two tables that scroll sideways without a control inside", () => {
    expect(readFileSync("components/views/MetaView.tsx", "utf8")).toContain('className="table-wrap hub-events" role="region" aria-label="Tournaments" tabIndex={0}');
    expect(readFileSync("components/FinalsHub.tsx", "utf8")).toContain('className="table-wrap" role="region" aria-label="Blind and response by role" tabIndex={0}');
    expect(css).toContain(".table-wrap:focus-visible { outline: none; box-shadow: var(--focus-ring); }");
  });
});

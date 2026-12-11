// Interaction and motion audit (alan, 2026-10-12): the shared motion system and the fixes behind it. Browser-level
// checks of the same flows (lock keeps the room, drawer focus return, dropdown portals, arrow keys, phone sheet) run in
// scripts/smoke-pages.mjs against every deploy.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { markOwnQuery, ownQuery } from "@/lib/my-role";

const root = join(import.meta.dirname, "..");
const css = readFileSync(join(root, "app/globals.css"), "utf8");
const files = (dir: string): string[] => readdirSync(join(root, dir)).flatMap((f) => {
  const rel = join(dir, f);
  return statSync(join(root, rel)).isDirectory() ? files(rel) : [rel];
});
const tsx = files("components").filter((f) => f.endsWith(".tsx")).map((f) => [f, readFileSync(join(root, f), "utf8")] as const);
const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
const outsideReduced = css.slice(0, css.indexOf("@media (prefers-reduced-motion: reduce)"));

describe("shared motion system", () => {
  it("defines one set of durations within alan's ranges", () => {
    const ms = (t: string) => Number(css.match(new RegExp(`--dur-${t}: (\\d+)ms`))?.[1]);
    expect(ms("hover")).toBeGreaterThanOrEqual(80); expect(ms("hover")).toBeLessThanOrEqual(120);
    expect(ms("select")).toBeGreaterThanOrEqual(120); expect(ms("select")).toBeLessThanOrEqual(180);
    expect(ms("pop")).toBeGreaterThanOrEqual(120); expect(ms("pop")).toBeLessThanOrEqual(180);
    expect(ms("panel")).toBeGreaterThanOrEqual(180); expect(ms("panel")).toBeLessThanOrEqual(250);
    expect(ms("pop-out")).toBeLessThan(ms("pop"));
    expect(ms("panel-out")).toBeLessThan(ms("panel"));
  });

  it("uses tokens, not literal durations, for every transition and animation", () => {
    const literal = outsideReduced.split("\n").filter((l) => /(transition|animation)[^;{]*\d+m?s/.test(l) && !/^\s*--/.test(l) && !/visibility 0s/.test(l));
    expect(literal).toEqual([]);
    expect(tsx.filter(([, s]) => /transition:|animation:/.test(s)).map(([f]) => f)).toEqual([]);
  });

  it("switches theme with one crossfade, never a transition on every element", () => {
    const toggle = readFileSync(join(root, "components/ThemeToggle.tsx"), "utf8");
    expect(toggle).toMatch(/startViewTransition/);
    expect(toggle).toMatch(/prefers-reduced-motion/);
    const rule = css.match(/\.theme-switching \*[^{]*\{([^}]*)\}/)?.[1] ?? "";
    expect(rule.trim()).toBe("transition: none !important;");
    expect(css).toMatch(/\.theme-vt::view-transition-new\(root\)[^{]*\{[^}]*var\(--dur-theme\)/);
    expect(Number(css.match(/--dur-theme: (\d+)ms/)?.[1])).toBeLessThanOrEqual(250);
  });

  it("defines each keyframe once (reduced-motion overrides aside)", () => {
    const names = [...outsideReduced.matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1]);
    expect(names.length).toBe(new Set(names).size);
  });

  it("reduced motion removes movement but keeps fades, instead of a global kill", () => {
    expect(reduced).not.toMatch(/animation-duration: 1ms|transition-duration: 1ms/);
    for (const k of ["pop-in", "drawer-in", "sheet-in", "lock-in", "from-below", "from-above", "from-right", "from-left", "to-below", "to-above"]) {
      const body = reduced.match(new RegExp(`@keyframes ${k} \\{([^}]*\\})`))?.[1] ?? "";
      expect(body, k).toMatch(/opacity/);
      expect(body, k).not.toMatch(/transform/);
    }
    // JS scrolling follows the same preference
    expect(tsx.filter(([, s]) => /behavior: "smooth"/.test(s)).map(([f]) => f)).toEqual([]);
  });

  it("only a fresh lock animates its slot, and switching hover cards never re-runs the entrance", () => {
    expect(css).toMatch(/\.draft-slot\.locked\.fresh \.slot-icon \{ animation: lock-in/);
    expect(css).toMatch(/\.popover\.hovercard\.swap \{ animation: none; \}/);
  });
});

describe("visual stability", () => {
  it("the drawer body never scrolls sideways and the drawer exits before it unmounts", () => {
    expect(css).toMatch(/\.drawer-body \{[^}]*grid-template-columns: minmax\(0, 1fr\)/);
    // the exit is a Web Animation from the current frame (lib/panel-motion.ts); while it plays, taps pass through
    expect(css).toMatch(/\.drawer\.closing, \.drawer-scrim\.closing \{ pointer-events: none; \}/);
  });
  it("the drawer's per-patch table scrolls inside its own box, so wider fonts never push the sheet sideways", () => {
    const pro = tsx.find(([f]) => f.endsWith("drawer/ProTab.tsx"))![1];
    expect(pro).toMatch(/<div className="table-wrap flat">\s*<table className="mini">/);
  });
  it("wide screens reserve the scrollbar gutter so short and long pages line up", () => {
    expect(css).toMatch(/@media \(min-width: 961px\) \{ html \{ scrollbar-gutter: stable; \} \}/);
  });
  it("every dropdown menu is a fixed portal placed by the shared menuPlace", () => {
    const picker = tsx.find(([f]) => f.endsWith("PlayerPicker.tsx"))![1];
    expect(picker).toMatch(/createPortal\(/);
    expect(picker).toMatch(/menuPlace\(/);
    expect(css).not.toMatch(/\.player-menu \{[^}]*position: absolute/);
  });
  it("touch screens get larger hit areas without changing desktop density", () => {
    expect(css).toMatch(/@media \(pointer: coarse\) \{\s*\.seg a, \.seg button \{ height: 32px; \}/);
  });
});

describe("Draft Room keeps its state across its own URL updates", () => {
  it("recognises the query the room wrote, whatever the comma or colon encoding", () => {
    markOwnQuery("bot=caitlyn&vs=top%3Aaatrox%2Cmid%3Aahri");
    expect(ownQuery("bot=caitlyn&vs=top:aatrox,mid:ahri")).toBe(true);
    expect(ownQuery("vs=top:aatrox,mid:ahri&bot=caitlyn")).toBe(true);
    expect(ownQuery("bot=caitlyn&vs=top:aatrox")).toBe(false);
    markOwnQuery("");
    expect(ownQuery("")).toBe(true);
  });
});

// alan, 2026-12-08: reduced motion keeps the lock's fading ring (useful feedback) and drops only what moves.
describe("lock confirmation under reduced motion", () => {
  const reducedCss = readFileSync("app/globals.css", "utf8");
  const block = reducedCss.slice(reducedCss.lastIndexOf("@media (prefers-reduced-motion: reduce)"));
  it("keeps the slot ring and stops the shackle drop and pin settle", () => {
    expect(block).toMatch(/\.draft-slot\.fresh \.slot-lock-shackle, \.pin-btn\[data-just\] \.pin-icon\.on \{ animation: none; \}/);
    expect(block).not.toMatch(/\.draft-slot\.locked\.fresh[^{]*\{ animation: none/);
  });
  it("holds the mini ring at one offset instead of growing", () => {
    const ring = block.match(/@keyframes mini-ring \{(.*)\}\n/)?.[1] ?? "";
    expect(ring).toMatch(/outline-offset: 1px;.*outline-offset: 1px;/);
  });
});

describe("keyboard focus rings appear at once (alan, 2026-12-08)", () => {
  it("every box-shadow transition reads --t-ring, which a focused element sets to zero", () => {
    expect(css).toMatch(/--dur-instant: 0s;/);
    expect(css).toMatch(/:focus-visible \{ --t-ring: var\(--dur-instant\); \}/);
    const shadowTransitions = [...css.matchAll(/transition:[^;}]*box-shadow ([^,;}]+)/g)].map((m) => m[1].trim());
    expect(shadowTransitions.length).toBeGreaterThan(5);
    expect(shadowTransitions.filter((t) => t !== "var(--t-ring)")).toEqual([]);
  });
  it("a text field's border and glow arrive together", () => {
    expect(css).toMatch(/input:focus-visible, \.select-trigger:focus-visible, \.player-picker \.select-trigger:focus-within \{ transition-duration: var\(--dur-instant\); \}/);
  });
});

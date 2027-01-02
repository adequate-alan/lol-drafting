// The Jan 2, 2027 motion refinement (alan, "Refine motion across Draft Assistant"; DESIGN.md "Motion refinement"): the
// pure rules behind the lock-in handoff and the re-rank glide, and the source guarantees that keep them honest (state
// first, tokens only, transform and opacity, reduced motion, no scoring or data path, hover for hover-capable pointers).
// The rendered behaviour is checked by scripts/smoke-motion-refine.mjs.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { flightFrom, worthFlying } from "@/lib/pick-flight";
import { opponentDriven, reordered, MAX_ROWS, MAX_SHIFT } from "@/lib/list-glide";
import { EASE } from "@/lib/panel-motion";

const root = join(__dirname, "..");
const read = (f: string) => readFileSync(join(root, f), "utf8");
/** The code without its comments, for checks about what it does rather than what its notes say. */
const code = (f: string) => read(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const css = read("app/globals.css");
const reducedAt = css.indexOf("@media (prefers-reduced-motion: reduce)", css.indexOf(".theme-switching"));
const ms = (t: string) => Number(css.match(new RegExp(`--dur-${t}: (\\d+)ms`))?.[1]);

describe("timing tiers", () => {
  it("keeps the existing tokens inside the four tiers: press, state, panel and reorder, fast exit", () => {
    expect(ms("hover")).toBe(100);                                  // press and hover feedback: 80-120
    expect(ms("hover")).toBeGreaterThanOrEqual(80); expect(ms("hover")).toBeLessThanOrEqual(120);
    for (const t of ["select", "pop", "swap", "release"]) {         // micro and state changes: 120-180
      expect(ms(t)).toBeGreaterThanOrEqual(120); expect(ms(t)).toBeLessThanOrEqual(180);
    }
    for (const t of ["slide", "panel"]) {                           // panels and reorder: 180-240
      expect(ms(t)).toBeGreaterThanOrEqual(180); expect(ms(t)).toBeLessThanOrEqual(240);
    }
    expect(ms("pop-out")).toBeLessThan(ms("pop"));                  // exits are faster than arrivals
    expect(ms("panel-out")).toBeLessThan(ms("panel"));
  });
  it("gives scripts the stylesheet's three curves, with the same values as fallbacks", () => {
    expect(css).toMatch(/--ease-out: cubic-bezier\(\.16, 1, \.3, 1\)/);
    expect(css).toMatch(/--ease-in: cubic-bezier\(\.4, 0, 1, 1\)/);
    expect(css).toMatch(/--ease-move: cubic-bezier\(\.4, 0, \.2, 1\)/);
    expect(EASE["--ease-out"]).toBe("cubic-bezier(.16, 1, .3, 1)");
    expect(EASE["--ease-in"]).toBe("cubic-bezier(.4, 0, 1, 1)");
    expect(EASE["--ease-move"]).toBe("cubic-bezier(.4, 0, .2, 1)");
  });
  it("adds no overshoot curve, no animation library and no infinite animation", () => {
    const beziers = [...css.matchAll(/cubic-bezier\(([^)]+)\)/g)].map((m) => m[1].split(",").map(Number));
    expect(beziers.every(([, y1, , y2]) => y1 >= 0 && y1 <= 1 && y2 >= 0 && y2 <= 1)).toBe(true);
    expect(css).not.toMatch(/animation[^;{]*infinite/);
    const deps = Object.keys(JSON.parse(read("package.json")).dependencies);
    expect(deps.filter((d) => /motion|gsap|spring|anime|lottie|lenis/.test(d))).toEqual([]);
  });
});

describe("lock-in handoff (lib/pick-flight.ts)", () => {
  it("draws the slot-sized copy exactly over the row's portrait at the first frame", () => {
    expect(flightFrom({ left: 226, top: 408, width: 36, height: 36 }, { left: 301, top: 91, width: 60, height: 60 })).toBe("translate(-75px, 317px) scale(0.6)");
    expect(flightFrom({ left: 22, top: 380, width: 32, height: 32 }, { left: 13, top: 49, width: 26, height: 26 })).toBe("translate(9px, 331px) scale(1.231)");
  });
  it("only flies between two boxes that are on screen and apart", () => {
    const view = { width: 390, height: 780 }, slot = { left: 13, top: 49, width: 26, height: 26 };
    expect(worthFlying({ left: 22, top: 380, width: 32, height: 32 }, slot, view)).toBe(true);
    expect(worthFlying({ left: 22, top: -48, width: 32, height: 32 }, slot, view)).toBe(false);   // the row is scrolled away
    expect(worthFlying({ left: 22, top: 380, width: 32, height: 32 }, { ...slot, top: 900 }, view)).toBe(false); // the slot is
    expect(worthFlying({ left: 22, top: 380, width: 0, height: 0 }, slot, view)).toBe(false);     // nothing drawn
    expect(worthFlying({ left: 15, top: 52, width: 26, height: 26 }, slot, view)).toBe(false);     // already there
  });
  const src = read("lib/pick-flight.ts"), room = read("components/DraftRoom.tsx");
  it("decorates a lock that is already committed, from the row's own drawn portrait", () => {
    expect(room).toMatch(/look: portraitOf\(src\)[\s\S]{0,200}lock\(active, id\);/);      // measured and copied before the lock
    expect(room).toMatch(/useLayoutEffect\(\(\) => \{\s*const f = flight\.current;[\s\S]{0,700}flyPick\(f\.from, to, f\.look\);\s*\}, \[draft\]\);/);
    expect(src).toMatch(/if \(!r \|\| !r\.complete \|\| r\.naturalWidth === 0\) img\.remove\(\);/); // never an image that has not loaded
    expect(src).not.toMatch(/target\.cloneNode/);
  });
  it("is inert, hidden from assistive technology, transform only, on tokens, with no delay", () => {
    expect(src).toMatch(/ghost\.setAttribute\("aria-hidden", "true"\);\s*ghost\.inert = true;/);
    expect(src).toMatch(/ghost\.animate\(\[\{ transform: flightFrom\(from, to\) \}, \{ transform: "none" \}\], \{ duration: ms, easing: tokenEase\("--ease-move"\), id: FLIGHT_ID \}\)/);
    expect(src).toMatch(/const ms = tokenMs\("--dur-panel", 220\);/);
    expect(code("lib/pick-flight.ts")).not.toMatch(/delay|setTimeout|requestAnimationFrame/);
    expect(css).toMatch(/\.pick-flight \{ position: fixed; z-index: 33; margin: 0; pointer-events: none; transform-origin: 0 0;/);
  });
  it("stops for reduced motion, a newer lock, a moved destination, a resize and unmount", () => {
    expect(src).toMatch(/landNow\(\);\s*if \(!from \|\| !look \|\| !target \|\| reducedMotion\(\)/);
    expect(src).toMatch(/window\.addEventListener\("scroll", moved, \{ capture: true, passive: true \}\);/);
    expect(src).toMatch(/window\.addEventListener\("resize", end, \{ passive: true \}\);/);
    expect(src).toMatch(/mq\?\.addEventListener\?\.\("change", end\);/);
    expect(src).toMatch(/window\.removeEventListener\("scroll", moved, true\);/);
    expect(room).toMatch(/useEffect\(\(\) => landNow, \[\]\);/);
    expect(room).toMatch(/if \(!f \|\| !draft\[f\.role\]\) \{ landNow\(\); return; \}/);
  });
  it("measures the slot at rest: the in-place scale-in is cancelled for a flown lock, the ring and shackle are not", () => {
    expect(src).toMatch(/animationName === "lock-in"\) a\.cancel\(\)/);
    expect(src).not.toMatch(/lock-ring|mini-ring|lock-shut/);
    expect(css).toMatch(/\.draft-slot\.locked\.fresh \.slot-icon \{ animation: lock-in var\(--dur-slide\) var\(--ease-out\) both; \}/); // typed picks keep it
  });
});

describe("re-rank glide (lib/list-glide.ts)", () => {
  it("is a re-rank when surviving rows change order", () => {
    expect(reordered(["a", "b", "c"], ["b", "a", "c"])).toBe(true);
    expect(reordered(["a", "b", "c", "d"], ["a", "c", "b", "e"])).toBe(true);
  });
  it("is a re-rank when a new row out-ranks a surviving one", () => {
    expect(reordered(["a", "b", "c"], ["x", "a", "b"])).toBe(true);
    expect(reordered(["a", "b", "c"], ["a", "x", "b"])).toBe(true);
  });
  it("is not a re-rank when rows only leave, only join below, or nothing survives", () => {
    expect(reordered(["a", "b", "c"], ["a", "c"])).toBe(false);          // a ban or a taken champion
    expect(reordered(["a", "b", "c"], ["b", "c", "d"])).toBe(false);     // the top row left, the next one filled the end
    expect(reordered(["a", "b"], ["a", "b", "c"])).toBe(false);          // Show all
    expect(reordered(["a", "b"], ["x", "y"])).toBe(false);               // another role's rows
    expect(reordered(["a", "b"], ["a", "b"])).toBe(false);
    expect(reordered([], ["a"])).toBe(false);
  });
  it("glides only when the enemy's draft changed and nothing else did", () => {
    const scope = "JUNGLE|ranked|all|top|rumble,,,,|zed|16.20|";
    expect(opponentDriven({ scope, cause: "" }, { scope, cause: "malphite:TOP:likely" })).toBe(true);
    expect(opponentDriven({ scope, cause: "malphite:TOP:likely" }, { scope, cause: "malphite:TOP:confirmed" })).toBe(true); // a confirmed role re-ranks too
    expect(opponentDriven({ scope, cause: "x" }, { scope, cause: "x" })).toBe(false);                                       // nothing about the enemy changed
    expect(opponentDriven({ scope, cause: "" }, { scope: scope.replace("|zed|", "||"), cause: "" })).toBe(false);          // an unban
    expect(opponentDriven({ scope, cause: "" }, { scope: scope.replace("16.20", "16.18"), cause: "x" })).toBe(false);      // a patch switch, even with an enemy change
    expect(opponentDriven({ scope, cause: "" }, { scope: scope.replace("JUNGLE", "MID"), cause: "x" })).toBe(false);       // a role change
    expect(opponentDriven({ scope, cause: "" }, { scope: scope.replace("|top|", "|all|"), cause: "x" })).toBe(false);      // Show all
    expect(opponentDriven({ scope, cause: "" }, { scope: scope.replace("rumble,,,,", "rumble,vi,,,"), cause: "x" })).toBe(false); // my own pick (the role handoff)
  });
  const room = read("components/DraftRoom.tsx"), lib = read("lib/list-glide.ts"), cmp = read("components/ListGlide.tsx");
  it("scopes the list by role, view, filter, Show all, my picks, bans and patch; the cause is the enemy's draft", () => {
    expect(room).toMatch(/scope=\{\[active, listStarted \? "ranked" : "start", viewFilter, showAll \? "all" : "top", ROLES\.map\(\(r\) => dDraft\[r\] \?\? ""\)\.join\(","\), bans\.join\(","\), roomPatch \?\? "", chosenPatch \?\? ""\]\.join\("\|"\)\}/);
    expect(room).toMatch(/cause=\{dRead\.placements\.map\(/);
    expect(room).toMatch(/data-glide-key=\{c\.champion\}/);
    expect(room).toMatch(/<Fragment key=\{c\.champion\}>/); // the same row element survives a re-rank: stable keys, no remount
  });
  it("snapshots before React reorders, moves transform only on tokens, caps rows and distance, never under reduced motion", () => {
    expect(cmp).toMatch(/getSnapshotBeforeUpdate\(prev: Props\)[\s\S]{0,160}opponentDriven\(prev, this\.props\)/);
    expect(lib).toMatch(/el\.animate\(\[\{ transform: `translateY\(\$\{dy\}px\)` \}, \{ transform: "none" \}\], \{ duration: ms, easing, id: GLIDE_ID \}\)/);
    expect(lib).toMatch(/const ms = tokenMs\("--dur-slide", 180\), easing = tokenEase\("--ease-out"\);/);
    expect(MAX_ROWS).toBe(30); expect(MAX_SHIFT).toBe(96);
    expect(lib).toMatch(/if \(!box \|\| reducedMotion\(\)\) return null;/);
    expect(code("lib/list-glide.ts")).not.toMatch(/setTimeout|delay/);
    expect(lib).toMatch(/const start = rows\[0\]\?\.offsetTop \?\? 0;/); // measured from the first row: geometry above the list is not rank
  });
  it("never reads or writes a score, a label or the draft", () => {
    for (const f of ["lib/list-glide.ts", "components/ListGlide.tsx", "lib/pick-flight.ts"]) expect(code(f)).not.toMatch(/recommend|candidates|evaluate|counters|from "@\/lib\/(data|schema)"/);
  });
});

describe("loading and layout shift", () => {
  it("a waiting view says what is loading, as a status, and holds the footer out of the first screen", () => {
    for (const f of ["components/BuildsHome.tsx", "components/views/ProBuildsView.tsx"]) {
      expect(read(f)).toMatch(/<p className="small faint load-line" role="status" aria-busy="true">(Loading builds…|Opening the recorded build…)<\/p>/);
    }
    expect(read("components/views/PinnedPlayersView.tsx")).toMatch(/role="status" aria-busy="true">Loading recorded games…/);
    expect(css).toMatch(/\.load-line \{ min-height: 100vh; \}/);
    expect(css).toMatch(/\.main:has\(template\[data-dgst\]\) \{ min-height: 100vh; \}/);
  });
  it("has no spinner, skeleton or placeholder row", () => {
    expect(css).not.toMatch(/\.(skeleton|shimmer|spinner)\b/i);
    expect(css).toMatch(/\.arrive \{ animation: fade-in var\(--dur-swap\) var\(--ease-out\); \}/);
  });
});

describe("recorded game frame and Comp Check", () => {
  it("reuses the one sliding-selection layer for the recorded games strip", () => {
    const s = read("components/SlideSelection.tsx");
    expect(s).toMatch(/const STRIP = "\.tabs, \.seg, \.drawer-tabs, \.role-tabs, \.build-picks";/);
    expect(s).toMatch(/\.build-picks > \.build-pick/);
    expect(css).toMatch(/\.build-picks\.sw-run > \.sw-ind \{ z-index: 2; \}/);
  });
  it("lights only changed Comp Check cells, never dims a value, never the first pick", () => {
    const room = read("components/DraftRoom.tsx");
    expect(room).toMatch(/now\.forEach\(\(v, i\) => \{ if \(v !== was\[i\]\) light\(grid\.current!\.children\[i\], "gold"\); \}\);/);
    expect(room).not.toMatch(/opacity: 0\.25/);
    expect(room).toMatch(/was = shown\.current\?\.picks \? shown\.current\.values : undefined;/);
  });
});

describe("pointers", () => {
  const outside = css.slice(0, reducedAt);
  it("every :hover style is inside a hover-capable media query, so a tap leaves no hover behind", () => {
    // walk the stylesheet: a rule whose selector has :hover must sit inside @media (hover: hover)
    const bare: string[] = [];
    const stack: string[] = [];
    let prelude = "";
    const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
    for (const ch of text) {
      if (ch === "{") { stack.push(prelude.trim()); prelude = ""; }
      else if (ch === "}") { stack.pop(); prelude = ""; }
      else if (ch === ";") prelude = "";
      else prelude += ch;
      if (ch === "{") {
        const sel = stack[stack.length - 1];
        if (!sel.startsWith("@") && sel.includes(":hover") && !stack.some((p) => /hover:\s*hover/.test(p))) bare.push(sel);
      }
    }
    expect(bare).toEqual([]);
  });
  it("keeps press feedback for touch and keyboard, and focus rings instant", () => {
    expect(outside).toMatch(/--surface-press/);
    expect(css).toMatch(/:focus-visible \{ --t-ring: var\(--dur-instant\); \}/);
    expect(css).not.toMatch(/cursor: none|cursor: url/);
  });
  it("adds no scroll-linked motion", () => {
    expect(css).not.toMatch(/animation-timeline|scroll-timeline|view-timeline|scroll-snap-type: [xy] mandatory/);
    for (const f of ["lib/pick-flight.ts", "lib/list-glide.ts", "components/ListGlide.tsx"]) expect(code(f)).not.toMatch(/IntersectionObserver|wheel|preventDefault/);
  });
});

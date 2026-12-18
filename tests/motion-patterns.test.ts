// The ten motion patterns of alan's motion brief (Dec 18, 2026; DESIGN.md "Motion patterns"): the pure rules behind
// each one, and the source guarantees that keep them honest (state first, real success only, reduced motion, tokens).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BLOB_INNER, canWipe, farthestCorner, wipeFrames } from "@/lib/theme-wipe";
import { columns, digitsOf, offsetOf } from "@/lib/odometer";
import { decodeFrame, protectedMask } from "@/lib/text-decode";
import { axisOf, dropRole, slotAt, swipeStartOk, trayOffset, traySettles, EDGE, HOME_STRIP } from "@/lib/slot-gestures";
import { dropToast, pushToast, stackLayout, MAX_TOASTS, type Toast } from "@/lib/toast-stack";
import { depthOf, gameNo, seriesGames } from "@/lib/series-depth";
import { glideFrom } from "@/lib/collapse";
import type { ProDraft } from "@/lib/schema";

const root = join(__dirname, "..");
const read = (f: string) => readFileSync(join(root, f), "utf8");
const css = read("app/globals.css");
const reducedCss = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));

describe("1. theme wipe", () => {
  it("covers the farthest corner from the toggle", () => {
    expect(farthestCorner(100, 878, 1440, 900)).toBeCloseTo(Math.hypot(1340, 878));
    const f = wipeFrames(100, 878, 1440, 900);
    const end = parseFloat(f.maskSize[1]);
    expect((end / 2) * BLOB_INNER).toBeGreaterThanOrEqual(farthestCorner(100, 878, 1440, 900));
    expect(f.maskSize[0]).toBe("0px 0px");
  });
  it("keeps the blob centred on the toggle at both ends", () => {
    const f = wipeFrames(100, 878, 1440, 900);
    const [x0, y0] = f.maskPosition[0].split(" ").map(parseFloat), [x1, y1] = f.maskPosition[1].split(" ").map(parseFloat);
    const end = parseFloat(f.maskSize[1]);
    expect([x0, y0]).toEqual([100, 878]);
    expect(Math.abs(x1 + end / 2 - 100)).toBeLessThanOrEqual(1);
    expect(Math.abs(y1 + end / 2 - 878)).toBeLessThanOrEqual(1);
  });
  it("needs View Transitions and masks, else the crossfade stays", () => {
    expect(canWipe(undefined)).toBe(false);
    expect(canWipe({ documentElement: {} } as unknown as Document)).toBe(false);
  });
  it("applies the newest choice at once mid-switch: reverses a moving wipe, otherwise cancels and settles", () => {
    const t = read("components/ThemeToggle.tsx");
    // the newest press is applied before anything else happens to the transition in flight
    expect(t).toMatch(/if \(vtNow\) \{\s*owner\.current = mine;\s*apply\(\);/);
    expect(t).toMatch(/Number\(running\.currentTime \?\? 0\) > 0\) \{\s*running\.reverse\(\);/);
    expect(t).toMatch(/\} else \{\s*vtNow\.skipTransition\?\.\(\);/);
    // a cancelled transition's late update writes the newest choice, never its own stale target
    expect(t).toMatch(/const t = want\.current \?\? target;\s*root\.classList\.add\("theme-switching"\);\s*root\.dataset\.theme = t;/);
    expect(t).toMatch(/pseudoElement: "::view-transition-new\(root\)"/);
    expect(t).toMatch(/tokenMs\("--dur-wipe"/);
    expect(t).toMatch(/prefers-reduced-motion/);
    expect(css).toMatch(/\.theme-wipe::view-transition-new\(root\) \{ animation: none; mask-image: var\(--wipe-mask\)/);
    expect(read("app/layout.tsx")).not.toMatch(/theme-wipe/);
  });
});

describe("2. odometer", () => {
  it("splits a count into digits and keys columns from the right", () => {
    expect(digitsOf(10)).toEqual([1, 0]);
    expect(columns(5).map((c) => c.key)).toEqual(["p0"]);
    expect(columns(10).map((c) => c.key)).toEqual(["p1", "p0"]);
    expect(offsetOf(3)).toBe(-3);
  });
  it("draws digits with CSS content, keeps the number for readers, and every digit has a place", () => {
    const o = read("components/Odometer.tsx");
    expect(o).toMatch(/<span className="sr-only">\{value\}<\/span>/);
    expect(o).toMatch(/aria-hidden="true"/);
    expect(css).toMatch(/\.odo-strip > span::before \{ content: attr\(data-n\); \}/);
    for (let d = 1; d <= 9; d++) expect(css).toContain(`.odo-strip[data-d="${d}"] { transform: translateY(-${d * 10}%); }`);
    expect(o).toMatch(/was === undefined \|\| reduced/); // never on first paint; reduced motion: final digit
    expect(o).toMatch(/getComputedStyle\(el\)\.transform/); // retargets from the offset on screen
  });
  it("replaced the tick on the room's and the bans' counts", () => {
    expect(read("components/DraftRoom.tsx")).toMatch(/<Odometer value=\{lockedCount\} \/>\/5 locked/);
    expect(read("components/Bans.tsx")).toMatch(/<Odometer value=\{bans\.length\} \/>/);
  });
});

describe("3. text decode", () => {
  it("never scrambles champion names, digits, spaces or punctuation", () => {
    const text = "Lee Sin starts · 2 fights";
    const keep = protectedMask(text, ["Lee Sin", "Sin"]);
    const f = decodeFrame(text, 0, keep);
    expect(f.slice(0, 7)).toBe("Lee Sin");
    expect(f[14]).toBe(" ");
    expect(f).toContain("·");
    expect(f).toContain("2");
    expect(f).not.toBe(text);
  });
  it("only protects whole names", () => {
    expect(protectedMask("Vision", ["Vi"]).slice(0, 2)).toEqual([false, false]);
  });
  it("resolves left to right and ends on the text", () => {
    const text = "Skirmish front to back", keep = protectedMask(text);
    const half = decodeFrame(text, 0.6, keep);
    expect(half.slice(0, 4)).toBe("Skir");
    expect(decodeFrame(text, 1, keep)).toBe(text);
    expect(decodeFrame(text, 0.5, keep)).toBe(decodeFrame(text, 0.5, keep)); // deterministic
  });
  it("runs only on the lock that completes my team, keeps the real text in the page, none under reduced motion", () => {
    const room = read("components/DraftRoom.tsx");
    expect(room).toMatch(/if \(id && !draft\[role\] && ROLES\.every\(\(r\) => r === role \|\| draft\[r\]\)\) setReveal/);
    expect(room.match(/setReveal\(/g)?.length).toBe(1);
    const d = read("components/DecodeText.tsx");
    expect(d).toMatch(/<span className="decode-text">\{text\}<\/span>/);
    expect(d).toMatch(/className="decode-mask" aria-hidden="true"/);
    expect(d).toMatch(/prefers-reduced-motion/);
    expect(css).toMatch(/\.decode\.running \.decode-text \{ color: transparent; \}/);
  });
});

describe("4. drag lift and 7. swipe actions", () => {
  const slots = [{ role: "JUNGLE", rect: { left: 0, top: 0, right: 100, bottom: 50 } }, { role: "MID", rect: { left: 110, top: 0, right: 210, bottom: 50 } }];
  it("finds the slot under the pointer and drops only onto another slot", () => {
    expect(slotAt(150, 20, slots)).toBe("MID");
    expect(slotAt(400, 20, slots)).toBeUndefined();
    expect(dropRole("JUNGLE", "MID")).toBe("MID");
    expect(dropRole("JUNGLE", "JUNGLE")).toBeUndefined();
    expect(dropRole("JUNGLE", undefined)).toBeUndefined();
  });
  it("drags enemy slots only, as the role menu's confirm, never by touch", () => {
    const room = read("components/DraftRoom.tsx"), g = read("components/useSlotGestures.ts");
    expect(room).toMatch(/useEnemyDrag\(enemySlots, \(from, to\) => \{\s*const id = enemy\[ROLES\.indexOf\(from\)\];\s*if \(id\) setEnemyRole\(id, \{ kind: "confirm", role: to \}\);/);
    expect(room).toMatch(/<div className="draft-slots" ref=\{enemySlots\}>/);
    expect(g).toMatch(/e\.pointerType === "touch" \|\| s\) return;/);
    expect(g).toMatch(/e\.key === "Escape" && s\?\.live/);
  });
  it("leaves screen edges and the Home Screen strip to the system", () => {
    expect(swipeStartOk(EDGE - 1, 200, 390, 844)).toBe(false);
    expect(swipeStartOk(390 - EDGE + 1, 200, 390, 844)).toBe(false);
    expect(swipeStartOk(200, 844 - HOME_STRIP + 1, 390, 844)).toBe(false);
    expect(swipeStartOk(200, 200, 390, 844)).toBe(true);
  });
  it("lets vertical scrolling win", () => {
    expect(axisOf(4, 3)).toBeUndefined();
    expect(axisOf(-14, 12)).toBe("y");
    expect(axisOf(-20, 5)).toBe("x");
    expect(axisOf(2, 30)).toBe("y");
  });
  it("tracks the finger and snaps open or closed", () => {
    expect(trayOffset(-100, 300, false)).toBe(200);
    expect(trayOffset(-400, 300, false)).toBe(0);
    expect(trayOffset(50, 300, true)).toBe(50);
    expect(traySettles(100, 300, 0)).toBe("open");
    expect(traySettles(250, 300, 0)).toBe("closed");
    expect(traySettles(250, 300, -0.5)).toBe("open");
    expect(traySettles(50, 300, 0.5)).toBe("closed");
    // A fast nudge with little travel is not a flick: 30px of a 358px row snaps back, 90px opens.
    expect(traySettles(328, 358, -0.7)).toBe("closed");
    expect(traySettles(268, 358, -0.7)).toBe("open");
    expect(traySettles(20, 358, 0.7)).toBe("open");
  });
  it("never removes by a swipe: Remove is a button in the tray", () => {
    const g = read("components/useSlotGestures.ts");
    expect(g).not.toMatch(/\block\(|onLock|onRemove|removeBan/);
    expect(read("components/DraftRoom.tsx")).toMatch(/className="btn sm tray-act tray-remove" onClick=\{onRemove\}/);
    expect(css).toMatch(/\.draft-slots\.fits \.draft-slot\.locked \{ touch-action: pan-y; \}/);
  });
});

describe("5. fan-out", () => {
  it("reserves the fanned width and moves portraits by transform only", () => {
    expect(css).toMatch(/\.fan \{[^}]*width: calc\(5 \* var\(--icon-xs\) \+ 4 \* 3px\)/);
    expect(css).toMatch(/\.fan\.open \.fan-pick \{ transform: translateX\(calc\(var\(--i\) \* \(var\(--icon-xs\) \+ 3px\)\)\); transition: transform var\(--dur-select\)/);
    const f = read("components/FanStack.tsx");
    expect(f).toMatch(/aria-expanded=\{open\}/);
    expect(f).toMatch(/aria-label=\{`\$\{label\}: \$\{who\}`\}/);
  });
});

describe("6. toast stack", () => {
  const t = (id: number, key: string, tone: Toast["tone"] = "info"): Toast => ({ id, key, tone, text: key, ttl: 1000 });
  it("one message per key, newest last, errors kept past the cap", () => {
    let l: Toast[] = [];
    l = pushToast(l, t(1, "copy", "error"));
    for (let i = 2; i < 10; i++) l = pushToast(l, t(i, `k${i}`));
    expect(l.length).toBe(MAX_TOASTS);
    expect(l.some((x) => x.tone === "error")).toBe(true);
    l = pushToast(l, t(20, "k9"));
    expect(l.filter((x) => x.key === "k9").length).toBe(1);
    expect(l.at(-1)!.id).toBe(20);
    expect(dropToast(l, "k9").some((x) => x.key === "k9")).toBe(false);
  });
  it("stacks compact, spreads to read, hides past three", () => {
    const compact = stackLayout([40, 40, 40, 40], false);
    expect(compact.at(-1)).toEqual({ y: -0, scale: 1, opacity: 1, hidden: false });
    expect(compact[0].hidden).toBe(true);
    expect(compact[2].y).toBe(-8);
    const spread = stackLayout([40, 50, 40], true);
    expect(spread.map((x) => x.y)).toEqual([-102, -46, -0]);
  });
  it("pauses while read, ties undo to its window, and is no live region", () => {
    const c = read("components/Toasts.tsx"), room = read("components/DraftRoom.tsx");
    expect(c).toMatch(/if \(held\) return;/);
    expect(c).not.toMatch(/aria-live|role="status"|role="alert"/);
    expect(room).toMatch(/useEffect\(\(\) => \{ if \(!live\) dropT\("undo"\); \}, \[live, dropT\]\);/);
    expect(room).toMatch(/if \(!removal \|\| held\) return;/);
    expect(css).toMatch(/bottom: calc\(var\(--botnav-h, env\(safe-area-inset-bottom, 0px\)\) \+ var\(--s4\)\)/);
  });
});

describe("8. checkmark draw", () => {
  it("only after the clipboard accepted the link", () => {
    const c = read("components/CopyLink.tsx");
    expect(c).toMatch(/try \{ await navigator\.clipboard\.writeText\(href\(\)\); ok = true; \} catch \{ ok = false; \}/);
    expect(c).toMatch(/\{state === "copied" && <CheckDraw size=\{13\} \/>\}/);
    expect(read("components/DraftRoom.tsx")).toMatch(/ok\s*\? \{ key: "copy", tone: "success", text: "Draft link copied", ttl: HOLD_MS, check: true \}\s*: \{ key: "copy", tone: "error"/);
    expect(reducedCss).toMatch(/\.cd-ring, \.cd-tick \{ animation: none; \}/);
  });
});

describe("9. carousel depth", () => {
  const d = (id: string, seriesGame: string, team = "Gen.G", opponent = "Bilibili Gaming", tournament = "Worlds 2026 Main Event") =>
    ({ id, seriesGame, team, opponent, tournament, sources: [], picks: {} }) as unknown as ProDraft;
  it("lists the series in game order, one record per game, none for a single game", () => {
    const all = [d("a3", "Finals G3"), d("a1", "Finals G1"), d("b1", "Finals G1", "Bilibili Gaming", "Gen.G"), d("a2", "Finals G2"), d("x", "Semifinals G1", "Gen.G", "T1")];
    const s = seriesGames(all, all[0]);
    expect(s.map((x) => x.id)).toEqual(["a1", "a2", "a3"]);
    expect(gameNo(all[0])).toBe(3);
    expect(seriesGames(all, all[4])).toEqual([]);
  });
  it("puts the open game forward and recedes the rest without fading text", () => {
    expect(depthOf(0).transform).toBe("none");
    expect(depthOf(-2).transform).toMatch(/scale\(\.95\)/);
    expect(css).not.toMatch(/\.depth-card[^{]*\{[^}]*opacity/);
    expect(read("components/views/ProDraftsView.tsx")).not.toMatch(/setInterval|autoplay/i);
  });
});

describe("10. delete collapse", () => {
  it("glides each item from where it was drawn", () => {
    expect(glideFrom({ left: 100, top: 10 }, { left: 40, top: 10 })).toEqual({ dx: 60, dy: 0 });
  });
  it("only for a ban removed in its row; role slots never collapse", () => {
    const b = read("components/Bans.tsx");
    expect(b.match(/noteLeaving\(/g)?.length).toBe(2); // the × and Backspace
    expect(read("lib/collapse.ts")).toMatch(/reduced\(\)\) return undefined/);
    expect(read("components/DraftRoom.tsx")).not.toMatch(/collapse\(/);
  });
});

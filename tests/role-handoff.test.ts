// Draft Room role handoff (alan, 2026-12-11). Pure rules and the animation helper against a stand-in element; the
// rendered behaviour (quick locks, a tab mid-handoff, Undo, the last pick, focus, reduced motion, phones) is checked in
// a browser by scripts/smoke-role-handoff.mjs.
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HANDOFF_ID, HANDOFF_WINDOW_MS, handoffDir, handoffPanel, isHandoff, settlePanel } from "@/lib/role-handoff";

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

type Anim = { id: string; playState: string; cancel: () => void; keyframes: Keyframe[]; opts: KeyframeAnimationOptions };
function fakeEl(drawn = { opacity: "1", transform: "none" }) {
  const anims: Anim[] = [];
  const el = {
    drawn,
    anims,
    getAnimations: () => anims.filter((a) => a.playState !== "idle"),
    animate(keyframes: Keyframe[], opts: KeyframeAnimationOptions) {
      const a: Anim = { id: "", playState: "running", cancel() { a.playState = "idle"; }, keyframes, opts };
      anims.push(a);
      return a;
    },
  };
  return el;
}
let reduce = false;
beforeEach(() => {
  reduce = false;
  vi.stubGlobal("matchMedia", () => ({ matches: reduce }));
  vi.stubGlobal("document", { documentElement: {} });
  vi.stubGlobal("getComputedStyle", (el: { drawn?: { opacity: string; transform: string } }) => ({
    getPropertyValue: () => "", opacity: el.drawn?.opacity ?? "1", transform: el.drawn?.transform ?? "none",
  }));
});
afterEach(() => vi.unstubAllGlobals());

describe("which role changes are a handoff", () => {
  it("only a recent lock whose room moved to a different open role", () => {
    const ask = { from: "TOP" as const, at: 1000 };
    expect(isHandoff(ask, "JUNGLE", 1100)).toBe(true);
    expect(isHandoff(ask, "TOP", 1100)).toBe(false); // the room did not move
    expect(isHandoff(ask, undefined, 1100)).toBe(false); // the last pick: nothing to move to
    expect(isHandoff(undefined, "JUNGLE", 1100)).toBe(false); // a tab, Undo or Restore
    expect(isHandoff(ask, "JUNGLE", 1000 + HANDOFF_WINDOW_MS + 1)).toBe(false); // stale ask never animates late
  });
  it("direction follows the draft order", () => {
    expect(handoffDir("TOP", "JUNGLE")).toBe(1);
    expect(handoffDir("SUPPORT", "BOT")).toBe(-1);
    expect(handoffDir("MID", "TOP")).toBe(-1);
  });
});

describe("the incoming panel", () => {
  it("arrives with transform and opacity only, within 160-220ms", () => {
    const el = fakeEl();
    handoffPanel(el as unknown as HTMLElement, 1);
    const a = el.anims[0];
    expect(a.id).toBe(HANDOFF_ID);
    expect(a.keyframes[0]).toEqual({ opacity: "0.35", transform: "translateX(12px)" });
    expect(a.keyframes[1]).toEqual({ opacity: "1", transform: "none" });
    expect(Object.keys(a.keyframes[0]).sort()).toEqual(["opacity", "transform"]);
    expect(Number(a.opts.duration)).toBeGreaterThanOrEqual(160);
    expect(Number(a.opts.duration)).toBeLessThanOrEqual(220);
    expect(a.opts.fill).toBeUndefined(); // nothing held after it ends
  });
  it("a second handoff mid-flight continues from the drawn frame, never from the first frame", () => {
    const el = fakeEl();
    handoffPanel(el as unknown as HTMLElement, 1);
    el.drawn = { opacity: "0.8", transform: "matrix(1, 0, 0, 1, 3, 0)" };
    handoffPanel(el as unknown as HTMLElement, -1);
    expect(el.anims[0].playState).toBe("idle");
    expect(el.anims[1].keyframes[0]).toEqual({ opacity: "0.8", transform: "matrix(1, 0, 0, 1, 3, 0)" });
  });
  it("a tab, Undo or Restore mid-handoff settles from the drawn frame; with no handoff running it does nothing", () => {
    const idle = fakeEl();
    expect(settlePanel(idle as unknown as HTMLElement)).toBeUndefined();
    expect(idle.anims).toHaveLength(0);
    const el = fakeEl();
    handoffPanel(el as unknown as HTMLElement, 1);
    el.drawn = { opacity: "0.6", transform: "matrix(1, 0, 0, 1, 5, 0)" };
    settlePanel(el as unknown as HTMLElement);
    expect(el.anims[1].keyframes).toEqual([{ opacity: "0.6", transform: "matrix(1, 0, 0, 1, 5, 0)" }, { opacity: "1", transform: "none" }]);
  });
  it("reduced motion is instant and cancels a running handoff", () => {
    const el = fakeEl();
    handoffPanel(el as unknown as HTMLElement, 1);
    reduce = true;
    expect(handoffPanel(el as unknown as HTMLElement, 1)).toBeUndefined();
    expect(el.anims[0].playState).toBe("idle");
    expect(el.anims).toHaveLength(1);
  });
});

describe("wiring in the Draft Room", () => {
  const room = read("components/DraftRoom.tsx");
  it("asks only when the locked role is the one being picked, before the commit", () => {
    expect(room).toMatch(/if \(id && role === active\) \{ handoff\.current = \{ from: role, at: Date\.now\(\) \}; slideFromActive\(roleTabs\.current\); \}\s*update\(next\);/);
  });
  it("decides in a layout effect on the active role, and settles any other change", () => {
    expect(room).toMatch(/if \(isHandoff\(ask, active, Date\.now\(\)\)\) handoffPanel\(listPanel\.current, handoffDir\(ask\.from, active!\)\);\s*else settlePanel\(listPanel\.current\);\s*\}, \[active\]\);/);
  });
  it("focus still moves without scrolling", () => {
    expect(room).toMatch(/target\.focus\(\{ preventScroll: true \}\)/);
  });
});

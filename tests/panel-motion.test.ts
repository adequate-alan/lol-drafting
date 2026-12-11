// Interruptible champion drawer (alan's motion brief, 2026-12-11, pattern 12: latest input wins). Source-level checks
// here; the rendered behaviour (re-open during the exit, taps through a leaving scrim) is measured in a browser and
// recorded in the PR.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const drawer = read("components/ChampionDrawer.tsx");
const motion = read("lib/panel-motion.ts");
const css = read("app/globals.css");

describe("champion drawer exit is interruptible", () => {
  it("a new open request while the exit plays cancels the close, the same champion included", () => {
    expect(drawer).toMatch(/const request = opened \?\? target;/);
    expect(drawer).toMatch(/if \(closing && changed\) setClosing\(false\);/);
    // the old rule only reopened for a different champion or role
    expect(drawer).not.toMatch(/useEffect\(\(\) => setClosing\(false\), \[id, target\.role\]\)/);
  });
  it("every page that runs a drawer passes its own open request", () => {
    expect(read("components/ChampionInteraction.tsx")).toMatch(/<ChampionDrawer [^>]*opened=\{drawer\}/);
    expect(read("components/DraftRoom.tsx")).toMatch(/<ChampionDrawer [^>]*opened=\{drawer\}/);
    const comps = read("components/views/CompsView.tsx");
    expect(comps).toMatch(/opened=\{free\}/);
    expect(comps).toMatch(/opened=\{open\}/);
  });
  it("the exit and the turn-back start from the frame on screen, transform and opacity only", () => {
    expect(motion).toMatch(/const from = frameOf\(el\);\s*el\.getAnimations\(\)\.forEach\(\(a\) => a\.cancel\(\)\);/);
    expect(motion).not.toMatch(/\b(width|height|top|left):/);
    expect(motion).toMatch(/reduced\(\) \? "none"/);
    expect(motion).toMatch(/tokenMs\("--dur-panel-out", 160\)/);
    expect(motion).toMatch(/tokenMs\("--dur-pop", 140\)/);
  });
  it("no CSS exit class is left to restart the entrance or swallow a tap", () => {
    expect(css).not.toMatch(/\.drawer\.closing \{[^}]*animation/);
    expect(css).not.toMatch(/\.drawer-scrim\.closing \{[^}]*animation/);
    expect(css).not.toMatch(/@keyframes drawer-out/);
  });
});

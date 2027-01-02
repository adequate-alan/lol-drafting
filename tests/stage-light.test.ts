// Stage light (alan, Jan 2, 2027; DESIGN.md "Stage light"): the pure rules behind "light marks what a pick changed",
// and the source guarantees that keep it honest (no new score, text never masked, inert layers, reduced motion).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { materialChange, newlyIn } from "@/lib/stage-light";

const root = join(__dirname, "..");
const read = (f: string) => readFileSync(join(root, f), "utf8");
const css = read("app/globals.css");
const at = css.indexOf("/* ---------- Stage light"), end = css.indexOf("/* Reduced motion: nothing slides", at);
const stage = css.slice(at, end), reducedCss = css.slice(end);

describe("what an enemy pick materially changed", () => {
  it("is nothing when the leader and the top three are as they were", () => {
    expect(materialChange(["a", "b", "c", "d", "e"], ["a", "b", "c", "e", "d"])).toEqual({ first: undefined, risen: [] });
    expect(materialChange(["a", "b", "c"], ["a", "c", "b"])).toEqual({ first: undefined, risen: [] }); // a shuffle inside the top three keeps its members
  });
  it("names a new leader", () => {
    expect(materialChange(["a", "b", "c", "d"], ["b", "a", "c", "d"])).toEqual({ first: "b", risen: [] });
  });
  it("names rows that entered the top three, including one new to the list, and never the leader twice", () => {
    expect(materialChange(["a", "b", "c", "d"], ["a", "d", "b", "c"])).toEqual({ first: undefined, risen: ["d"] });
    expect(materialChange(["a", "b", "c", "d"], ["d", "x", "a", "b"])).toEqual({ first: "d", risen: ["x"] });
    // the enemy took the leader: the next row leads and the fourth joins the top three
    expect(materialChange(["a", "b", "c", "d"], ["b", "c", "d"])).toEqual({ first: "b", risen: ["d"] });
  });
  it("never fires from or into an empty list", () => {
    expect(materialChange([], ["a"])).toEqual({ risen: [] });
    expect(materialChange(["a"], [])).toEqual({ risen: [] });
  });
  it("finds only the findings that became exploitable", () => {
    expect(newlyIn(["x"], ["x", "y"])).toEqual(["y"]);
    expect(newlyIn(["x", "y"], ["x"])).toEqual([]);
  });
});

describe("source guarantees", () => {
  const lib = read("lib/stage-light.ts"), room = read("components/DraftRoom.tsx"), cc = read("components/CompCheck.tsx"), glide = read("components/ListGlide.tsx");
  it("computes no score: it imports nothing from the recommendation, evaluation or plan code", () => {
    expect(lib).not.toMatch(/from "\.\/(recommend|evaluate|model-v2|counters|comp-summary)/);
    expect(lib.match(/^import .*$/gm)).toEqual(['import { tokenMs } from "./panel-motion";']);
  });
  it("lights the list only for an opponent-driven change of order", () => {
    expect(glide).toMatch(/if \(!opponentDriven\(prev, this\.props\) \|\| prev\.order === this\.props\.order\) return;/);
  });
  it("lights a weak point only when the enemy changed, my picks did not, and the read's own tag became exploited", () => {
    expect(cc).toMatch(/if \(!was \|\| was\.mine !== mine \|\| was\.vs === vs\) return;/);
    expect(cc).toMatch(/all\.filter\(\(w\) => w\.exposure === "exploited"\)/);
  });
  it("every light layer is inert and hidden from assistive technology, and the change is announced in words", () => {
    expect(lib).toMatch(/glow\.setAttribute\("aria-hidden", "true"\)/);
    expect(room).toMatch(/<span className="slot-light" aria-hidden="true" \/>/);
    expect(room.match(/className="stage-sweep" aria-hidden="true"/g)?.length).toBe(2);
    expect(room).toMatch(/<span className="sr-only" role="status">\{stageNote\}<\/span>/);
    for (const sel of [".board .draft-slot::before {", ".board .slot-light {", ".stage-sweep {", ".stage-light {"]) {
      const rule = stage.slice(stage.indexOf(`\n${sel}`));
      expect(rule.slice(0, rule.indexOf("}"))).toMatch(/pointer-events: none/);
    }
  });
  it("animates opacity and transform only, with tokens, and never loops", () => {
    const frames = [...stage.matchAll(/@keyframes (stage-[a-z]+) \{(.*)\}$/gm)];
    expect(frames.map((m) => m[1]).sort()).toEqual(["stage-rule", "stage-sheen", "stage-strike", "stage-sweep"]);
    for (const m of frames) expect(m[2].replace(/(from|to|\d+%(, \d+%)?) \{|\}/g, "").split(";").map((d) => d.split(":")[0].trim()).filter(Boolean).every((p) => p === "opacity" || p === "transform")).toBe(true);
    expect(stage).not.toMatch(/infinite|animation-delay|\d+ms|[\d.]+s\b/);
    expect(stage).not.toMatch(/blur\(|backdrop-filter|filter:/);
  });
  it("completion plays once per completing lock and ends when a role reopens", () => {
    expect(room).toMatch(/const completing = reveal > swept && !open\.length;/);
    expect(room).toMatch(/if \(open\.length\) \{ setSwept\(reveal\); return; \}/);
  });
  it("reduced motion removes everything that travels and keeps the fades", () => {
    expect(reducedCss).toMatch(/\.board \.slot-light::after, \.stage-sweep \{ display: none; \}/);
    expect(reducedCss).toMatch(/\.board \.team-row\.ally\.completing > \.draft-slots::after, \.cc-headline\.final\.drawing::after \{ animation: none; \}/);
    expect(lib).not.toMatch(/reducedMotion/); // the wash is an opacity fade in place: it stays
  });
});

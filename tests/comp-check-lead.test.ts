import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Comp Check leads at 5/5 (alan, 2026-12-08, audit H1): a layout change only. The same sections, in two groups that
// flow as one column in the rail.
describe("Comp Check leads when all five roles are locked", () => {
  const css = readFileSync("app/globals.css", "utf8");
  const cc = readFileSync("components/CompCheck.tsx", "utf8");
  const room = readFileSync("components/DraftRoom.tsx", "utf8");

  it("is driven by the open roles alone, and goes back when one reopens", () => {
    expect(room).toMatch(/className=\{open\.length \? "draft-layout" : "draft-layout complete"\}/);
    expect(room).toMatch(/<CompCheck lead=\{!open\.length\}/);
    expect(room).toMatch(/<Disclosure key=\{open\.length \? "folded" : "open"\} open=\{!open\.length\} section lazy summary="Similar pro drafts"/);
  });

  it("keeps the rail as it was: the two groups are display: contents unless Comp Check leads on a wide screen", () => {
    expect(css).toMatch(/\.cc-col \{ display: contents; \}/);
    const wide = css.slice(css.indexOf(".cc-col { display: contents; }"), css.indexOf(".cc-head { display: flex;"));
    expect(wide).toMatch(/@media \(min-width: 1181px\)/);
    expect(wide).toMatch(/\.draft-layout\.complete > \.draft-main \{ display: none; \}/);
    expect(wide).toMatch(/\.comp-check\.lead > \.cc-col \{ display: grid;/);
  });

  it("moves sections without dropping any", () => {
    const read = cc.slice(cc.indexOf('className="cc-col cc-col-read"'), cc.indexOf('className="cc-col cc-col-data"'));
    const data = cc.slice(cc.indexOf('className="cc-col cc-col-data"'));
    for (const t of ['<div className="cc-label">Plan</div>', '<div className="cc-label">Weak points</div>', "should bring</div>"]) expect(read).toContain(t);
    for (const t of ["{grid?.(siege, disengage)}", '<div className="cc-label">Timing</div>', "<summary>Full analysis</summary>", "{children}"]) expect(data).toContain(t);
  });
});

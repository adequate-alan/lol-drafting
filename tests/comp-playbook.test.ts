// Comp Check "how to play it" lines and Similar pro drafts' team marks and match line (alan, 2026-12-11). Every line
// is built from the plan read's own rules and the kits; these tests pin that it says no more than they do.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getDraftData } from "@/lib/data";
import type { Draft } from "@/lib/model-v2/analyze";
import { convertKits } from "@/lib/model-v2/kits";
import { analyzePlan } from "@/lib/model-v2/plan";
import { PLAY_AROUND, timingLine } from "@/lib/model-v2/playbook";
import { matchWhy, similarProDrafts } from "@/lib/suggest";
import { teamMarkKey } from "@/components/TeamLogo";

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const data = getDraftData();
const kits = convertKits(data.champions);
const plan = (d: Draft, vs: string[] = []) => analyzePlan(d, kits, vs);
const dive: Draft = { TOP: "rumble", JUNGLE: "jarvan-iv", MID: "akali", SUPPORT: "alistar" };

describe("Comp Check: who starts and who follows", () => {
  it("Rumble / Jarvan IV / Akali / Alistar: both kit starters named together, never an invented order", () => {
    // Jarvan IV and Alistar are both "primary" starters that reach the backline; nothing in the kits ranks one first.
    expect(plan(dive).play.fight).toBe("Go in together: Jarvan IV or Alistar starts; Akali and the other follow.");
  });
  it("one starter reads as the starter; the dive line replaces the dive win condition, not the plan", () => {
    const p = plan({ TOP: "ornn", JUNGLE: "qiyana", MID: "akali", BOT: "corki", SUPPORT: "nautilus" });
    expect(p.play.fight).toBe("Go in together: Nautilus starts; Qiyana and Akali follow.");
    expect(read("components/CompCheck.tsx")).toMatch(/p\.winCondition && !\(p\.plan\?\.identity === "dive" && p\.play\.fight\)/);
  });
  it("no line for plans played by their win condition, an empty board, one pick, or a pick without a kit", () => {
    expect(plan({}).play).toEqual({ fight: null, watch: null, timing: null });
    expect(plan({ TOP: "rumble" }).play).toEqual({ fight: null, watch: null, timing: null });
    expect(plan({ ...dive, BOT: "no-such-champion" }).play.fight).toBeNull();
    const poke = plan({ TOP: "jayce", JUNGLE: "nidalee", MID: "xerath", BOT: "ezreal", SUPPORT: "karma" });
    if (poke.plan?.identity === "poke") expect(poke.play.fight).toBeNull();
  });
  it("reads no enemy pick", () => {
    expect(plan(dive, ["ornn", "sejuani"]).play).toEqual(plan(dive).play);
  });
});

describe("Comp Check: the weakness and how to play around it", () => {
  it("the dive shell's kept weakness gets its advice; accepted tradeoffs get none", () => {
    const p = plan(dive);
    expect(p.play.watch).toEqual({ id: "low-tank-damage", label: "Little tank damage", text: PLAY_AROUND["low-tank-damage"] });
    expect(PLAY_AROUND["low-tank-damage"]).toMatch(/avoid long, drawn-out fights into tanky frontlines/);
    expect(p.accepted.map((w) => w.id)).toContain("short-range"); // accepted for a dive: no advice line
    expect(read("components/CompCheck.tsx")).toMatch(/w\.tier !== "accepted" && PLAY_AROUND\[w\.id\]/);
  });
  it("every advice key is a real Comp Check rule id", () => {
    const rules = read("lib/model-v2/analyze.ts");
    for (const id of Object.keys(PLAY_AROUND)) expect(rules, id).toContain(`"${id}"`);
  });
});

describe("Comp Check: when to force fights", () => {
  it("the dive shell peaks at two to three items and is soft late", () => {
    expect(plan(dive).timing).toMatchObject({ early: 4, mid: 5, late: 3 });
    expect(plan(dive).play.timing).toBe("Push your advantage at two to three items; avoid dragging fights out late.");
  });
  it("only what the curve supports", () => {
    expect(timingLine({ early: 3, mid: 3, late: 3 })).toBeNull(); // no spike
    expect(timingLine({ early: 2, mid: 4, late: 4 })).toBe("Push your advantage from two to three items on; play safe until then.");
    expect(timingLine({ early: 3, mid: 5, late: 4 })).toBe("Push your advantage at two to three items; play safe until then.");
    expect(timingLine({ early: 4, mid: 5, late: 4 })).toBe("Push your advantage at two to three items.");
    expect(timingLine({ early: 5, mid: 3, late: 5 })).toBeNull(); // two peaks apart: no single window to name
    // A "Falls off late" weakness already says it: the timing line does not repeat it.
    expect(timingLine({ early: 4, mid: 5, late: 3 }, ["falls-off"])).toBe("Push your advantage at two to three items.");
    expect(timingLine(null)).toBeNull();
  });
});

describe("Comp Check: no repeated backline bullets, raw values labelled", () => {
  const cc = read("components/CompCheck.tsx");
  it("covered jobs fold into one line; the missing ones keep theirs; who covers each is under Full analysis", () => {
    expect(cc).toMatch(/Covers all \$\{p\.plan\.jobs\.length\}/);
    expect(cc).toMatch(/p\.plan\.jobs\.filter\(\(j\) => !j\.met\)\.map/);
    expect(cc).toMatch(/\{p\.plan\.label\} jobs<\/div>/);
  });
  it("the headline does not list the missing jobs the list shows right below", () => {
    const early = plan({ TOP: "rumble", JUNGLE: "jarvan-iv" });
    if (/The plan still needs/.test(early.headline)) expect(early.lead).not.toMatch(/The plan still needs/);
    expect(cc).toMatch(/\{p\.plan \? p\.lead : p\.headline\}/);
  });
  it("grid values say their scale or that they are team totals, and AD / AP are shares", () => {
    const room = read("components/DraftRoom.tsx");
    expect(room).toMatch(/label: "Frontline", value: picks \? `\$\{m\.frontline\.best\}\/3`/);
    expect(room).toMatch(/label: "Peel", value: picks \? `\$\{m\.peel\.total\} total`/);
    expect(room).toMatch(/`\$\{Math\.round\(share \* 100\)\}% \/ \$\{Math\.round\(\(1 - share\) \* 100\)\}%`/);
  });
  it("the theoretical supports line needs a locked bot to name", () => {
    expect(cc).toMatch(/fix\?\.restricted && draft\.BOT && fix\.theoretical/);
  });
  it("the play lines are built only inside the Comp Check read, never by scoring", () => {
    const files = ["lib/recommend.ts", "lib/evaluate.ts", "lib/model-v2/analyze.ts", "lib/suggest.ts"];
    for (const f of files) expect(read(f), f).not.toMatch(/playbook/);
  });
});

describe("Similar pro drafts: why the row matched", () => {
  it("states only the counts the comparison already made", () => {
    expect(matchWhy(3, 3, 4)).toBe("3/4 same-role picks");
    expect(matchWhy(1, 1, 2)).toBe("1/2 same-role pick");
    expect(matchWhy(2, 3, 5)).toBe("2/5 same-role picks · 1 in another role");
    expect(matchWhy(0, 1, 3)).toBe("1 in another role");
  });
  it("the counts are the ones that ordered the rows, and the order is unchanged", () => {
    const rows = similarProDrafts(dive, data.proDrafts);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(r.of).toBe(4);
      expect(r.sameRole).toBe((["TOP", "JUNGLE", "MID", "SUPPORT"] as const).filter((k) => r.draft.picks[k] === dive[k]).length);
    }
    for (let i = 1; i < rows.length; i++) expect(rows[i - 1].sameRole * 10 + rows[i - 1].anyRole).toBeGreaterThanOrEqual(rows[i].sameRole * 10 + rows[i].anyRole);
  });
});

describe("Similar pro drafts: team marks", () => {
  // Full coverage of every team id is in tests/team-marks.test.ts.
  it("exact ids and listed archive aliases only, never a partial or fuzzy match", () => {
    expect(teamMarkKey("Gen.G")).toBe("Gen.G");
    expect(teamMarkKey("Bilibili Gaming")).toBe("Bilibili Gaming");
    expect(teamMarkKey("HLE")).toBe("HLE");
    for (const t of ["BLG", "GEN", "gen.g", "Hanwha Life", "Liquid", ""]) expect(teamMarkKey(t), t).toBeUndefined();
  });
  it("the row's own team, left of its full name; never the opponent; decorative with a text-only fallback", () => {
    const room = read("components/DraftRoom.tsx");
    expect(room).toMatch(/<span className="team-name-cell"><TeamMark team=\{d\.team\} reserve=\{[^}]+\}\s*\/>\{teamName\(d\.team\)\}<\/span>/);
    expect(room).not.toMatch(/TeamMark team=\{d\.opponent\}/);
    const logo = read("components/TeamLogo.tsx");
    expect(logo).toMatch(/alt="" draggable=\{false\}/);
    expect(logo).toMatch(/onError=\{\(\) => setFailed\(true\)\}/);
    expect(logo).toMatch(/if \(!mark \|\| failed\) return reserve \?/);
  });
});

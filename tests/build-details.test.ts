import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BuildOverview, RunePage, SkillGrid, SkillNotes, SkillSummaryLine } from "@/components/BuildParts";
import { buildRows, counted, keyItems, type BuildRow } from "@/lib/pro-builds";
import type { PatchAssets, ProBuild, ProGame } from "@/lib/schema";

// One recorded game's build (alan, 2026-12-25). The drawn geometry is measured in scripts/smoke-build-details.mjs.
const read = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const data = read("data/pro-builds.json") as { builds: ProBuild[]; games: ProGame[] };
const drafts = read("data/pro-games.json").games as ProGame[];
const assets = read("data/build-assets.json").patches as Record<string, PatchAssets>;
const rows = buildRows(data.builds, [...drafts, ...data.games], assets);
const canyon = rows.find((r) => r.game.id === 83725 && r.build.champion === "pantheon")!;
const html = (c: (p: { r: BuildRow }) => unknown, r: BuildRow) => renderToStaticMarkup(createElement(c as never, { r } as never));
const levels = (h: string) => [...h.matchAll(/data-skill="(\w)"(.*?)(?=data-skill=|$)/gs)].flatMap(([, k, row]) => [...row.matchAll(/data-level="(\d+)"/g)].map((m) => [Number(m[1]), k] as const)).sort((a, b) => a[0] - b[0]);

describe("skill matrix", () => {
  it("places every recorded point of every build once, in its ability's row", () => {
    const seen = new Set<string>();
    for (const r of rows) {
      if (!r.build.skills || seen.has(r.build.skills)) continue;
      seen.add(r.build.skills);
      const l = levels(html(SkillGrid, r));
      expect(l.map(([, k]) => k).join("")).toBe(r.build.skills);
      expect(l.map(([n]) => n)).toEqual([...r.build.skills].map((_, i) => i + 1));
    }
    expect(seen.size).toBeGreaterThan(100);
  });

  it("marks levels without a recorded point, and says so instead of filling them", () => {
    const short = rows.find((r) => r.build.skills?.length === 11)!;
    expect(html(SkillGrid, short).match(/, not recorded/g)).toHaveLength(7);
    expect(html(SkillNotes, short)).toContain("Levels 12–18 have no recorded point");
    const none = rows.find((r) => !r.build.skills)!;
    expect(html(SkillGrid, none)).toContain("Skill order was not recorded");
    expect(html(SkillSummaryLine, none)).toBe("");
  });

  it("says max order, first three, ultimate levels and casts once each", () => {
    const h = html(SkillSummaryLine, canyon).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    expect(h).toMatch(/Max order Q → W → E First three Q W Q R at levels 6, 11, 16 Casts Q 424 W 104 E 30 R 1/);
    expect(html(SkillGrid, canyon)).not.toMatch(/424|Cast/);
  });

  it("is not a <table>, so a table it opens inside cannot restyle its rows", () => {
    expect(html(SkillGrid, canyon)).not.toMatch(/<(table|thead|tbody|tr|td|th)\b/);
    expect(html(SkillGrid, canyon)).toContain('role="table"');
  });
});

describe("Pro Drafts list styles", () => {
  it("never reach a table inside the open game: a bare table element is always a direct child", () => {
    const css = readFileSync("app/globals.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css.match(/\.drafts-table (table|thead|tbody|tr|td|th)(?![\w.-])/g)).toBeNull();
    expect(css.match(/\.game-expand (table|thead|tbody|tr|td|th)(?![\w.-])/g)).toBeNull();
  });
});

describe("items", () => {
  it("lists completed items and boots in the order bought, a pair sold and bought again as two entries", () => {
    const k = keyItems(canyon.build, canyon.assets);
    expect(k.map((x) => x.at)).toEqual([...k.map((x) => x.at)].sort((a, b) => a - b));
    const boots = k.filter((x) => x.id === 3111);
    expect(boots).toHaveLength(2);
    expect(boots[0].soldAt).toBe(32 * 60 + 19);
    expect(boots[1].soldAt).toBeUndefined();
  });

  it("only lists purchases the log holds, and counts repeats", () => {
    for (const r of rows) for (const k of keyItems(r.build, r.assets)) {
      expect(r.build.purchases!.some(([t, id, e]) => t === k.at && id === k.id && e === "buy")).toBe(true);
    }
    expect(counted([2003, 1055, 2003])).toEqual([{ id: 2003, n: 2 }, { id: 1055, n: 1 }]);
  });

  it("names what a partial record lacks and still shows its final inventory", () => {
    const partial = rows.find((r) => !r.build.purchases?.length && r.build.final)!;
    const h = html(BuildOverview, partial);
    expect(h).toContain("Purchase log not recorded");
    expect(h).toContain("Final inventory");
    expect(h).not.toContain("Starting items");
  });

  it("calls the seventh slot a trinket only when it is one", () => {
    const odd = rows.find((r) => r.build.trinket && r.assets?.items[r.build.trinket] && r.assets.items[r.build.trinket].kind !== "trinket")!;
    expect(html(BuildOverview, odd)).not.toContain(">Trinket<");
    expect(html(BuildOverview, canyon)).toContain(">Trinket<");
  });
});

describe("runes", () => {
  it("writes every rune taken by name", () => {
    const h = html(RunePage, canyon);
    for (const n of ["Conqueror", "Triumph", "Legend: Haste", "Cut Down", "Magical Footwear", "Cosmic Insight", "Adaptive Force", "Health"]) expect(h).toContain(`<span>${n}</span>`);
  });
});

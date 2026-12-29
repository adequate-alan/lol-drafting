// Measured counters on the champion card (alan, 2026-12-29): actual win rate, sample and patch, both directions, nothing
// claimed under the bar, and read by no score.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OverviewCounters } from "@/components/drawer/OverviewCounters";
import { DPM_MIN_GAMES, laneMatchups } from "@/lib/counters";
import { matchupBook } from "@/lib/matchup-kits";
import { overviewCounters } from "@/lib/overview-counters";
import { videoCounters } from "@/lib/video-counters";
import { Files, type Champion, type Counters, type Role } from "@/lib/schema";

const read = (f: string) => JSON.parse(readFileSync(join(process.cwd(), "data", f), "utf8"));
const champions = Files["champions.json"].parse(read("champions.json"));
const { dpm } = Files["counters.json"].parse(read("counters.json"));
const names = Object.fromEntries(champions.map((c) => [c.id, c.name]));
const data = overviewCounters(champions, dpm);
const book = matchupBook(champions);
const tips = Files["champion-tips.json"].parse(read("champion-tips.json"));
const none = videoCounters({ ...tips, counters: [], playing: [] }, { pairs: {} }); // no video: the ranked group on its own
const html = (d: typeof data, id: string, role: Role) => renderToStaticMarkup(createElement(OverviewCounters, { data: d, video: none, tips: {}, book, id, role, nameOf: (x) => names[x] ?? x, onView: () => {} }));

const champ = (id: string, ...roles: Role[]) => ({ id, roles }) as Pick<Champion, "id" | "roles">;
const row = (champion: string, enemy: string, winRate: number, games = 1000, patch = "26.24") =>
  ({ role: "BOT", champion, enemy, winRate, shown: true, games, patch, rank: "Emerald+", updated: "2026-12-29", url: `https://dpm.lol/champions/${champion}` }) as unknown as Counters["dpm"][number];
const bots = ["a", "b", "c", "d"].map((id) => champ(id, "BOT"));

describe("measured counters on the Overview", () => {
  it("agrees with the lane matchup read for every row it shows: same rate, games and patch", () => {
    let shown = 0;
    const byPair = new Map(dpm.map((r) => [`${r.role}|${r.champion}|${r.enemy}`, r]));
    for (const [key, v] of Object.entries(data.by)) {
      const [id, role] = key.split("|") as [string, Role];
      for (const [list, verdict] of [[v.strong, "us"], [v.weak, "them"]] as const) for (const r of list) {
        shown++;
        const pair = [byPair.get(`${role}|${id}|${r[0]}`), byPair.get(`${role}|${r[0]}|${id}`)].filter((x) => !!x);
        const [m] = laneMatchups({ [role]: id }, { [role]: r[0] }, pair);
        expect([m.verdict, m.winRate, m.games, m.patch, m.inverted], `${key} ${r[0]}`).toEqual([verdict, r[1] / 10000, r[2], data.sets[r[3]].patch, r[4] === 1]);
        expect(r[2]).toBeGreaterThanOrEqual(DPM_MIN_GAMES);
        expect(champions.find((c) => c.id === r[0])!.roles, `${key} ${r[0]}`).toContain(role);
      }
    }
    expect(shown).toBeGreaterThan(1000);
  });

  it("answers both ways for Jhin, Nautilus and Blitzcrank", () => {
    for (const [id, role] of [["jhin", "BOT"], ["nautilus", "SUPPORT"], ["blitzcrank", "SUPPORT"]] as const) {
      const v = data.by[`${id}|${role}`], h = html(data, id, role);
      expect(v.strong.length, id).toBeGreaterThan(0);
      expect(v.weak.length, id).toBeGreaterThan(0);
      for (const s of ["Strong against", "Weak against", "win rate into each opponent", "No video names a counter pick or lane type", "ranked games", 'aria-expanded="false"', "DPM.LOL"]) expect(h, id).toContain(s);
      expect(h).toContain(`${names[id]} wins ${(v.weak[0][1] / 100).toFixed(1)}% into ${names[v.weak[0][0]]}`);
      expect(h).not.toMatch(/Raven|delta|best pick|guarantee/i);
    }
  });

  it("claims nothing under 300 games or inside the even band, and says so", () => {
    const d = overviewCounters(bots, [row("a", "b", 0.7, 299), row("a", "c", 0.515)]);
    expect(d.by["a|BOT"]).toEqual({ strong: [], weak: [], seen: 1 });
    expect(html(d, "a", "BOT")).toContain("None of the 1 measured bot matchups");
    expect(html(d, "b", "BOT")).toContain("Not enough ranked games");
    expect(html(d, "zz", "BOT")).toContain("Not enough ranked games");
  });

  it("keeps the champion's own page over the opponent's, and marks a row seen from the other side", () => {
    const d = overviewCounters(bots, [row("b", "a", 0.45), row("a", "b", 0.56), row("c", "a", 0.6)]);
    expect(d.by["a|BOT"].strong).toEqual([["b", 5600, 1000, 0, 0]]);
    expect(d.by["a|BOT"].weak).toEqual([["c", 4000, 1000, 0, 1]]);
    expect(html(d, "a", "BOT")).toContain("the same games from the other side");
  });

  it("leaves out opponents the site does not play in the role", () => {
    const d = overviewCounters([...bots, champ("sup", "SUPPORT")], [row("a", "sup", 0.65), row("a", "b", 0.55)]);
    expect(d.by["a|BOT"].strong.map((r) => r[0])).toEqual(["b"]);
  });

  it("marks data older than the newest patch, and stops marking it once the data is refreshed", () => {
    const old = html(overviewCounters(bots, [row("a", "b", 0.55, 1000, "26.20")], "26.24"), "a", "BOT");
    expect(old).toContain("not the current");
    expect(old).toContain("older than");
    const now = html(overviewCounters(bots, [row("a", "b", 0.55)], "26.24"), "a", "BOT");
    expect(now).not.toMatch(/not the current|older than/);
  });

  it("is a label only: nothing that scores or orders reads it", () => {
    const lib = join(process.cwd(), "lib");
    expect(readdirSync(lib).filter((f) => /\.ts$/.test(f) && /overview-counters/.test(readFileSync(join(lib, f), "utf8")))).toEqual(["data.ts", "video-counters.ts"]);
  });
});

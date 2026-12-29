// The videos' picks lead the Counters section and ranked data stands beside them (alan, 2026-12-29: "favor vid side"):
// each pick at its moment, its ranked row untouched, disagreements said, nothing read by a score.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OverviewCounters } from "@/components/drawer/OverviewCounters";
import { laneAdvice } from "@/lib/champion-tips";
import { DPM_MIN_GAMES } from "@/lib/counters";
import { matchupBook } from "@/lib/matchup-kits";
import { overviewCounters } from "@/lib/overview-counters";
import { Files, type Role } from "@/lib/schema";
import { cardVideo, inferred, namedPairs, verdictOf, videoCounters } from "@/lib/video-counters";

const read = (f: string) => JSON.parse(readFileSync(join(process.cwd(), "data", f), "utf8"));
const champions = Files["champions.json"].parse(read("champions.json"));
const { dpm } = Files["counters.json"].parse(read("counters.json"));
const tips = Files["champion-tips.json"].parse(read("champion-tips.json"));
const names = Object.fromEntries(champions.map((c) => [c.id, c.name]));
const pairs = namedPairs(tips);
const data = overviewCounters(champions, dpm, undefined, pairs);
const plain = overviewCounters(champions, dpm);
const video = videoCounters(tips, data);
const book = matchupBook(champions);
const html = (id: string, role: Role, d = data, v = video) => renderToStaticMarkup(createElement(OverviewCounters, { data: d, video: v, tips: laneAdvice(tips), book, id, role, nameOf: (x) => names[x] ?? x, onView: () => {} }));
const pick = (p: string, into: string, role: Role) => video.named.find((x) => x.pick === p && x.into === into && x.role === role);

describe("the videos' picks beside the ranked data", () => {
  it("keeps every named pair, credited to a moment inside its video, and leaves its ranked row as stored", () => {
    expect(video.named.length).toBe(tips.counters.reduce((n, c) => n + c.picks.length, 0));
    const byPair = new Map(dpm.map((r) => [`${r.role}|${r.champion}|${r.enemy}`, r]));
    let rows = 0;
    for (const [key, r] of Object.entries(data.pairs)) {
      const [id, role, enemy] = key.split("|");
      expect(pairs.has(key)).toBe(true);
      const own = byPair.get(`${role}|${id}|${enemy}`), back = byPair.get(`${role}|${enemy}|${id}`);
      expect([r[1], r[2]], key).toEqual(own ? [Math.round(own.winRate * 10000), own.games] : [Math.round((1 - back!.winRate) * 10000), back!.games]);
      rows++;
    }
    expect(rows).toBeGreaterThan(150);
    for (const p of video.named) expect(p.credit.href, `${p.pick} into ${p.into}`).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}&t=\d+s$/);
  });

  it("lists a named pair once: under the video, never again in the ranked rows, and drops nothing else", () => {
    for (const [key, v] of Object.entries(data.by)) {
      for (const r of [...v.strong, ...v.weak]) expect(pairs.has(`${key}|${r[0]}`), `${key} ${r[0]}`).toBe(false);
      expect(v.seen).toBe(plain.by[key].seen);
      for (const side of ["strong", "weak"] as const) {
        const kept = plain.by[key][side].filter((r) => !pairs.has(`${key}|${r[0]}`));
        expect(v[side].slice(0, kept.length), key).toEqual(kept);
      }
    }
  });

  it("judges a row by the same bar as Counters, and never calls a small or missing sample a verdict", () => {
    const r = (rate: number, games: number) => ["x", rate, games, 0, 0] as [string, number, number, number, 0];
    expect([verdictOf(r(5200, 300)), verdictOf(r(5199, 300)), verdictOf(r(4801, 300)), verdictOf(r(4800, 300)), verdictOf(r(9000, DPM_MIN_GAMES - 1)), verdictOf(undefined)])
      .toEqual(["backs", "even", "even", "differs", "thin", "none"]);
  });

  it("reads the same claim from both cards and turns advice with no named champion into no pick", () => {
    for (const p of video.named) {
      expect(cardVideo(video, p.pick, p.role).strong).toContain(p);
      expect(cardVideo(video, p.into, p.role).weak).toContain(p);
    }
    expect(cardVideo(video, "jhin", "BOT").strong.map((p) => p.into)).toEqual(["caitlyn"]);
    expect(cardVideo(video, "jhin", "BOT").weak).toEqual([]);
    expect(html("jhin", "BOT")).toContain("No champion is named into Jhin.");
    expect(cardVideo(video, "bard", "SUPPORT").weakTypes[0].label).toBe("Engage supports");
    // No pair is named both ways round.
    for (const p of video.named) expect(pick(p.into, p.pick, p.role), `${p.pick} and ${p.into}`).toBeUndefined();
  });

  it("infers from the lane types only where the video puts one ahead: never bully against poke, or scaling against skirmisher", () => {
    expect(inferred(video, "draven", "jinx", "BOT")?.side).toBe(1);
    expect(inferred(video, "jinx", "draven", "BOT")?.side).toBe(-1);
    expect(inferred(video, "ezreal", "xayah", "BOT")?.side).toBe(1);
    for (const [a, b] of [["draven", "ezreal"], ["ezreal", "draven"], ["jinx", "xayah"], ["xayah", "jinx"], ["ziggs", "jinx"], ["jhin", "ezreal"], ["yunara", "draven"]]) expect(inferred(video, a, b, "BOT"), `${a} ${b}`).toBeUndefined();
    expect(inferred(video, "ahri", "zed", "MID")).toBeUndefined();
    const both = cardVideo(video, "ezreal", "BOT").weakTypes.find((t) => t.key === "lane-early")!;
    expect([both.both, both.credit.time]).toEqual([true, "1:11"]);
    expect(html("ezreal", "BOT")).toContain("Lane type · either way");
  });

  it("marks an illustration as one, and says when a claim is not about the whole lane", () => {
    expect(pick("jhin", "caitlyn", "BOT")).toMatchObject({ example: true, credit: { time: "6:57" } });
    expect(pick("lucian", "zeri", "BOT")).toMatchObject({ example: true, phase: "Before level 6" });
    expect(pick("twitch", "jinx", "BOT")!.phase).toBe("Late game");
    expect(html("caitlyn", "BOT")).toContain("It does not recommend the pick.");
    expect(html("akali", "MID")).toContain("Outside lane");
  });

  it("puts the video first on Jhin, Nautilus and Ahri, with ranked rows apart and labelled", () => {
    for (const [id, role] of [["jhin", "BOT"], ["nautilus", "SUPPORT"], ["ahri", "MID"]] as const) {
      const h = html(id, role);
      const first = h.indexOf("TheRealRaven&#x27;s read"), second = h.indexOf("Ranked data only");
      expect(first, id).toBeGreaterThan(-1);
      expect(second, id).toBeGreaterThan(first);
      expect(h).toMatch(/Watch at/);
      expect(h).not.toMatch(/lane advantage|guarantee|hard counter|best pick|Claude|\bAI\b|—/i);
    }
    expect(html("nautilus", "SUPPORT")).toContain("Rell into Nautilus.");
  });

  it("credits top lane picks to the top lane creator, keeps off-role names out of the picks and caps a long list", () => {
    const h = html("rumble", "TOP");
    expect(h).toContain("1King&#x27;s read");
    expect(h.slice(0, h.indexOf("Ranked data only"))).not.toContain("TheRealRaven");
    expect(h).toContain("not top laners on this site: Ryze.");
    expect(pick("ambessa", "rumble", "TOP")).toBeUndefined();
    const vayne = cardVideo(video, "vayne", "TOP");
    expect(vayne.strong.length).toBeGreaterThan(15);
    const v = html("vayne", "TOP");
    expect(v).toContain('class="oc-more" aria-expanded="false"');
    for (const p of vayne.strong) expect(v.split(`aria-label="${names.vayne} into ${names[p.into].replace("'", "&#x27;")}"`).length, p.into).toBe(2);
    expect(html("nautilus", "SUPPORT")).toContain("TheRealRaven&#x27;s read");
    expect(html("smolder", "TOP")).toMatch(/No video names a counter pick or lane type for Smolder as top/);
    // No named pick is not "no video": Twitch support has no named pick, yet its ranked chips cite his bot lane chapter.
    const twitch = html("twitch", "SUPPORT");
    expect(cardVideo(video, "twitch", "SUPPORT").covered).toBe(false);
    expect(twitch).toContain("No video names a counter pick or lane type for Twitch as support.");
    expect(twitch).not.toMatch(/No video covers Twitch/);
    expect(twitch).toMatch(/Video-informed matchup read[\s\S]*TheRealRaven on Twitch/);
    expect(html("hwei", "BOT")).not.toMatch(/No video covers/); // not a bot laner on this roster: no ranked rows, so no such line
  });

  it("says so when the ranked games point the other way, without changing either side", () => {
    const forced = overviewCounters(champions, dpm.map((r) => (r.role === "SUPPORT" && r.champion === "rell" && r.enemy === "nautilus" ? { ...r, winRate: 0.44 } : r)), undefined, pairs);
    const v = videoCounters(tips, forced), h = html("rell", "SUPPORT", forced, v);
    expect(v.named.find((p) => p.pick === "rell" && p.into === "nautilus")!.verdict).toBe("differs");
    expect(h).toContain("Ranked differs");
    expect(h).toContain("That points the other way.");
    expect(h).toContain("Rell wins 44.0% into Nautilus");
  });

  it("is display only: no score, ranking, saved-pairing or Counter-label code reads it", () => {
    const lib = join(process.cwd(), "lib");
    expect(readdirSync(lib).filter((f) => /\.ts$/.test(f) && /from "\.\/video-counters"/.test(readFileSync(join(lib, f), "utf8"))).sort()).toEqual(["data.ts"]);
  });
});

// The video-informed read inside a ranked chip (alan, 2026-12-29: "shld gave video insights as to why"): two chapters side
// by side, each credited, never worded as the video picking the pair; ability-text advice kept apart where no video speaks.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OverviewCounters } from "@/components/drawer/OverviewCounters";
import { laneAdvice } from "@/lib/champion-tips";
import { matchupBook } from "@/lib/matchup-kits";
import { overviewCounters } from "@/lib/overview-counters";
import { Files, type Role } from "@/lib/schema";
import { namedPairs, videoCounters } from "@/lib/video-counters";
import { chapterFor, videoMatchup } from "@/lib/video-matchup";

const read = (f: string) => JSON.parse(readFileSync(join(process.cwd(), "data", f), "utf8"));
const champions = Files["champions.json"].parse(read("champions.json"));
const { dpm } = Files["counters.json"].parse(read("counters.json"));
const raw = Files["champion-tips.json"].parse(read("champion-tips.json"));
const tips = laneAdvice(raw);
const names = Object.fromEntries(champions.map((c) => [c.id, c.name]));
const data = overviewCounters(champions, dpm, undefined, namedPairs(raw));
const video = videoCounters(raw, data);
const html = (id: string, role: Role) => renderToStaticMarkup(createElement(OverviewCounters, { data, video, tips, book: matchupBook(champions), id, role, nameOf: (x) => names[x] ?? x }));
const cards = Object.entries(data.by).flatMap(([k, v]) => { const [id, role] = k.split("|") as [string, Role]; return [...v.strong.map((r) => ({ id, role, r, ahead: true })), ...v.weak.map((r) => ({ id, role, r, ahead: false }))]; });

describe("video-informed matchup read", () => {
  it("explains Karma support into Twitch from both chapters and says which guide each is", () => {
    const m = videoMatchup(tips, "karma", "twitch", "SUPPORT", true);
    expect(m.why!.text).toMatch(/level 1/);
    expect(m.how!.text).toMatch(/Step back.*then trade.*very strong late/);
    expect(m.watch!.text).toMatch(/unwarded lane brush/);
    expect(m.sources.map((s) => [s.champion, s.credit.href.match(/v=(\S+?)&t=(\d+)/)!.slice(1).join("@"), s.from])).toEqual([["karma", "ehU7WipcNSQ@437", undefined], ["twitch", "scd2KLM2KA4@1402", "BOT"]]);
    const h = html("karma", "SUPPORT");
    expect(h).toContain("Video-informed matchup read");
    expect(h).toContain("Why, from Karma&#x27;s side:");
    expect(h).toContain("No video names this pair.");
    expect(h).toContain("bot lane guide, kit points only");
  });

  it("turns round for the other side of the pair", () => {
    const m = videoMatchup(tips, "twitch", "karma", "SUPPORT", false);
    expect(m.why).toEqual({ text: chapterFor(tips.karma, "SUPPORT")!.strength, credit: m.sources.find((s) => s.champion === "karma")!.credit });
    expect(m.watch!.text).toBe(chapterFor(tips.twitch, "SUPPORT")!.weakness);
  });

  it("never sends a named pair here, so a direct pick always leads", () => {
    const named = namedPairs(raw);
    expect(cards.filter((c) => named.has(`${c.id}|${c.role}|${c.r[0]}`))).toEqual([]);
  });

  it("credits a video only for its own words, in every role and both directions", () => {
    const texts = new Map(raw.tips.filter((t) => t.video).map((t) => [`${t.champion}|${t.video}|${t.t}`, [t.edge, t.strength, t.weakness]]));
    let informed = 0;
    for (const c of cards) {
      const m = videoMatchup(tips, c.id, c.r[0], c.role, c.ahead);
      expect(m.video).toBe(m.sources.length > 0);
      if (m.video) informed++;
      for (const p of [m.why, m.how, m.watch]) if (p?.credit) {
        const s = m.sources.find((x) => x.credit === p.credit)!;
        const [, v, t] = s.credit.href.match(/v=(\S+?)&t=(\d+)/)!;
        expect(texts.get(`${s.champion}|${v}|${t}`)).toContain(p.text);
      }
      if (c.role === "JUNGLE") expect(m).toEqual({ why: undefined, how: undefined, watch: undefined, sources: [], video: false });
    }
    expect(informed).toBeGreaterThan(cards.filter((c) => c.role !== "JUNGLE").length * 0.95);
  });

  it("says when no video applies and keeps ability-text advice uncredited", () => {
    const h = html("vi", "JUNGLE");
    expect(h).toContain("No video covers junglers");
    expect(h).not.toContain("youtube.com");
    expect(h).not.toContain("Video-informed");
    const m = videoMatchup(tips, "rengar", "udyr", "TOP", true); // neither has a chapter
    expect(m.video).toBe(false);
    expect(m.why).toBeUndefined();
    expect(m.how!.credit).toBeUndefined();
  });

  it("borrows a chapter from another role only where it is marked to hold there, and always names that guide", () => {
    for (const t of raw.tips.filter((t) => t.alsoFor)) for (const r of t.alsoFor!) {
      expect(champions.find((c) => c.id === t.champion)!.roles).toContain(r);
      expect(raw.tips.some((o) => o.champion === t.champion && o.video && (o.lanes ?? [raw.videos[o.video].role]).includes(r))).toBe(false);
    }
    expect(chapterFor(tips.malphite, "SUPPORT")!.credit).toBeUndefined(); // his top chapter is about the lane there
    expect(videoMatchup(tips, "malphite", "ahri", "MID", true).sources[0].from).toBe("TOP");
  });

  it("gives no cooldown seconds, percentages or promises", () => {
    for (const t of raw.tips) if (t.edge) expect(t.edge, t.champion).not.toMatch(/\d+ ?(s|sec|seconds|%)\b|always wins|guarantee|\byou\b/i);
  });
});

// Lane advice on champion cards (alan, 2026-12-07 and 2026-12-29): credited, checked against the current ability text,
// display only.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LaneAdvice } from "@/components/drawer/LaneAdvice";
import { adviceFor, laneAdvice } from "@/lib/champion-tips";
import { Files, type Role } from "@/lib/schema";

const read = (f: string) => JSON.parse(readFileSync(join(process.cwd(), "data", f), "utf8"));
const data = Files["champion-tips.json"].parse(read("champion-tips.json"));
const champions = Files["champions.json"].parse(read("champions.json"));
const cards = laneAdvice(data);
const roster = (role: Role) => champions.filter((c) => c.roles.includes(role)).map((c) => c.id);
const html = (id: string, role: Role, name = id) => renderToStaticMarkup(createElement(LaneAdvice, { advice: adviceFor(cards[id], role), name }));
const ADC = "37ynidQoMUM", SUPPORT = "ehU7WipcNSQ";
const lines = [...data.tips.flatMap((t) => [t.strength, t.weakness, t.trick, t.partners ?? ""].map((s) => [t.champion, s])),
  ...data.playing.flatMap((p) => [p.win, p.why, p.changes].map((s) => [p.champion, s]))];

describe("lane advice data", () => {
  it("covers every bot laner and support on the roster", () => {
    expect(roster("BOT").filter((id) => !adviceFor(cards[id], "BOT")?.tip)).toEqual([]);
    expect(roster("BOT").filter((id) => !adviceFor(cards[id], "BOT")?.playing)).toEqual([]);
    expect(roster("SUPPORT").filter((id) => !adviceFor(cards[id], "SUPPORT")?.tip)).toEqual([]);
    // Every support has a tip written for the support role, never the bot-lane fallback.
    expect(roster("SUPPORT").filter((id) => !data.tips.some((t) => t.champion === id && (t.lanes ?? [data.videos[t.video!].role]).includes("SUPPORT")))).toEqual([]);
    for (const id of roster("SUPPORT")) expect(adviceFor(cards[id], "SUPPORT")!.tip!.lanes, id).toEqual(["SUPPORT"]);
    expect(data.playing.map((p) => p.champion).sort()).toEqual(roster("BOT").sort());
  });

  it("holds one record per champion and video, each a roster champion inside the video", () => {
    const count = (v?: string) => data.tips.filter((t) => t.video === v).length;
    expect([count(ADC), count(SUPPORT), count(undefined)]).toEqual([34, 37, 9]);
    expect(new Set(data.tips.map((t) => `${t.champion}|${t.video}`)).size).toBe(data.tips.length);
    for (const t of data.tips) {
      expect(champions.some((c) => c.id === t.champion), t.champion).toBe(true);
      if (t.video == null) { expect(t.lanes, t.champion).toBeDefined(); continue; }
      const video = data.videos[t.video];
      expect(video, t.champion).toBeDefined();
      expect(video.stance).toBe("against");
      expect(data.creators[video.creator], t.champion).toBeDefined();
      expect(t.t!, t.champion).toBeLessThan(video.duration);
    }
  });

  it("follows each video's chapter order, so each timestamp opens that champion's chapter", () => {
    for (const v of [ADC, SUPPORT]) {
      const times = data.tips.filter((t) => t.video === v).map((t) => t.t!);
      expect([...times].sort((a, b) => a - b)).toEqual(times);
      expect(new Set(times).size).toBe(times.length);
    }
    expect(cards.aphelios.against[0].credit).toMatchObject({ time: "1:05", href: "https://www.youtube.com/watch?v=37ynidQoMUM&t=65s", creator: "TheRealRaven" });
    expect(cards.ziggs.against[0].credit!.time).toBe("31:15");
    expect(cards.blitzcrank.against[0].credit!.time).toBe("2:30");
  });

  it("names abilities as Riot does, wherever a recorded build stores the name", () => {
    const names: Record<string, Record<string, Set<string>>> = {};
    for (const p of Object.values(read("build-assets.json").patches as Record<string, { abilities: Record<string, Record<string, { name: string }>> }>)) {
      for (const [c, a] of Object.entries(p.abilities)) for (const [k, v] of Object.entries(a)) ((names[c] ??= {})[k] ??= new Set()).add(v.name);
    }
    let checked = 0;
    for (const t of data.tips) if (t.spell && names[t.champion]?.[t.spell.key]) { checked++; expect([...names[t.champion][t.spell.key]], t.champion).toContain(t.spell.name); }
    expect(checked).toBeGreaterThan(40);
  });

  it("gives ability windows, not timers, win rates or guarantees, and never says how the text was made", () => {
    for (const [id, s] of lines) {
      expect(s, id).not.toMatch(/(?<!v)\d+(\.\d+)?\s*-?(s\b|sec|%)|\b(two|three|four|five|six|seven|eight|nine|ten|half a) seconds?\b|win rate/i);
      expect(s, id).not.toMatch(/guarantee|free kill|can't lose|unbeatable|hard counter/i);
      expect(s, id).not.toMatch(/\bAI\b|claude|caption|transcript|—/i);
    }
  });

  it("keeps the mechanics that decide the lane right", () => {
    const tip = (id: string, role: Role) => { const t = adviceFor(cards[id], role)!.tip!; return `${t.strength} ${t.weakness} ${t.trick} ${t.partners ?? ""}`; };
    expect(tip("blitzcrank", "SUPPORT")).toMatch(/missed grab[\s\S]*Power Fist still/);
    expect(tip("leona", "SUPPORT")).toMatch(/passes through minions/);
    expect(tip("nautilus", "SUPPORT")).toMatch(/hook into terrain is different/);
    expect(tip("rakan", "SUPPORT")).toMatch(/both Battle Dance casts are gone/);
    expect(tip("lulu", "SUPPORT")).toMatch(/one cast for both/);
    expect(tip("yuumi", "SUPPORT")).toMatch(/only be targeted by towers[\s\S]*hops off/);
    expect(tip("xayah", "BOT")).toMatch(/three to root[\s\S]*step sideways/);
    expect(tip("jhin", "BOT")).toMatch(/reload/);
    expect(tip("ezreal", "BOT")).toMatch(/shortens his ability cooldowns, Arcane Shift among them/);
    expect(tip("kog-maw", "BOT")).toMatch(/back off while he glows/);
    expect(tip("draven", "BOT")).toMatch(/marker both teams can see/);
  });

  it("suggests support styles that agree with every saved default pairing", () => {
    const STYLE: Record<string, string[]> = { nautilus: ["engage", "catch"], leona: ["engage"], rell: ["engage"], alistar: ["engage", "peel"], rakan: ["engage"],
      neeko: ["engage", "poke"], pyke: ["catch"], thresh: ["catch", "peel"], bard: ["catch"], karma: ["poke", "enchanter"], nami: ["enchanter", "poke"], lulu: ["enchanter", "peel"],
      milio: ["enchanter"], yuumi: ["enchanter"], seraphine: ["enchanter", "poke"], "renata-glasc": ["enchanter", "catch"], braum: ["peel"], "tahm-kench": ["peel"] };
    for (const b of read("bot-pairings.json") as { champion: string; clashDefault: string[] }[]) {
      const styles: string[] = data.playing.find((p) => p.champion === b.champion)!.supports;
      for (const s of b.clashDefault) expect(STYLE[s]?.some((x) => styles.includes(x)), `${b.champion} + ${s}`).toBe(true);
    }
  });
});

describe("lane advice on the card", () => {
  it("shows what to watch, the window and a trick with the credit and the checked patch", () => {
    const h = html("caitlyn", "BOT", "Caitlyn");
    for (const s of ["Lane advice", "Bot lane", "Playing against Caitlyn", "Playing Caitlyn", ">Window</dt>", ">Trick</dt>", "Early pressure, also Scaling", "TheRealRaven", "26.24"]) expect(h).toContain(s);
    expect(h).toContain('href="https://www.youtube.com/watch?v=37ynidQoMUM&amp;t=191s"');
    expect(h).toContain('rel="noopener noreferrer"');
  });

  it("follows the open role: supports get no bot-lane side, other roles never get a support tip", () => {
    const h = html("nautilus", "SUPPORT", "Nautilus");
    expect(h).toContain("Playing against Nautilus");
    expect(h).not.toContain("Playing Nautilus");
    expect(html("nautilus", "JUNGLE")).toBe("");
    expect(html("karma", "MID")).toBe("");
    expect(html("ryze", "MID")).toBe("");
    // The bot-lane tips on a mid's card stay as they were, under their own lane label.
    expect(html("syndra", "MID")).toContain("Bot lane");
    expect(adviceFor(cards.swain, "SUPPORT")!.tip!.strength).not.toBe(adviceFor(cards.swain, "BOT")!.tip!.strength);
    expect(adviceFor(cards.lux, "MID")!.tip!.credit!.href).toContain(ADC);
  });

  it("credits no video for advice a video does not hold", () => {
    expect(html("shen", "SUPPORT")).toContain("Written from the ability text");
    expect(html("shen", "SUPPORT")).not.toContain("TheRealRaven");
    expect(adviceFor(cards.yunara, "BOT")!.playing!.credit).toBeUndefined();
  });

  it("gives Hwei and Twitch support-role advice with no video credit, and names a claim Riot's text leaves open", () => {
    for (const id of ["hwei", "twitch"]) {
      const h = html(id, "SUPPORT");
      expect(h).toContain("Written from the ability text");
      expect(h).not.toMatch(/Bot lane|TheRealRaven/);
      expect(adviceFor(cards[id], "SUPPORT")!.tip!.partners).toMatch(/roam|missing/);
    }
    expect(html("hwei", "MID")).toContain("Bot lane");
    expect(html("nautilus", "SUPPORT")).toContain("not in Riot&#x27;s text: the hook coming back sooner after terrain.");
    expect(html("leona", "SUPPORT")).not.toContain("not in Riot");
    expect(data.tips.find((t) => t.champion === "veigar")!.strength).toMatch(/within the cage without touching the edge/);
  });

  it("is display only: no score, ranking, counter or saved-pairing code reads the advice", () => {
    const lib = join(process.cwd(), "lib");
    const readers = readdirSync(lib).filter((f) => /\.ts$/.test(f) && /champion-tips/.test(readFileSync(join(lib, f), "utf8"))).sort();
    expect(readers).toEqual(["champion-tips.ts", "data.ts", "schema.ts"]);
  });
});

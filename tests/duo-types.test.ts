// The duo guide in Synergies (alan, 2026-12-29): two questions, five types, lane and game kept apart, attributed, and
// nothing scored, saved or guessed.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DuoPlan } from "@/components/DuoPlan";
import { DUO_TYPES, duoGuide, duoMeeting, duoPair, duoRead, type DuoType } from "@/lib/duo-types";
import { Files } from "@/lib/schema";

const text = (f: string) => readFileSync(join(process.cwd(), "data", f), "utf8");
const load = <K extends keyof typeof Files>(f: K) => Files[f].parse(JSON.parse(text(f)));
const file = load("duo-types.json") as ReturnType<(typeof Files)["duo-types.json"]["parse"]>;
const champions = Files["champions.json"].parse(JSON.parse(text("champions.json")));
const bots = Files["bot-pairings.json"].parse(JSON.parse(text("bot-pairings.json")));
const tips = Files["champion-tips.json"].parse(JSON.parse(text("champion-tips.json")));
const g = duoGuide(file, tips);
const names = Object.fromEntries(champions.map((c) => [c.id, c.name]));
const html = (id: string, role: "BOT" | "SUPPORT", partner?: string) => renderToStaticMarkup(createElement(DuoPlan, { guide: g, id, role, champions, botPairings: bots, names, partner, onPartner: () => {} })).replaceAll("&#x27;", "'");
const type = (a: string, s: string) => duoRead(g, a, s).types;

describe("duo types", () => {
  it("files every example the video gives under the type it gives", () => {
    for (const t of DUO_TYPES) for (const [a, s] of g.types[t].examples) expect(type(a, s), `${a} + ${s}`).toEqual([t]);
  });

  it("follows the two questions, with an enchanter beside early pressure as the one exception", () => {
    expect(type("kaisa", "nautilus")).toEqual(["teamfight"]);
    expect(type("kaisa", "lulu")).toEqual(["scaling"]); // the support changes the type
    expect(type("lucian", "nautilus")).toEqual(["kill"]);
    expect(type("lucian", "lux")).toEqual(["poke"]); // a mage is not an enchanter
    expect(type("ezreal", "lulu")).toEqual(["poke"]); // poke, not early pressure
    expect(type("ziggs", "leona")).toEqual(["kill"]);
    expect(type("jinx", "braum")).toEqual(["scaling"]); // a warden can't start one
  });

  it("covers every support and bot laner on the roster, and gives no type to one it doesn't know", () => {
    const of = (r: "BOT" | "SUPPORT") => champions.filter((c) => !c.rosterOnly && c.roles.includes(r)).map((c) => c.id).sort();
    expect(Object.keys(g.support).sort()).toEqual(of("SUPPORT"));
    expect(Object.keys(g.adc).sort()).toEqual(of("BOT"));
    expect(duoRead(g, "aatrox", "lulu").types).toEqual([]);
    expect(duoRead(g, "jinx", undefined).types).toEqual([]);
  });

  it("shows both plans when the support may or may not start the fight", () => {
    expect(type("jinx", "bard")).toEqual(["teamfight", "scaling"]);
    expect(type("draven", "morgana")).toEqual(["kill", "poke"]);
    const h = html("jinx", "BOT", "bard");
    for (const s of ["Teamfight or Scaling", "It depends", "Both plans:"]) expect(h).toContain(s);
  });

  it("covers every pair of types once and reads the same from both sides", () => {
    const seen = new Set<string>();
    for (const a of DUO_TYPES) for (const b of DUO_TYPES) {
      const m = duoMeeting(g, a, b), r = duoMeeting(g, b, a);
      if (a === b) { expect(m).toBeUndefined(); continue; }
      seen.add([a, b].sort().join());
      const flip = { us: "them", them: "us", close: "close", unsaid: "unsaid" } as const;
      for (const k of ["lane", "game"] as const) { expect(r![k].side).toBe(flip[m![k].side]); expect(r![k].text).toBe(m![k].text); }
    }
    expect([g.matchups.length, seen.size]).toEqual([10, 10]);
  });

  it("keeps lane and game apart, as the video's summary does", () => {
    const m = (a: DuoType, b: DuoType) => { const x = duoMeeting(g, a, b)!; return [x.lane.side, x.game.side]; };
    expect(m("kill", "scaling")).toEqual(["close", "us"]);
    expect(m("scaling", "teamfight")).toEqual(["them", "them"]);
    expect(m("poke", "scaling")).toEqual(["us", "close"]);
    expect(m("scaling", "bully")).toEqual(["them", "close"]);
    expect(m("bully", "kill")).toEqual(["us", "close"]);
    // Only kill pressure and teamfight are said to win more games, and only into scaling.
    expect(g.matchups.filter((x) => x.game.side !== "close").map((x) => [x.a, x.b])).toEqual([["kill", "scaling"], ["teamfight", "scaling"]]);
  });

  it("carries no win rate, gold or game count, and every moment is inside the video", () => {
    const { note, ...rest } = file;
    const said = JSON.stringify(rest, (k, v) => (["t", "url", "title", "duration", "questions", "captions"].includes(k) ? undefined : v));
    expect(said).not.toMatch(/\d+ ?%|\bgold\b|win rate|\d{3,}|—|caption|\bAI\b|claude/i);
    expect(note).toMatch(/never read by a score/);
    for (const m of text("duo-types.json").matchAll(/"t": (\d+)/g)) expect(Number(m[1])).toBeLessThan(file.video.duration);
  });

  it("names a pair that breaks its type without touching alan's saved pairing", () => {
    expect(duoPair(g, "ezreal", "karma")!.text).toMatch(/didn't win more/);
    expect(duoPair(g, "karma", "ezreal")).toBeUndefined();
    const h = html("ezreal", "BOT");
    for (const s of ["Poke", "Ezreal + Karma", "saved preferred", "This pair is an exception.", "Watch at"]) expect(h).toContain(s);
    expect(html("ezreal", "BOT", "lulu")).toContain("not a saved pairing");
  });

  it("opens on the first saved partner from either side and changes no saved record", () => {
    const before = JSON.stringify([bots, champions, tips]);
    for (const b of bots) expect(html(b.champion, "BOT"), b.champion).toContain(`${names[b.champion]} + ${names[b.clashDefault[0]]}`);
    expect(html("nautilus", "SUPPORT")).toMatch(/Teamfight|Kill pressure/);
    expect(html("shaco", "SUPPORT")).toContain("Choose a bot laner to see the plan.");
    expect(JSON.stringify([bots, champions, tips])).toBe(before);
  });

  it("is display only: no score, ranking, counter or pairing code reads it", () => {
    const lib = join(process.cwd(), "lib");
    expect(readdirSync(lib).filter((f) => /\.ts$/.test(f) && /duo-types/.test(readFileSync(join(lib, f), "utf8"))).sort()).toEqual(["data.ts", "duo-types.ts", "schema.ts"]);
  });
});

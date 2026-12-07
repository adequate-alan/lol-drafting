// Creator lane tips on champion cards (alan, 2026-12-07): attributed, display only.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PlayingAgainst } from "@/components/drawer/PlayingAgainst";
import { tipsByChampion } from "@/lib/champion-tips";
import { Files } from "@/lib/schema";

const read = (f: string) => JSON.parse(readFileSync(join(process.cwd(), "data", f), "utf8"));
const data = Files["champion-tips.json"].parse(read("champion-tips.json"));
const champions = Files["champions.json"].parse(read("champions.json"));
const cards = tipsByChampion(data);

describe("champion tips data", () => {
  it("holds one record per champion of the video, each a roster champion inside the video", () => {
    expect(data.tips).toHaveLength(34);
    expect(new Set(data.tips.map((t) => t.champion)).size).toBe(34);
    for (const t of data.tips) {
      expect(champions.some((c) => c.id === t.champion), t.champion).toBe(true);
      const video = data.videos[t.video];
      expect(video, t.champion).toBeDefined();
      expect(data.creators[video.creator], t.champion).toBeDefined();
      expect(t.t, t.champion).toBeLessThan(video.duration);
    }
  });

  it("follows the video's chapter order, so each timestamp opens that champion's chapter", () => {
    const times = data.tips.map((t) => t.t);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(new Set(times).size).toBe(times.length);
    expect(cards.aphelios).toMatchObject({ time: "1:05", href: "https://www.youtube.com/watch?v=37ynidQoMUM&t=65s", creator: "TheRealRaven", role: "BOT" });
    expect(cards.ziggs.time).toBe("31:15");
  });

  it("never names how the text was produced", () => {
    for (const t of data.tips) for (const s of [t.strength, t.weakness, t.trick]) expect(s, t.champion).not.toMatch(/\bAI\b|claude|caption|transcript/);
  });
});

describe("champion tips on the card", () => {
  it("shows strength, weakness and trick with the creator and the moment, and nothing for a champion without a record", () => {
    const html = renderToStaticMarkup(createElement(PlayingAgainst, { tip: cards.caitlyn, name: "Caitlyn" }));
    expect(html).toContain("Playing against Caitlyn");
    expect(html).toContain("Bot lane");
    for (const label of ["Strong", "Weak", "Trick"]) expect(html).toContain(`<dt class="t-${label.toLowerCase()}">${label}</dt>`);
    expect(html).toContain("TheRealRaven");
    expect(html).toContain('href="https://www.youtube.com/watch?v=37ynidQoMUM&amp;t=191s"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(renderToStaticMarkup(createElement(PlayingAgainst, { tip: cards.nautilus, name: "Nautilus" }))).toBe("");
  });

  it("is display only: no score, ranking, counter or saved-pairing code reads the tips", () => {
    const lib = join(process.cwd(), "lib");
    const readers = readdirSync(lib).filter((f) => /\.ts$/.test(f) && /champion-tips/.test(readFileSync(join(lib, f), "utf8"))).sort();
    expect(readers).toEqual(["champion-tips.ts", "data.ts", "schema.ts"]);
  });
});

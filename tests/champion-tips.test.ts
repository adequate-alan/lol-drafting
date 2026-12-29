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
const ADC = "37ynidQoMUM", ADC2 = "scd2KLM2KA4", SUPPORT = "ehU7WipcNSQ", MID = "TgbMkTRZDyk", TOP = "jRMg2TX5y18";
const counterLines = data.counters.flatMap((c) => [...c.picks.flatMap((p) => [p.why, p.when, p.matched ?? ""]), c.none?.text ?? "", c.style?.why ?? ""].map((s) => [c.champion, s]));
const lines = [...counterLines, ...data.tips.map((t) => [t.champion, t.spell.cue]), ...Object.entries(data.laneTypes.types).flatMap(([k, t]) => [t!.read, t!.none ?? "", ...t!.into.map((i) => i.why)].map((s) => [k, s])),
  ...data.tips.flatMap((t) => [t.strength, t.weakness, t.trick, t.partners ?? ""].map((s) => [t.champion, s])),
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

  it("covers every mid laner on the roster with a tip written for mid, crediting the video only for its own chapters", () => {
    for (const id of roster("MID")) expect(adviceFor(cards[id], "MID")?.tip?.lanes, id).toEqual(["MID"]);
    // Not in the video: written from the ability text, with no credit and no creator picks (alan, 2026-12-29).
    const own = roster("MID").filter((id) => !data.tips.some((t) => t.champion === id && t.video === MID)).sort();
    expect(own).toEqual(["corki", "heimerdinger", "jayce", "malphite", "neeko", "seraphine", "smolder", "swain", "taric", "tristana", "ziggs"]);
    for (const id of own) { const a = adviceFor(cards[id], "MID")!; expect([a.tip!.credit, a.tip!.unconfirmed, data.counters.some((c) => c.champion === id && c.role === "MID")], id).toEqual([undefined, undefined, false]); }
    // In the video but not mid laners here.
    for (const id of ["ezreal", "pantheon"]) { expect(roster("MID")).not.toContain(id); expect(data.tips.some((t) => t.champion === id && t.video === MID)).toBe(false); }
    expect(data.countersLeftOut.filter((x) => x.video === MID).map((x) => x.named)).toEqual(["Ezreal", "Pantheon", "Pantheon into Sylas"]);
  });

  it("files the chapters the captions misname under the champion whose abilities they describe", () => {
    const at = (id: string) => data.tips.find((t) => t.champion === id && t.video === MID)!.t;
    expect([at("aurelion-sol"), at("hwei"), at("naafiri"), at("velkoz"), at("yone")]).toEqual([344, 959, 1606, 2222, 2663]);
    const into = (id: string) => data.counters.find((c) => c.champion === id && c.role === "MID")!;
    const ids = (id: string) => into(id).picks.map((p) => p.champion);
    expect(ids("aurelion-sol")).toEqual(["yasuo", "fizz"]);
    expect(ids("hwei")).toEqual(["locke", "akshan"]);
    expect(ids("naafiri")).toEqual(["yone", "yasuo"]);
    expect(ids("velkoz")).toEqual(["locke", "katarina"]);
    expect(ids("syndra")).toEqual(["locke", "fizz"]);
    expect(into("syndra").picks[0].matched).toMatch(/Matched from the abilities/);
    expect(ids("sylas")).toEqual(["cassiopeia"]);
    expect(ids("cassiopeia")).toEqual([]);
    expect(into("cassiopeia").none!.text).toMatch(/No champion is named/);
  });

  it("holds one record per champion and video, each a roster champion inside the video", () => {
    const count = (v?: string) => data.tips.filter((t) => t.video === v).length;
    expect([count(ADC), count(ADC2), count(SUPPORT), count(MID), count(TOP), count(undefined)]).toEqual([28, 6, 37, 43, 52, 29]);
    expect(new Set(data.tips.map((t) => `${t.champion}|${t.video ?? t.lanes}`)).size).toBe(data.tips.length);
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
    for (const v of [ADC, ADC2, SUPPORT, MID, TOP]) {
      const times = data.tips.filter((t) => t.video === v).map((t) => t.t!);
      expect([...times].sort((a, b) => a - b)).toEqual(times);
      expect(new Set(times).size).toBe(times.length);
    }
    expect(cards.aphelios.against[0].credit).toMatchObject({ time: "1:05", href: "https://www.youtube.com/watch?v=37ynidQoMUM&t=65s", creator: "TheRealRaven" });
    expect(cards.ziggs.against[0].credit!.time).toBe("31:15");
    expect(cards.blitzcrank.against[0].credit!.time).toBe("2:30");
    expect(adviceFor(cards.vayne, "TOP")!.tip!.credit!.time).toBe("1:09:04");
  });

  it("names abilities as Riot does, wherever a recorded build stores the name", () => {
    const names: Record<string, Record<string, Set<string>>> = {};
    for (const p of Object.values(read("build-assets.json").patches as Record<string, { abilities: Record<string, Record<string, { name: string }>> }>)) {
      for (const [c, a] of Object.entries(p.abilities)) for (const [k, v] of Object.entries(a)) ((names[c] ??= {})[k] ??= new Set()).add(v.name);
    }
    let checked = 0;
    for (const t of data.tips) if (names[t.champion]?.[t.spell.key]) { checked++; expect([...names[t.champion][t.spell.key]], t.champion).toContain(t.spell.name); }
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
    expect(tip("jhin", "BOT")).toMatch(/reload[\s\S]*flower mark/);
    expect(tip("samira", "BOT")).toMatch(/root won't stop Inferno Trigger/);
    expect(tip("sivir", "BOT")).toMatch(/only as it attaches/);
    expect(tip("nilah", "BOT")).toMatch(/Arcane Shift/);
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
    for (const s of ["Lane advice", "Bot lane", "Playing against Caitlyn", "Playing Caitlyn", ">Window</span>", ">Trick</span>", ">Early pressure<", ">Scaling<", "TheRealRaven", "26.24"]) expect(h).toContain(s);
    expect(h).toContain('href="https://www.youtube.com/watch?v=37ynidQoMUM&amp;t=191s"');
    expect(h).toContain('rel="noopener noreferrer"');
  });

  it("follows the open role: supports get no bot-lane side, other roles never get a support tip", () => {
    const h = html("nautilus", "SUPPORT", "Nautilus");
    expect(h).toContain("Playing against Nautilus");
    expect(h).not.toContain("Playing Nautilus");
    expect(html("nautilus", "JUNGLE")).toBe("");
    expect(html("karma", "MID")).toBe("");
    // A mid laner's card shows its mid tip, never the bot-lane one, and no bot-lane side.
    expect(html("syndra", "MID")).toContain("Mid lane");
    expect(html("syndra", "MID")).not.toMatch(/Bot lane|Playing syndra/);
    expect(adviceFor(cards.swain, "SUPPORT")!.tip!.strength).not.toBe(adviceFor(cards.swain, "BOT")!.tip!.strength);
    expect(adviceFor(cards.lux, "MID")!.tip!.credit!.href).toContain(MID);
    expect(adviceFor(cards.lux, "BOT")!.tip!.credit!.href).toContain(ADC);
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
    expect(html("hwei", "MID")).toContain("Mid lane");
    expect(html("annie", "MID")).toContain("not in Riot&#x27;s text: Molten Shield finishing the stun while Disintegrate flies.");
    expect(html("nautilus", "SUPPORT")).toContain("not in Riot&#x27;s text: the hook coming back sooner after terrain.");
    expect(html("leona", "SUPPORT")).not.toContain("not in Riot");
    expect(data.tips.find((t) => t.champion === "veigar")!.strength).toMatch(/within the cage without touching the edge/);
  });

  it("is display only: no score, ranking, counter or saved-pairing code reads the advice", () => {
    const lib = join(process.cwd(), "lib");
    const readers = readdirSync(lib).filter((f) => /\.ts$/.test(f) && /champion-tips/.test(readFileSync(join(lib, f), "utf8"))).sort();
    expect(readers).toEqual(["champion-tips.ts", "data.ts", "duo-types.ts", "schema.ts", "video-counters.ts", "video-matchup.ts"]);
  });

  it("shows every tracked ability with Riot's icon for the patch it was checked on, its key and its name", () => {
    const patches = Object.values(read("build-assets.json").patches as Record<string, { ddragon: string; abilities: Record<string, Record<string, { icon: string }>> }>);
    let same = 0;
    for (const t of data.tips) {
      const role = (t.lanes ?? [data.videos[t.video!].role])[0];
      const { spell } = adviceFor(cards[t.champion], role)!.tip!;
      expect(spell.icon, t.champion).toBe(`https://ddragon.leagueoflegends.com/cdn/${data.checked.dataDragon}/img/${t.spell.key === "P" ? "passive" : "spell"}/${t.spell.icon}`);
      // The same file Pro Builds uses, wherever a recorded build stores one.
      const stored = patches.map((p) => p.abilities[t.champion]?.[t.spell.key]?.icon).filter(Boolean);
      if (stored.length) { same++; expect(stored, t.champion).toContain(t.spell.icon); }
    }
    expect(same).toBeGreaterThan(40);
    const h = html("nautilus", "SUPPORT", "Nautilus");
    for (const x of ["NautilusAnchorDrag.png", ">Q</kbd>", "Dredge Line", 'aria-expanded="false"']) expect(h).toContain(x);
    expect(html("jinx", "BOT")).toContain("/img/passive/Jinx_Passive.png");
    expect(html("jinx", "BOT")).toContain(">Passive</kbd>");
    // Hwei's E becomes three spells. They have no icons of their own, so each is named in text.
    for (const x of ["HweiE.png", "Grim Visage", "Gaze of the Abyss", "Crushing Maw"]) expect(html("hwei", "SUPPORT")).toContain(x);
  });

  it("covers every top laner: 1King's chapters credited to 1King, the nine without one from the ability text (alan, 2026-12-29)", () => {
    const top = data.tips.filter((t) => t.video === TOP).map((t) => t.champion);
    for (const id of top) { expect(roster("TOP"), id).toContain(id); expect(adviceFor(cards[id], "TOP")!.tip!.credit!.creator, id).toBe("1King"); }
    const own = ["anivia", "aurora", "galio", "rengar", "smolder", "tahm-kench", "twisted-fate", "udyr", "varus"];
    expect(roster("TOP").filter((id) => !top.includes(id)).sort()).toEqual(own);
    for (const id of own) {
      const a = adviceFor(cards[id], "TOP")!;
      expect([a.tip!.lanes, a.tip!.credit, data.counters.some((c) => c.champion === id && c.role === "TOP")], id).toEqual([["TOP"], undefined, false]);
      expect(html(id, "TOP"), id).toContain("Written from the ability text");
      expect(html(id, "TOP"), id).not.toMatch(/1King|TheRealRaven/);
    }
    expect(data.countersLeftOut.filter((x) => x.video === TOP).map((x) => x.named)).toEqual(["Illaoi: a second name"]);
    // Named, but not top laners here: shown by name, never as a pick.
    const names = new Map(champions.map((c) => [c.name, c.id]));
    for (const c of data.counters) for (const o of c.offRole ?? []) { const id = names.get(o.name); if (id) expect(roster(c.role), `${o.name} into ${c.champion}`).not.toContain(id); expect(o.t).toBeLessThan(data.videos[c.video].duration); }
  });

  it("keeps the top lane claims to what the video and Riot's text both hold", () => {
    const tip = (id: string) => { const t = data.tips.find((x) => x.video === TOP && x.champion === id)!; return `${t.strength} ${t.weakness} ${t.trick}`; };
    const into = (id: string) => data.counters.find((c) => c.role === "TOP" && c.champion === id)!;
    // Riot: the slam does full damage to the first enemy hit, so a minion in front takes it. Not "isolated".
    expect(tip("ambessa")).toMatch(/first enemy hardest/);
    expect(tip("ambessa")).not.toMatch(/isolated/);
    expect(tip("rumble")).toMatch(/lowers your magic resistance/);
    expect(tip("rumble")).not.toMatch(/infinite/);
    // Ambessa is not named into Rumble, so the ranked row stays ranked only.
    expect(into("rumble").picks.map((p) => p.champion)).toEqual(["kayle", "galio", "irelia", "aurora"]);
    for (const p of into("rumble").picks) expect(p.why).toMatch(/subjective/);
    expect(into("sion").picks.map((p) => p.champion)).toEqual(["gwen", "fiora", "vayne", "yorick", "ambessa", "darius"]);
    for (const id of ["kayle", "nasus"]) expect([into(id).picks.length, !!into(id).none], id).toEqual([0, true]);
    expect(into("trundle").picks.filter((p) => p.phase === "Before his items").map((p) => p.champion)).toEqual(["malphite", "ornn"]);
    // The bot lane video's open claim about Vayne stays off her top card.
    expect(adviceFor(cards.vayne, "TOP")!.tip!.unconfirmed).toBeUndefined();
    expect(adviceFor(cards.vayne, "BOT")!.tip!.unconfirmed).toMatch(/Condemn/);
  });

  it("adds Karma, Pantheon and Poppy as top laners beside their other roles, and no other new top (alan, 2026-12-29)", () => {
    const of = (id: string) => champions.find((c) => c.id === id)!;
    expect(["karma", "pantheon", "poppy"].map((id) => of(id).roles)).toEqual([["SUPPORT", "TOP"], ["JUNGLE", "SUPPORT", "TOP"], ["JUNGLE", "SUPPORT", "TOP"]]);
    expect(roster("TOP")).toHaveLength(61);
    expect(new Set(champions.map((c) => c.id)).size).toBe(champions.length);
    for (const id of ["ryze", "malzahar", "naafiri", "sylas", "amumu", "zed", "draven"]) expect(roster("TOP"), id).not.toContain(id);
    const into = (id: string) => data.counters.find((c) => c.role === "TOP" && c.champion === id)!.picks.map((p) => p.champion);
    expect([into("karma"), into("pantheon"), into("poppy")]).toEqual([["olaf", "irelia"], ["malphite", "dr-mundo", "irelia", "vladimir"], ["olaf", "darius", "garen", "sett", "vladimir"]]);
    expect(data.counters.filter((c) => c.role === "TOP" && c.picks.some((p) => p.champion === "pantheon")).map((c) => c.champion)).toEqual(["aatrox", "olaf", "sett"]);
    expect(into("ksante")).toContain("poppy");
  });

  it("names only champions the roster plays in that role as a creator's picks, or says there is none", () => {
    const named = data.counters.filter((c) => c.picks.length);
    expect([data.counters.length, named.length, data.counters.reduce((n, c) => n + c.picks.length, 0)]).toEqual([162, 127, 434]);
    // Every champion with a chapter in the support video is answered: named picks or none.
    expect(data.counters.filter((c) => c.role === "SUPPORT").map((c) => c.champion).sort()).toEqual(data.tips.filter((t) => t.video === SUPPORT).map((t) => t.champion).sort());
    expect(data.counters.filter((c) => c.role === "MID").map((c) => c.champion)).toEqual(data.tips.filter((t) => t.video === MID).map((t) => t.champion));
    expect(data.counters.filter((c) => c.role === "TOP").map((c) => c.champion)).toEqual(data.tips.filter((t) => t.video === TOP).map((t) => t.champion));
    for (const c of data.counters) {
      const chapter = data.tips.findIndex((t) => t.video === c.video && t.champion === c.champion);
      for (const p of c.picks) {
        expect(roster(c.role), `${p.champion} into ${c.champion}`).toContain(p.champion);
        expect(p.champion).not.toBe(c.champion);
        expect(p.t).toBeLessThan(data.videos[c.video].duration);
        // The link opens inside that champion's own chapter; Yuumi's chapter names her into four others.
        if (chapter >= 0 && p.champion !== "yuumi") {
          expect(p.t, c.champion).toBeGreaterThan(data.tips[chapter].t!);
          const next = data.tips.slice(chapter + 1).find((t) => t.video === c.video);
          if (next) expect(p.t, c.champion).toBeLessThanOrEqual(next.t! + 2);
        }
      }
    }
    const into = (id: string) => data.counters.find((c) => c.champion === id && c.role === "SUPPORT")!.picks.map((p) => p.champion);
    expect(into("nautilus")).toEqual(["rell", "renata-glasc"]);
    expect(into("blitzcrank")).toEqual(["braum", "leona", "alistar"]);
    for (const id of ["bard", "janna", "lulu", "nami", "thresh"]) expect(into(id), id).toEqual([]);
    expect(data.countersLeftOut.map((x) => x.named)).toEqual(expect.arrayContaining(["Galio", "Sylas"]));
  });
});

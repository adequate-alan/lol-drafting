// The Jungle matchup read (alan, 2027-01-01): five jungle types from one creator video, on jungle cards and under the
// Draft Room board. Source first and attributed, creator-named filings apart from kit filings, tendencies never turned
// into counters, ranked data kept separate, and nothing scored.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { JungleTypeLine } from "@/components/JungleTypeLine";
import { OverviewCounters } from "@/components/drawer/OverviewCounters";
import { JunglePairRead } from "@/components/drawer/JungleRead";
import { laneAdvice } from "@/lib/champion-tips";
import { getDraftData } from "@/lib/data";
import { ARCHETYPES, CHART_NOTE, FILING, INTERPRETED_NOTE, jungleGuide, jungleMeeting, kitTypes, typeMeeting, type Side } from "@/lib/jungle-guide";
import { archetypeFacts } from "@/lib/jungle-kits";
import { matchupBook } from "@/lib/matchup-kits";
import { overviewCounters } from "@/lib/overview-counters";
import { recommend } from "@/lib/recommend";
import { Files, ROLES, type Role } from "@/lib/schema";
import { namedPairs, videoCounters } from "@/lib/video-counters";

const text = (f: string) => readFileSync(join(process.cwd(), "data", f), "utf8");
const file = Files["jungle-guide.json"].parse(JSON.parse(text("jungle-guide.json")));
const champions = Files["champions.json"].parse(JSON.parse(text("champions.json")));
const { dpm } = Files["counters.json"].parse(JSON.parse(text("counters.json")));
const rawTips = Files["champion-tips.json"].parse(JSON.parse(text("champion-tips.json")));
const facts = archetypeFacts(champions);
const g = jungleGuide(file, facts);
const names = Object.fromEntries(champions.map((c) => [c.id, c.name]));
const nameOf = (id: string) => names[id] ?? id;
const junglers = champions.filter((c) => c.roles.includes("JUNGLE")).map((c) => c.id).sort();
const measured = overviewCounters(champions, dpm, undefined, namedPairs(rawTips));
const clean = (h: string) => h.replaceAll("&#x27;", "'").replaceAll("&amp;", "&");
const card = (id: string, role: Role, data = measured, withGuide = true) => clean(renderToStaticMarkup(createElement(OverviewCounters, {
  data, video: videoCounters(rawTips, data), tips: laneAdvice(rawTips), book: matchupBook(champions), jungle: withGuide ? g : undefined, id, role, nameOf })));
const line = (mine?: string, theirs?: string, unconfirmed = false) => clean(renderToStaticMarkup(createElement(JungleTypeLine, { guide: g, mine, theirs, names, unconfirmed })));
const pair = (me: string, them: string) => clean(renderToStaticMarkup(createElement(JunglePairRead, { guide: g, me, them, nameOf })));
const seconds = (href: string) => Number(new URL(href).searchParams.get("t")!.replace("s", ""));
const SPOKEN = ["chogath", "hecarim", "khazix", "lee-sin", "master-yi", "nunu-willump", "qiyana", "sejuani", "skarner"];

describe("source provenance", () => {
  it("credits one video, and every claim links to a moment inside it", () => {
    expect(file.video).toMatchObject({ creator: "TheRealRaven", url: "https://www.youtube.com/watch?v=jgHpbaX9wYE", uploaded: "2026-10-31", captions: "auto" });
    const credits = [g.intro, ...ARCHETYPES.flatMap((t) => [g.types[t].credit, g.types[t].play.credit, g.types[t].risk.credit]), ...g.grid.map((x) => x.credit),
      ...g.examples.map((e) => e.credit), ...g.core.map((c) => c.credit), ...Object.values(g.filed).flatMap((f) => (f.credit ? [f.credit] : []))];
    for (const c of credits) {
      expect(c.href.startsWith("https://www.youtube.com/watch?v=jgHpbaX9wYE&t=")).toBe(true);
      expect(seconds(c.href)).toBeLessThan(file.video.duration);
      expect(c.creator).toBe("TheRealRaven");
    }
  });

  it("files as the creator's only the junglers named aloud while the on-screen chart is unread", () => {
    expect(file.review).toEqual({ from: "review-notes", providedOn: "2027-01-01", chart: "not-inspected" });
    expect(file.champions.map((c) => c.champion).sort()).toEqual(SPOKEN);
    expect(Object.keys(g.filed).filter((id) => g.filed[id].basis === "named").sort()).toEqual(SPOKEN);
    for (const id of SPOKEN) expect(g.filed[id].credit, id).toBeDefined();
    for (const id of junglers.filter((j) => !SPOKEN.includes(j))) expect(g.filed[id], id).toMatchObject({ basis: "kit" }), expect(g.filed[id].credit).toBeUndefined();
  });

  it("stores no transcript, no win rate and no statistic from the video", () => {
    const raw = text("jungle-guide.json");
    const body = JSON.stringify({ ...file, note: "", leftOut: [] });
    expect(body).not.toMatch(/\d\s?%|win rate|winrate/i);
    expect(file.leftOut.map((l) => l.at)).toContain(281); // the Master+ figure is recorded as left out, not shown
    expect(raw.length).toBeLessThan(9000); // paraphrased notes, not captions
    expect(readdirSync(join(process.cwd(), "data")).filter((f) => /\.(vtt|srt|mp4|webm)$/.test(f))).toEqual([]);
  });
});

describe("role-specific claims", () => {
  it("files every roster jungler and no one else", () => {
    expect(Object.keys(g.filed).sort()).toEqual(junglers);
    for (const c of file.champions) expect(junglers, c.champion).toContain(c.champion);
    for (const e of file.examples) for (const id of [e.a, e.b]) expect(junglers, id).toContain(id);
  });

  it("shows the read on a jungle card only, never on the same champion's lane card", () => {
    expect(card("qiyana", "JUNGLE")).toContain("jungle matchup read");
    expect(card("qiyana", "MID")).not.toMatch(/jungle matchup read|Jungle type read|jgHpbaX9wYE/);
    expect(card("poppy", "TOP")).not.toMatch(/jungle matchup read|jgHpbaX9wYE/);
    expect(card("ahri", "MID")).not.toContain("jgHpbaX9wYE");
    expect(line("ahri", "lee-sin")).toBe(""); // a non-jungler in the jungle slot gets no read
  });

  it("adds no jungle counter pick to the videos' named picks", () => {
    expect(rawTips.counters.filter((c) => c.role === "JUNGLE")).toEqual([]);
    expect(videoCounters(rawTips, measured).named.filter((p) => p.role === "JUNGLE")).toEqual([]);
    const h = card("hecarim", "JUNGLE");
    expect(h).not.toMatch(/Ranked agrees|Ranked differs/); // those tags belong to a named pick, and the jungle guide names none
    expect(h).toContain("No champion here is named as a pick into Hecarim in the reviewed captions");
  });
});

describe("named, hybrid and unfiled junglers", () => {
  it("keeps the creator's filing for the named junglers, overlaps included", () => {
    expect(g.filed["lee-sin"].types).toEqual(["tempo"]);
    expect(g.filed["master-yi"].types).toEqual(["farm"]);
    expect(g.filed.hecarim.types).toEqual(["skirmish"]);
    expect(g.filed["nunu-willump"].types).toEqual(["tank", "tempo"]);
    expect(g.filed.chogath.types).toEqual(["tank", "farm"]);
    expect(g.filed.khazix.types).toEqual(["assassin"]);
    const h = card("nunu-willump", "JUNGLE");
    for (const s of ["Tank", "Tempo ganker", "Named in the video", "As tank: ", "As tempo ganker: "]) expect(h).toContain(s);
    expect(h).not.toContain("From the kit</span>");
  });

  it("files the rest from the stored kit by one rule, says so, and agrees with the video wherever both speak", () => {
    for (const id of SPOKEN) expect(kitTypes(facts[id]!).some((t) => g.filed[id].types.includes(t)), id).toBe(true);
    expect(g.filed.elise).toEqual({ types: ["tempo", "assassin"], basis: "kit" }); // a kit hybrid
    expect(g.filed.vi).toEqual({ types: ["tempo"], basis: "kit" });
    for (const f of Object.values(g.filed)) expect(f.types.length).toBeLessThanOrEqual(2);
    const h = card("elise", "JUNGLE");
    expect(h).toContain("From the kit");
    expect(h).toContain("Elise is not named in the reviewed captions. Filed from the stored kit values, which support two types");
    expect(h).not.toContain("Named in the video</span>");
    expect(FILING).toEqual({ tankFrontline: 3, assassinBurst: 3, farmDemand: 3, tempoEarly: 3, tempoDemand: 1, skirmishDps: 2 });
  });

  it("leaves a jungler unfiled when the kit settles nothing, and gives no read for it", () => {
    const none = junglers.filter((id) => !g.filed[id].types.length);
    expect(none).toContain("wukong");
    expect(none.length).toBeGreaterThan(0);
    expect(kitTypes({ frontline: 2, burst: 2, sustained: 1, early: 2, late: 2, demand: 1, start: "primary" })).toEqual([]);
    const m = jungleMeeting(g, "wukong", "lee-sin");
    expect(m).toMatchObject({ reads: [], lean: "unfiled" });
    const h = card("wukong", "JUNGLE");
    expect(h).toContain("Not filed. Wukong is not named in the reviewed captions");
    expect(h).not.toContain("Into each type");
    expect(line("wukong", "lee-sin")).toContain("Type not filed");
    expect(pair("lee-sin", "wukong")).toContain("Wukong is not filed");
    expect(jungleGuide(file, { ...facts, wukong: undefined }).filed.wukong).toEqual({ types: [], basis: "kit" }); // no stored kit at all
  });
});

describe("mirrored direction", () => {
  const flip: Record<Side | "unfiled", Side | "unfiled"> = { me: "them", them: "me", depends: "depends", unsaid: "unsaid", unfiled: "unfiled" };

  it("reads every pair of types the same from both sides, and never fills in what the video leaves unsaid", () => {
    const said = new Set<string>();
    for (const a of ARCHETYPES) for (const b of ARCHETYPES) {
      const m = typeMeeting(g, a, b), r = typeMeeting(g, b, a);
      expect(r.side, `${a} ${b}`).toBe(flip[m.side]);
      expect(r.text).toBe(m.text);
      if (m.side !== "unsaid") said.add([a, b].sort().join());
      if (a === b) expect(["depends", "unsaid"]).toContain(m.side); // a mirror never has a favored side
    }
    expect(said.size).toBe(file.grid.length);
    expect(new Set(file.grid.map((x) => [x.a, x.b].sort().join())).size).toBe(file.grid.length); // each pair once
    expect(typeMeeting(g, "tempo", "assassin").side).toBe("unsaid");
    expect(typeMeeting(g, "tank", "tank").side).toBe("unsaid");
  });

  it("turns every jungler pair round cleanly, the creator's examples included", () => {
    for (const a of junglers) for (const b of junglers) {
      const m = jungleMeeting(g, a, b), r = jungleMeeting(g, b, a);
      expect(r.lean, `${a} ${b}`).toBe(flip[m.lean]);
      expect(r.backing).toBe(m.backing);
      expect(!!r.example).toBe(!!m.example);
    }
    expect(jungleMeeting(g, "hecarim", "qiyana")).toMatchObject({ lean: "me", backing: "named", example: { lean: "me", scope: "early fights" } });
    expect(jungleMeeting(g, "qiyana", "hecarim")).toMatchObject({ lean: "them", example: { lean: "them" } });
    expect(jungleMeeting(g, "khazix", "qiyana")).toMatchObject({ lean: "depends", example: { lean: "none" } });
    expect(jungleMeeting(g, "khazix", "khazix").example).toBeUndefined();
    expect(jungleMeeting(g, "lee-sin", "master-yi")).toMatchObject({ lean: "me", backing: "named" });
    expect(jungleMeeting(g, "lee-sin", "vi")).toMatchObject({ lean: "unsaid", backing: "mixed" }); // a tempo mirror the video doesn't cover
  });

  it("says depends when a jungler's two types point different ways", () => {
    const m = jungleMeeting(g, "chogath", "khazix"); // tank holds up into an assassin, a farmer is punished by one
    expect(m.reads.map((r) => r.side)).toEqual(["me", "them"]);
    expect(m.lean).toBe("depends");
  });
});

describe("ranked data stays separate, with honest fallbacks", () => {
  it("keeps the type read free of any figure and the ranked rows with their patch, sample and bar", () => {
    const h = card("lee-sin", "JUNGLE");
    const [guide, ranked] = h.split('<div class="oc-group oc-data">');
    expect(guide).not.toMatch(/\d%|dpm\.lol|ranked games/i);
    expect(guide).toContain("Ranked data is kept apart, below");
    expect(ranked).toMatch(/Patch <span class="tnum">26\.24<\/span> · Emerald\+/);
    expect(ranked).toContain("Ranked results measure full games. The guide covers jungle types and labels the creator's specific examples.");
    for (const block of ranked.split('class="oc-informed jr-pair"').slice(1).map((b) => b.slice(0, b.indexOf("</div>")))) {
      expect(block).toContain("Jungle type read");
      expect(block).not.toMatch(/\d%|dpm\.lol/i);
      expect(block).toContain("never sees the win rate");
    }
    const by = measured.by["lee-sin|JUNGLE"];
    for (const r of [...by.strong, ...by.weak]) expect(r[2]).toBeGreaterThanOrEqual(300);
    expect(new Set(dpm.map((r) => r.patch))).toEqual(new Set(["16.24"])); // the 26.24 collection stays as it is
  });

  it("still gives the type read when there is no ranked sample, and says the sample is missing", () => {
    const empty = overviewCounters(champions, [], undefined, namedPairs(rawTips));
    const h = card("master-yi", "JUNGLE", empty);
    expect(h).toContain("Power farmer");
    expect(h).toContain("Not enough ranked games to name a jungle counter for Master Yi.");
    expect(h).not.toMatch(/\d%/);
  });

  it("falls back to the plain kit read when no guide is loaded, and says no video applies", () => {
    const h = card("vi", "JUNGLE", measured, false);
    expect(h).toContain("No video covers junglers");
    expect(h).not.toContain("youtube.com");
  });

  it("words a type read as a tendency, never as a counter or a pick", () => {
    const all = [pair("lee-sin", "master-yi"), pair("hecarim", "qiyana"), pair("khazix", "qiyana"), card("khazix", "JUNGLE"), line("lee-sin", "master-yi")].join(" ");
    expect(all).toContain("A tendency between types, not a counter pick.");
    expect(all).not.toMatch(/hard counter|always wins|guaranteed|Counter<\/span>|best pick/i);
    expect(pair("hecarim", "qiyana")).toMatch(/TheRealRaven's example, about early fights\.[\s\S]*not a promise of the game/);
    expect(pair("lee-sin", "master-yi")).toContain("Lee Sin is named aloud in the video as tempo ganker. Master Yi is named aloud in the video as power farmer.");
    expect(pair("lee-sin", "vi")).toContain("Vi is filed as tempo ganker from the stored kit, and is not named in the reviewed captions.");
  });
});

describe("attribution while the chart is unverified", () => {
  const everything = () => [...junglers.map((id) => card(id, "JUNGLE")), pair("lee-sin", "vi"), pair("vi", "wukong"), pair("hecarim", "qiyana"), line("vi", "wukong"), line("lee-sin", "master-yi")].join(" ");

  it("never claims the video leaves a champion or a pair out: only the captions were reviewed", () => {
    const all = everything();
    expect(all).not.toMatch(/video doesn't name|doesn't name|not by the video|not the video|no video names|video names no|video doesn't say/i);
    for (const s of ["is not named in the reviewed captions", "Not a named matchup in the reviewed captions", "From the kit, not named in the reviewed captions:"]) expect(all).toContain(s);
    expect(all).not.toMatch(/None of these is a named matchup|Beyond the example/);
  });

  it("never denies a pair the creator names: the Hecarim into Qiyana ranked chip shows the example, its early-fight scope and the ranked source", () => {
    const by = measured.by["hecarim|JUNGLE"];
    expect(by.strong[0][0]).toBe("qiyana"); // the first Strong against chip on Hecarim's jungle card
    const h = card("hecarim", "JUNGLE"), ranked = h.split('<div class="oc-group oc-data">')[1];
    const at = ranked.indexOf('aria-label="Hecarim into Qiyana"');
    expect(at).toBeGreaterThan(0);
    const chip = ranked.slice(at, ranked.indexOf('aria-label="Hecarim into', at + 10));
    // The creator's example with its qualifier.
    expect(chip).toContain("TheRealRaven's example, about early fights.");
    expect(chip).toContain("Hecarim is favored in the early fights. It is about those fights, not a promise of the game.");
    expect(chip).toContain("The creator names this pair as an example about early fights, not a full-game or pick prediction.");
    expect(chip).toMatch(/jgHpbaX9wYE&t=241s/);
    expect(chip).toContain(CHART_NOTE);
    // The ranked figure, apart from the read, with its patch, bracket, sample and source.
    expect(chip).toMatch(/Hecarim wins 55\.\d% into Qiyana<\/b>[\s\S]*<span class="tnum">5,299<\/span> ranked games as jungle/);
    expect(chip).toMatch(/Patch <span class="tnum">26\.24<\/span> · Emerald\+ · collected/);
    expect(chip).toContain("https://dpm.lol/champions/");
    const read = chip.slice(chip.indexOf('class="oc-informed jr-pair"'), chip.indexOf("<details"));
    expect(read).not.toMatch(/\d%|dpm\.lol/);
    // Nothing on the card denies that the pair is named.
    expect(chip).not.toMatch(/not a named matchup|no video names|Beyond the example/i);
    expect(h).not.toMatch(/None of these is a named matchup|no video names|Beyond the example/i); // no blanket line over the whole ranked group
    expect(ranked).toContain("Ranked results measure full games. The guide covers jungle types and labels the creator's specific examples.");
    // The mirror and the other example hold the same way; a pair with no example still says it is not a named matchup.
    expect(pair("qiyana", "hecarim")).toContain("an example about early fights, not a full-game or pick prediction");
    expect(pair("khazix", "qiyana")).toContain("an example about whoever gets the lead, not a full-game or pick prediction");
    for (const p of [pair("hecarim", "qiyana"), pair("khazix", "qiyana")]) expect(p).not.toMatch(/not a named matchup/i);
    expect(pair("hecarim", "sejuani")).toContain("Not a named matchup in the reviewed captions");
  });

  it("states that the on-screen chart was not verified, on every jungle card and every pair read", () => {
    expect(CHART_NOTE).toBe("Read from the video's captions. Its on-screen chart was not verified.");
    for (const id of junglers) expect(card(id, "JUNGLE").split('<div class="oc-group oc-data">')[0], id).toContain(`${CHART_NOTE} Only junglers named aloud are marked as named.`);
    for (const h of [pair("lee-sin", "master-yi"), pair("vi", "wukong")]) expect(h).toContain(CHART_NOTE); // the Draft Room popover renders this same pair read
    const read = jungleGuide({ ...file, review: { ...file.review, chart: "inspected" } }, facts); // the note goes once the chart is read
    expect(clean(renderToStaticMarkup(createElement(JunglePairRead, { guide: read, me: "lee-sin", them: "master-yi", nameOf })))).not.toContain("chart");
  });

  it("keeps the nine spoken names labelled as named, and no one else", () => {
    for (const id of junglers) {
      const h = card(id, "JUNGLE"), own = h.slice(0, h.indexOf("Into each type") > 0 ? h.indexOf("Into each type") : h.indexOf("What outweighs"));
      expect(own.includes("Named in the video</span>"), id).toBe(SPOKEN.includes(id));
      expect(own.includes(`${names[id]} is named aloud in the video`), id).toBe(SPOKEN.includes(id));
    }
  });

  it("marks exactly the three interpreted type relationships as interpretation, both ways round, and changes no tendency", () => {
    const key = (a: string, b: string) => [a, b].sort().join();
    expect(file.grid.filter((x) => x.reading).map((x) => key(x.a, x.b)).sort()).toEqual([key("farm", "skirmish"), key("skirmish", "tank"), key("farm", "tank")].sort());
    for (const a of ARCHETYPES) for (const b of ARCHETYPES) expect(!!typeMeeting(g, a, b).interpreted, `${a} ${b}`).toBe(!!typeMeeting(g, b, a).interpreted);
    expect(file.grid.map((x) => `${x.a}>${x.b}:${x.side}`)).toEqual(["tempo>farm:a", "tempo>tank:a", "tempo>skirmish:depends", "farm>skirmish:b", "farm>tank:depends", "farm>assassin:b",
      "skirmish>tank:a", "skirmish>assassin:a", "tank>assassin:a", "assassin>assassin:depends"]);
    expect(pair("master-yi", "hecarim")).toContain(INTERPRETED_NOTE); // farmer into skirmisher
    expect(pair("hecarim", "sejuani")).toContain(INTERPRETED_NOTE); // skirmisher into tank
    expect(pair("sejuani", "master-yi")).toContain(INTERPRETED_NOTE); // tank into farmer
    expect(pair("lee-sin", "master-yi")).not.toContain(INTERPRETED_NOTE); // tempo into farmer is said directly
    expect(pair("khazix", "sejuani")).not.toContain(INTERPRETED_NOTE);
    const yi = card("master-yi", "JUNGLE").split('<div class="oc-group oc-data">')[0];
    expect(yi.split(INTERPRETED_NOTE).length - 1).toBe(2); // into skirmishers and into tanks, nowhere else
  });
});

describe("Draft Room", () => {
  it("shows the line only when both junglers are known, and marks a likely opponent", () => {
    expect(line("lee-sin", undefined)).toBe("");
    expect(line(undefined, "master-yi")).toBe("");
    const h = line("lee-sin", "master-yi", true);
    for (const s of ["Jungle read", "By type: Tempo ganker into power farmer", "Tends ahead", "likely opponent"]) expect(h).toContain(s);
    expect(line("hecarim", "qiyana")).toMatch(/By type: Skirmisher into assassin · Tends ahead[\s\S]*creator example inside/);
    expect(h).not.toContain("creator example");
    expect(line("lee-sin", "master-yi")).not.toContain("likely opponent");
    expect(line("master-yi", "lee-sin")).toContain("Tends behind");
  });

  it("changes no recommendation: the guide is never an input, whatever it says", () => {
    const data = getDraftData();
    const boards: [Partial<Record<Role, string>>, string[]][] = [
      [{ JUNGLE: "lee-sin" }, ["master-yi"]], [{ JUNGLE: "master-yi", MID: "ahri" }, ["lee-sin", "aatrox"]], [{ TOP: "aatrox", BOT: "caitlyn" }, ["hecarim", "qiyana"]],
      [{ JUNGLE: "khazix", SUPPORT: "nautilus", BOT: "kaisa" }, ["qiyana", "orianna", "jinx"]], [{}, ["sejuani"]], [{ JUNGLE: "wukong" }, ["nunu-willump"]],
    ];
    // Every tendency turned round and every filing emptied: the ranking must not move, because it never reads the guide.
    const turned = { ...data, jungleGuide: { ...data.jungleGuide, grid: data.jungleGuide.grid.map((x) => ({ ...x, side: x.side === "a" ? "b" as const : "a" as const })), filed: {} } };
    for (const [draft, enemy] of boards) {
      const rows = (d: typeof data) => ROLES.map((r) => (recommend(draft, enemy, d, Infinity)[r] ?? []).map(({ champion, score, fixes, bestFix }) => ({ champion, score, fixes, bestFix })));
      const base = rows(data);
      expect(rows(turned)).toEqual(base);
      expect(base.flat().length).toBeGreaterThan(0);
    }
    const lib = join(process.cwd(), "lib");
    const scoring = ["recommend.ts", "evaluate.ts", "counters.ts", "candidates.ts", "suggest.ts", "starting-picks.ts", "enemy-roles.ts", ...readdirSync(join(lib, "model-v2")).map((f) => `model-v2/${f}`)];
    for (const f of scoring) expect(readFileSync(join(lib, f), "utf8"), f).not.toMatch(/jungle-guide|jungleGuide/);
  }, 30000); // six boards ranked twice over every role

  it("changes no role, tier or saved record", () => {
    // The guide's nine named junglers were all junglers before it: it adds no role, and the pool and saved files don't mention it.
    for (const f of ["pool.json", "mid-jungle.json", "top.json", "bot-pairings.json", "counters.json", "champion-tips.json"]) expect(text(f), f).not.toContain("jgHpbaX9wYE");
  });
});

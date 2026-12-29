// The bot lane duo guide in Synergies (alan, 2026-12-29): two questions sort a duo into one of five types, each with what to
// do early and what to avoid. TheRealRaven's reading, attributed; the ADC side is the lane type the site already files
// (data/champion-tips.json), the support side is data/duo-types.json. Display only: it reads saved pairings to name them and
// never scores, orders or changes one, and a pair the two questions can't settle is shown both ways instead of guessed.
import type { ChampionTips, DuoTypes } from "./schema";

export type DuoType = "kill" | "teamfight" | "poke" | "scaling" | "bully";
export const DUO_TYPES: DuoType[] = ["kill", "teamfight", "poke", "scaling", "bully"];
export interface Moment { time: string; href: string }
export interface Said { text: string; at: Moment }
export type EdgeSide = "us" | "them" | "close" | "unsaid";
export interface DuoGuide {
  creator: string; title: string; asked: Record<keyof DuoTypes["questions"], Moment>;
  types: Record<DuoType, { label: string; goal: string; at: Moment; early: Said; avoid: Said; examples: [string, string][] }>;
  adc: Record<string, { type: string; label: string; when: "now" | "later"; early: boolean; also?: { label: string; when: "now" | "later" }; video: boolean }>;
  support: Record<string, { starts: "yes" | "no" | "depends"; kind: string; video: boolean; why?: string }>;
  matchups: { a: DuoType; b: DuoType; lane: { side: "a" | "b" | "close" | "unsaid" } & Said; game: { side: "a" | "b" | "close" | "unsaid" } & Said }[];
  versus: ({ me: DuoType; them: DuoType } & Said)[];
  pairs: ({ adc: string; support: string } & Said)[];
}

export function duoGuide(file: DuoTypes, tips: Pick<ChampionTips, "playing" | "laneTypes">): DuoGuide {
  const at = (t: number): Moment => { const u = new URL(file.video.url); u.searchParams.set("t", `${t}s`); return { time: `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`, href: u.toString() }; };
  const said = (m: { text: string; t: number }): Said => ({ text: m.text, at: at(m.t) });
  const lane = (k: ChampionTips["playing"][number]["type"]) => ({ label: tips.laneTypes.types[k]!.label, when: file.timing[k]! });
  return {
    creator: file.video.creator, title: file.video.title,
    asked: Object.fromEntries(Object.entries(file.questions).map(([k, t]) => [k, at(t)])) as DuoGuide["asked"],
    types: Object.fromEntries(DUO_TYPES.map((k) => { const x = file.types[k]!; return [k, { label: x.label, goal: x.goal, at: at(x.t), early: said(x.early), avoid: said(x.avoid), examples: x.examples as [string, string][] }]; })) as unknown as DuoGuide["types"],
    adc: Object.fromEntries(tips.playing.map((p) => [p.champion, { type: p.type, ...lane(p.type), early: p.type === "early", ...(p.also && { also: lane(p.also) }), video: p.video }])),
    support: Object.fromEntries(file.supports.map((s) => [s.champion, { starts: s.starts, kind: s.kind, video: !!s.video, why: s.why }])),
    matchups: file.matchups.map((m) => ({ a: m.a, b: m.b, lane: { side: m.lane.side, ...said(m.lane) }, game: { side: m.game.side, ...said(m.game) } })),
    versus: file.versus.map((v) => ({ me: v.me, them: v.them, ...said(v) })),
    pairs: file.pairs.map((p) => ({ adc: p.adc, support: p.support, ...said(p) })),
  };
}

/** The type two answers give: engage now, engage later, no engage now, no engage later; an enchanter beside an early-pressure
 *  ADC is the exception, a lane bully. `types` holds two when the support depends, none when either champion is not filed. */
export interface DuoRead { types: DuoType[]; adc?: DuoGuide["adc"][string]; support?: DuoGuide["support"][string] }
export function duoRead(g: DuoGuide, adc?: string, support?: string): DuoRead {
  const a = adc ? g.adc[adc] : undefined, s = support ? g.support[support] : undefined;
  if (!a || !s) return { types: [], adc: a, support: s };
  const start: DuoType = a.when === "now" ? "kill" : "teamfight";
  const wait: DuoType = a.when === "later" ? "scaling" : a.early && s.kind === "Enchanter" ? "bully" : "poke";
  return { types: s.starts === "yes" ? [start] : s.starts === "no" ? [wait] : [start, wait], adc: a, support: s };
}

export interface DuoMeeting { lane: { side: EdgeSide } & Said; game: { side: EdgeSide } & Said; plan?: Said }
/** How two duo types meet, read from our side. Two of the same type: the video says nothing, so neither does this. */
export function duoMeeting(g: DuoGuide, us: DuoType, them: DuoType): DuoMeeting | undefined {
  const m = g.matchups.find((x) => (x.a === us && x.b === them) || (x.a === them && x.b === us));
  if (!m) return undefined;
  const turn = (e: (typeof m)["lane"]) => ({ text: e.text, at: e.at, side: (e.side === "a" || e.side === "b" ? ((e.side === "a") === (m.a === us) ? "us" : "them") : e.side) as EdgeSide });
  const plan = g.versus.find((v) => v.me === us && v.them === them);
  return { lane: turn(m.lane), game: turn(m.game), plan: plan && { text: plan.text, at: plan.at } };
}

export const duoPair = (g: DuoGuide, adc: string, support: string) => g.pairs.find((p) => p.adc === adc && p.support === support);

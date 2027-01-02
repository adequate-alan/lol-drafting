// The Jungle matchup read (alan, 2027-01-01): TheRealRaven's five jungle types and how they tend to meet, on a jungler's
// card and under the Draft Room board when both junglers are known. The video teaches types and in-game goals, not
// champion-into-champion counters, so everything here is a tendency between types:
//   named  the video names the jungler aloud under that type, with the moment (read from its captions)
//   kit    filed from the stored kit values by the rule below (General Draft Logic, kits unreviewed by alan)
//   none   the kit settles no type: shown as not filed, never guessed
// A jungler can hold two types. The read never sees a win rate, is never turned into a counter pick and is the same claim
// from either side. Display only: no score, ranking, saved pairing, pool tier or Counter label reads this file.
// Pure (no kit import), so the Draft Room can read it in the browser; lib/jungle-kits.ts builds the kit facts.
import type { JungleGuideFile } from "./schema";

export type Archetype = "tempo" | "farm" | "skirmish" | "tank" | "assassin";
export const ARCHETYPES: Archetype[] = ["tempo", "farm", "skirmish", "tank", "assassin"];

/** The stored kit values the filing rule reads, for the jungle role. */
export interface ArchetypeFacts { frontline: number; burst: number; sustained: number; early: number; late: number; demand: number; start: "primary" | "catch" | "follow-up" | "none" }

/** Every threshold of the kit filing in one place. Values are the 0 to 3 kit heuristics. */
export const FILING = {
  tankFrontline: 3, // tank: frontline 3
  assassinBurst: 3, // assassin: burst 3 with no frontline
  farmDemand: 3, // farmer: resource demand 3, or a weak early curve (1 or less) with a late curve of 3
  tempoEarly: 3, tempoDemand: 1, // tempo: early curve 3, resource demand 1 or less, and crowd control to start or catch
  skirmishDps: 2, // skirmisher: sustained damage 2+ with frontline 1 or 2
} as const;

/** The types the stored kit supports, in the fixed order. None: the kit settles nothing. */
export function kitTypes(f: ArchetypeFacts): Archetype[] {
  const is: Record<Archetype, boolean> = {
    tempo: f.early >= FILING.tempoEarly && f.demand <= FILING.tempoDemand && (f.start === "primary" || f.start === "catch"),
    farm: f.demand >= FILING.farmDemand || (f.early <= 1 && f.late >= 3),
    skirmish: f.sustained >= FILING.skirmishDps && f.frontline >= 1 && f.frontline <= 2,
    tank: f.frontline >= FILING.tankFrontline,
    assassin: f.burst >= FILING.assassinBurst && f.frontline === 0,
  };
  return ARCHETYPES.filter((t) => is[t]);
}

/** A link to the video at one moment: the shape the card's "Watch at" link takes, kept here so this file reads no lane advice. */
export interface Credit { creator: string; title: string; uploaded?: string; time: string; href: string }
export interface Said { text: string; credit: Credit }
/** How one jungler is filed. `types` empty: not filed. `credit`: the moment the video names it (named only). */
export interface Filing { types: Archetype[]; basis: "named" | "kit"; credit?: Credit; note?: string }
export type Side = "me" | "them" | "depends" | "unsaid";
export interface JungleGuide {
  creator: string; title: string; uploaded: string; chart: "not-inspected" | "inspected";
  intro: Credit; // where the five types are introduced
  types: Record<Archetype, { label: string; plural: string; goal: string; credit: Credit; play: Said; risk: Said }>;
  grid: { a: Archetype; b: Archetype; side: "a" | "b" | "depends"; text: string; credit: Credit; interpreted?: true }[]; // interpreted: our reading of the guidance, not a direct statement
  filed: Record<string, Filing>; // every jungler on the roster, and no one else
  examples: { a: string; b: string; lean: "a" | "b" | "none"; scope: string; text: string; credit: Credit }[];
  core: Said[];
}

const two = (n: number) => String(n).padStart(2, "0");

/** `facts`: kit facts for every champion listed as a jungler. A named jungler keeps the video's filing, whatever its kit. */
export function jungleGuide(file: JungleGuideFile, facts: Record<string, ArchetypeFacts | undefined>): JungleGuide {
  const credit = (t: number): Credit => {
    const u = new URL(file.video.url); u.searchParams.set("t", `${t}s`);
    return { creator: file.video.creator, title: file.video.title, uploaded: file.video.uploaded, time: `${Math.floor(t / 60)}:${two(t % 60)}`, href: u.toString() };
  };
  const said = (m: { text: string; t: number }): Said => ({ text: m.text, credit: credit(m.t) });
  const named = new Map(file.champions.map((c) => [c.champion, c]));
  return {
    creator: file.video.creator, title: file.video.title, uploaded: file.video.uploaded, chart: file.review.chart, intro: credit(file.intro),
    types: Object.fromEntries(ARCHETYPES.map((k) => { const x = file.types[k]!; return [k, { label: x.label, plural: x.plural, goal: x.goal, credit: credit(x.t), play: said(x.play), risk: said(x.risk) }]; })) as JungleGuide["types"],
    grid: file.grid.map(({ t, reading, ...g }) => ({ ...g, credit: credit(t), ...(reading && { interpreted: true as const }) })),
    filed: Object.fromEntries(Object.keys(facts).sort().map((id): [string, Filing] => {
      const n = named.get(id), f = facts[id];
      return [id, n ? { types: n.types, basis: "named", credit: credit(n.t), ...(n.note && { note: n.note }) } : { types: f ? kitTypes(f) : [], basis: "kit" }];
    })),
    examples: file.examples.map(({ t, ...e }) => ({ ...e, credit: credit(t) })),
    core: file.core.map(said),
  };
}

/** How two types meet, read from `me`. A pair the video doesn't speak to is unsaid, never filled in. */
export function typeMeeting(g: JungleGuide, me: Archetype, them: Archetype): { side: Side; text?: string; credit?: Credit; interpreted?: true } {
  const m = g.grid.find((x) => (x.a === me && x.b === them) || (x.a === them && x.b === me));
  if (!m) return { side: "unsaid" };
  const side: Side = m.side === "depends" || m.a === m.b ? "depends" : (m.side === "a") === (m.a === me) ? "me" : "them";
  return { side, text: m.text, credit: m.credit, ...(m.interpreted && { interpreted: true as const }) };
}

export interface TypeRead { as: Archetype; into: Archetype; side: Side; text?: string; credit?: Credit; interpreted?: true }
export interface JungleMeeting {
  mine?: Filing; theirs?: Filing; // undefined: not a jungler on this roster
  reads: TypeRead[]; // one per pair of types the two hold; empty when either is not filed
  lean: Side | "unfiled"; // all the reads together: one way only when every read that speaks agrees
  example?: { text: string; scope: string; lean: "me" | "them" | "none"; credit: Credit }; // the video uses this very pair
  backing: "named" | "mixed" | "kit"; // both filings from the video, one of them, or neither
}

/** The read for `me` into `them`, both as junglers. */
export function jungleMeeting(g: JungleGuide, me: string, them: string): JungleMeeting {
  const mine = g.filed[me], theirs = g.filed[them];
  const reads: TypeRead[] = (mine?.types ?? []).flatMap((as) => (theirs?.types ?? []).map((into) => ({ as, into, ...typeMeeting(g, as, into) })));
  const sides = new Set(reads.map((r) => r.side).filter((s) => s !== "unsaid"));
  const lean: JungleMeeting["lean"] = !reads.length ? "unfiled" : !sides.size ? "unsaid" : sides.size === 1 ? [...sides][0] : "depends";
  const e = me === them ? undefined : g.examples.find((x) => (x.a === me && x.b === them) || (x.a === them && x.b === me));
  const example = e && { text: e.text, scope: e.scope, credit: e.credit, lean: e.lean === "none" ? "none" as const : (e.lean === "a") === (e.a === me) ? "me" as const : "them" as const };
  const n = [mine, theirs].filter((f) => f?.basis === "named").length;
  return { mine, theirs, reads, lean, ...(example && { example }), backing: n === 2 ? "named" : n === 1 ? "mixed" : "kit" };
}

/** The junglers under one type, the video's names apart from the kit filings. */
export function filedUnder(g: JungleGuide, type: Archetype, except?: string): { named: string[]; kit: string[] } {
  const ids = Object.keys(g.filed).filter((id) => id !== except && g.filed[id].types.includes(type));
  return { named: ids.filter((id) => g.filed[id].basis === "named"), kit: ids.filter((id) => g.filed[id].basis === "kit") };
}

/** Said wherever a champion or a pair is not the creator's: the captions were read, the on-screen chart was not, so the
 *  site never claims the video leaves a champion out. */
export const INTERPRETED_NOTE = "An interpretation of the creator's guidance, not a direct statement in the video.";
export const CHART_NOTE = "Read from the video's captions. Its on-screen chart was not verified.";
export const SIDE_LABEL: Record<Side | "unfiled", string> = { me: "Tends ahead", them: "Tends behind", depends: "Depends", unsaid: "Not covered", unfiled: "Type not filed" };

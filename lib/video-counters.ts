// The counters the creators' videos name (TheRealRaven for bot, support and mid, 1King for top), ahead of the ranked rows on a champion card (alan, 2026-12-29: "are these
// counters also reinforced by the video if not i want that reviewed and favor vid side"). Three kinds, never mixed:
//   named     the video names this champion into that one, with the moment it does
//   inferred  only the video's lane-type grid, or a style it names, covers the pair; the lane types are the video's own
//   data only a ranked row no video speaks to
// Each named pair carries its measured row and whether that row backs it, is about even or points the other way. The row is
// never changed, hidden or averaged with the pick. Both directions of a pair are the same claim read from either champion;
// advice on how to trade against a champion is never turned into a pick. Display only: no score, ranking, saved pairing or
// Counter label reads this.
import { creditAt, type Credit } from "./champion-tips";
import { DPM_MIN_GAMES, DPM_MIN_WIN_RATE } from "./counters";
import type { CounterRow, OverviewCounters } from "./overview-counters";
import type { ChampionTips, Role } from "./schema";

/** backs: 52%+ for the named champion; even: inside the band; differs: 48% or less; thin: under 300 games; none: no row. */
export type Verdict = "backs" | "even" | "differs" | "thin" | "none";
export interface NamedPick {
  pick: string; into: string; role: Role;
  why: string; when: string; matched?: string; example?: true; phase?: string;
  credit: Credit; verdict: Verdict;
}
export interface VideoCounters {
  named: NamedPick[];
  none: Record<string, { text: string; credit: Credit }>; // `${champion}|${role}`: the advice where no champion is named into it
  offRole: Record<string, string[]>; // also named into it, but not listed in that role on this site: names only, never a pick
  styles: Record<string, { label: string; why: string; examples: string[]; credit: Credit }>; // a style named into it instead
  lane: { // the bot-lane grid
    types: Record<string, { label: string; into: { type: string; why: string; both?: Credit }[]; none?: string }>; // `into`: the types ahead of it in lane; `both`: goes either way
    filed: Record<string, string>; // only champions the video itself files
    grid: Credit; wholeGame: Credit;
  };
}

const pairKey = (a: string, role: Role, b: string) => `${a}|${role}|${b}`;

/** Every pair a video names, both ways round. */
export function namedPairs(data: ChampionTips): Set<string> {
  return new Set(data.counters.flatMap((c) => c.picks.flatMap((p) => [pairKey(p.champion, c.role, c.champion), pairKey(c.champion, c.role, p.champion)])));
}

export function verdictOf(row: CounterRow | undefined): Verdict {
  if (!row) return "none";
  if (row[2] < DPM_MIN_GAMES) return "thin";
  const bar = Math.round(DPM_MIN_WIN_RATE * 10000);
  return row[1] >= bar ? "backs" : row[1] <= 10000 - bar ? "differs" : "even";
}

export function videoCounters(data: ChampionTips, measured: Pick<OverviewCounters, "pairs">): VideoCounters {
  const { laneTypes } = data;
  const out: VideoCounters = { named: [], none: {}, offRole: {}, styles: {}, lane: { types: {}, filed: {}, grid: creditAt(data, laneTypes.video, laneTypes.grid), wholeGame: creditAt(data, laneTypes.video, laneTypes.wholeGame) } };
  for (const c of data.counters) {
    const key = `${c.champion}|${c.role}`;
    for (const { champion: pick, t, ...rest } of c.picks)
      out.named.push({ pick, into: c.champion, role: c.role, ...rest, credit: creditAt(data, c.video, t), verdict: verdictOf(measured.pairs[pairKey(pick, c.role, c.champion)]) });
    if (c.none) out.none[key] = { text: c.none.text, credit: creditAt(data, c.video, c.none.t) };
    if (c.offRole) out.offRole[key] = c.offRole.map((o) => o.name);
    if (c.style) { const { t, ...rest } = c.style; out.styles[key] = { ...rest, credit: creditAt(data, c.video, t) }; }
  }
  for (const [k, t] of Object.entries(laneTypes.types)) out.lane.types[k] = { label: t!.label, into: t!.into.map(({ depends, ...i }) => ({ ...i, ...(depends && { both: creditAt(data, depends.video, depends.t) }) })), none: t!.none };
  for (const p of data.playing) if (p.video) out.lane.filed[p.champion] = p.type;
  return out;
}

/** Lane types (or a style) as chips: the group, why it is ahead, and its champions. */
export interface TypePick { key: string; label: string; why: string; examples: string[]; credit: Credit; kind: "lane" | "style"; both?: true }
export interface CardVideo { strong: NamedPick[]; weak: NamedPick[]; strongTypes: TypePick[]; weakTypes: TypePick[]; none?: { text: string; credit: Credit }; offRole: string[]; creator: string; covered: boolean }

/** What one card shows from the videos. `strong`: pairs where this champion is the one named; `weak`: named into it. */
export function cardVideo(v: VideoCounters, id: string, role: Role): CardVideo {
  const named = v.named.filter((p) => p.role === role);
  const strong = named.filter((p) => p.pick === id), weak = named.filter((p) => p.into === id);
  const mine = role === "BOT" ? v.lane.filed[id] : undefined;
  const of = (type: string) => Object.keys(v.lane.filed).filter((c) => v.lane.filed[c] === type && c !== id);
  const lane = (type: string, i: { why: string; both?: Credit }): TypePick => ({ key: `lane-${type}`, label: v.lane.types[type].label, why: i.why, examples: of(type), credit: i.both ?? v.lane.grid, kind: "lane", ...(i.both && { both: true as const }) });
  const weakTypes = mine ? v.lane.types[mine].into.map((i) => lane(i.type, i)) : [];
  const strongTypes = mine ? Object.entries(v.lane.types).flatMap(([k, t]) => t.into.filter((i) => i.type === mine).map((i) => lane(k, i))) : [];
  const style = v.styles[`${id}|${role}`];
  if (style) weakTypes.push({ key: "style", ...style, kind: "style" });
  const none = v.none[`${id}|${role}`];
  const creator = (weak[0] ?? strong[0] ?? none ?? weakTypes[0] ?? strongTypes[0])?.credit.creator ?? v.lane.grid.creator;
  return { strong, weak, strongTypes, weakTypes, none, offRole: v.offRole[`${id}|${role}`] ?? [], creator, covered: strong.length + weak.length + strongTypes.length + weakTypes.length > 0 || !!none };
}

/** Which of two champions the videos favor without naming the pair: +1 for `a`, -1 for `b`, 0 when they say nothing. */
export function inferred(v: VideoCounters, a: string, b: string, role: Role): { side: 1 | -1; kind: "lane" | "style"; text: string; credit: Credit } | undefined {
  const styleOn = (x: string, y: string) => { const s = v.styles[`${x}|${role}`]; return s?.examples.includes(y) ? s : undefined; };
  const s = styleOn(b, a) ?? styleOn(a, b);
  if (s) return { side: styleOn(b, a) ? 1 : -1, kind: "style", text: s.label, credit: s.credit };
  if (role !== "BOT") return undefined;
  const ta = v.lane.filed[a], tb = v.lane.filed[b];
  if (!ta || !tb) return undefined;
  const ahead = (x: string, y: string) => v.lane.types[y].into.some((i) => i.type === x && !i.both);
  const side = ahead(ta, tb) ? 1 : ahead(tb, ta) ? -1 : 0;
  if (!side) return undefined;
  const [up, down] = side === 1 ? [ta, tb] : [tb, ta];
  return { side, kind: "lane", text: `${v.lane.types[up].label.toLowerCase()} ahead of ${v.lane.types[down].label.toLowerCase()}`, credit: v.lane.grid };
}

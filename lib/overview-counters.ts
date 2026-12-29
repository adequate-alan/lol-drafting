// Measured counters on a champion card (alan, 2026-12-29: "both Synergies and Counters directly in the Overview"): the
// opponents a champion does best and worst into in one role, from the stored DPM.LOL matchup rows and nothing else. The
// rows, patch, rank and dates are read as stored, so a data refresh carries through. A label only: no score, ranking,
// saved pairing or pool tier reads this, and a creator's picks (Lane advice) are never mixed in.
import { DPM_MIN_GAMES, DPM_MIN_WIN_RATE } from "./counters";
import { comparePatch } from "./patch";
import type { Champion, Counters, Role } from "./schema";

export const OVERVIEW_LIMIT = 4;

/** [opponent, this champion's win rate x 10,000, games, collection index, 1 when read from the opponent's page]. */
export type CounterRow = [string, number, number, number, 0 | 1];
export interface OverviewCounters {
  sets: { patch: string; rank?: string; updated: string }[]; // the collections the rows come from
  newest?: string; // the newest patch the site knows
  by: Record<string, { strong: CounterRow[]; weak: CounterRow[]; seen: number }>; // `${champion}|${role}`; seen: opponents with the full sample
  urls: Record<string, string>; // `${champion}|${role}` -> its DPM.LOL page
}

export const counterKey = (id: string, role: Role) => `${id}|${role}`;

/**
 * Same bar as the Counters everywhere else: 300+ games, and 52% one way or the other. Only opponents this site lists in
 * the role, so an off-role curiosity never leads. When only the opponent's page holds the matchup it is the same sample
 * seen from the other side (as `laneMatchups` does), and marked.
 */
export function overviewCounters(champions: Pick<Champion, "id" | "roles">[], rows: Counters["dpm"], newest?: string): OverviewCounters {
  const plays = new Set(champions.flatMap((c) => c.roles.map((r) => counterKey(c.id, r))));
  const out: OverviewCounters = { sets: [], newest, by: {}, urls: {} };
  const setIndex = new Map<string, number>();
  const all = new Map<string, Map<string, CounterRow>>();
  const add = (id: string, enemy: string, winRate: number, r: Counters["dpm"][number], back: 0 | 1) => {
    if (!plays.has(counterKey(id, r.role)) || !plays.has(counterKey(enemy, r.role))) return;
    const s = `${r.patch}|${r.rank}|${r.updated}`;
    if (!setIndex.has(s)) setIndex.set(s, out.sets.push({ patch: r.patch, rank: r.rank, updated: r.updated }) - 1);
    const key = counterKey(id, r.role);
    const mine = all.get(key) ?? all.set(key, new Map()).get(key)!;
    if (!mine.has(enemy)) mine.set(enemy, [enemy, Math.round(winRate * 10000), r.games, setIndex.get(s)!, back]);
  };
  for (const r of rows) { add(r.champion, r.enemy, r.winRate, r, 0); out.urls[counterKey(r.champion, r.role)] = r.url; }
  for (const r of rows) add(r.enemy, r.champion, 1 - r.winRate, r, 1);
  const bar = Math.round(DPM_MIN_WIN_RATE * 10000);
  for (const [key, byEnemy] of all) {
    const full = [...byEnemy.values()].filter((r) => r[2] >= DPM_MIN_GAMES);
    out.by[key] = {
      strong: full.filter((r) => r[1] >= bar).sort((a, b) => b[1] - a[1] || b[2] - a[2]).slice(0, OVERVIEW_LIMIT),
      weak: full.filter((r) => r[1] <= 10000 - bar).sort((a, b) => a[1] - b[1] || b[2] - a[2]).slice(0, OVERVIEW_LIMIT),
      seen: full.length,
    };
  }
  return out;
}

/** True when a row's patch is older than the newest patch the site knows. */
export const isOlder = (patch: string, newest?: string) => !!newest && comparePatch(patch, newest) < 0;

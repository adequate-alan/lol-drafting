// Data status on Synergies, Pool and Meta (alan, 2026-12-08, audit M5). When every tracked tournament is on Gol.gg,
// finished and counted, the status is one compact line with the coverage counts; the full per-tournament line returns
// by itself whenever there is something to watch: a live tournament, one Gol.gg has not listed yet, a tournament whose
// status or game count is unknown, or no stored update. A finished tournament with a game that could not be imported
// (Demacia Cup, 70 of 71) is not hidden: the compact line carries the recorded and played totals.
import type { Freshness } from "./pro-games";

/** Whether the compact line may replace the full one. */
export function settled(items: readonly Freshness[]): boolean {
  return items.length > 0 && items.every((i) => i.listed && i.status === "complete" && i.games != null && !!i.lastUpdate);
}

/** Totals for the compact line: tournaments, games recorded here, games played. */
export function coverage(items: readonly Freshness[]): { tournaments: number; recorded: number; games: number } {
  const listed = items.filter((i) => i.listed);
  return { tournaments: listed.length, recorded: listed.reduce((a, i) => a + i.recorded, 0), games: listed.reduce((a, i) => a + (i.games ?? 0), 0) };
}

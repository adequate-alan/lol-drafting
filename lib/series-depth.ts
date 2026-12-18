// Series depth (alan's motion brief, Dec 18, 2026, pattern 9): an open Pro Drafts game shows the games of its series as
// a short row of cards. The open game's card sits forward; the others recede slightly (smaller, quieter surface, never
// faded text). Moving to another game is manual only (a card, ‹ ›, or the arrow keys), never autoplay; the row stays
// where it was on screen while the panel moves to that game's rows, and its cards glide from their old depth to the new
// one. The full games table below stays the complete list. Reduced motion: the depth changes without the glide.
import type { ProDraft } from "./schema";
import { gameKey } from "./draft-side";

const seriesOf = (d: Pick<ProDraft, "seriesGame">) => d.seriesGame.replace(/\s*G\d+$/i, "");
export const gameNo = (d: Pick<ProDraft, "seriesGame">) => Number(/G(\d+)$/i.exec(d.seriesGame)?.[1] ?? 0);

/** One record per game of the selected game's series (same tournament, stage and teams), in game order, told from the
 *  selected team's side where that record exists. A series of one game has no row. */
export function seriesGames(all: ProDraft[], sel: ProDraft): ProDraft[] {
  const teams = [sel.team, sel.opponent].sort().join("|"), stage = seriesOf(sel);
  const byGame = new Map<string, ProDraft>();
  for (const d of all) {
    if (d.tournament !== sel.tournament || seriesOf(d) !== stage || [d.team, d.opponent].sort().join("|") !== teams || !gameNo(d)) continue;
    const k = gameKey(d), had = byGame.get(k);
    if (!had || (d.team === sel.team && had.team !== sel.team)) byGame.set(k, d);
  }
  const list = [...byGame.values()].sort((a, b) => gameNo(a) - gameNo(b));
  return list.length > 1 ? list : [];
}

/** A card's depth by its distance from the open game: forward at 0, receded otherwise. */
export function depthOf(offset: number): { transform: string } {
  return offset === 0 ? { transform: "none" } : { transform: "translateY(2px) scale(.95)" };
}

/** Which series and game the row last showed, so the next panel can glide its cards from there. */
export const lastDepth: { series?: string; index?: number } = {};
export const seriesKey = (d: ProDraft) => `${d.tournament}|${seriesOf(d)}|${[d.team, d.opponent].sort().join("|")}`;

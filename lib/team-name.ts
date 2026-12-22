// How a stored team name is shown (alan, 2026-12-22, UI audit F2 and F3). Display only: Gol.gg drops some punctuation
// from team names, and those stored spellings stay the keys for logos, pins, filters, URLs and every comparison.
import type { ProDraft } from "./schema";

const DISPLAY: Record<string, string> = { "Anyone s Legend": "Anyone's Legend" };

/** The team's name as people write it. Never store or compare the result. */
export function teamName(team: string): string;
export function teamName(team: string | undefined): string | undefined;
export function teamName(team: string | undefined) { return team === undefined ? undefined : DISPLAY[team] ?? team; }

/** One team's game as a label. A series already named "A vs B" is not prefixed with the team again; it reads from the
 *  labelled team's side, because the result beside it is that team's. LCK labels ("Finals G1") keep the team in front. */
export function gameLabel(d: Pick<ProDraft, "team" | "opponent" | "seriesGame">): string {
  if (!/ vs /.test(d.seriesGame)) return `${teamName(d.team)} ${d.seriesGame}`;
  if (d.seriesGame.startsWith(`${d.team} vs `)) return d.seriesGame.replace(d.team, teamName(d.team));
  const game = /\s(G\d+)$/i.exec(d.seriesGame)?.[1];
  return `${teamName(d.team)} vs ${teamName(d.opponent)}${game ? ` ${game}` : ""}`;
}

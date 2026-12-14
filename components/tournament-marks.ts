// Tournament marks (alan, 2026-12-14): the official mark of each tracked tournament, shown small and unboxed beside the
// tournament's name wherever that label identifies the tournament (filter menus, pinned shortcuts, game rows and game
// headers), never in prose. One local file per mark, made from the image Riot's LoL Esports site serves for that
// league; where each came from, its date and hashes are in assets/tournaments/provenance.json, and
// tests/tournament-marks.test.ts keeps the two lists in step. Matched only by an exact event id (or that event's exact
// Gol.gg tournament name), so a later edition never borrows a mark verified for an earlier one: a new event id has no
// mark, and shows its name alone, until its own mark is checked and listed here.
import type { StaticImageData } from "next/image";
import mDemaciaCup from "@/assets/tournaments/demacia-cup.png";
import mLck from "@/assets/tournaments/lck.png";
import mWorlds from "@/assets/tournaments/worlds.png";

/** One mark: a single image for both themes, and the theme where it needs a hairline edge to read (no box). */
export type TournamentMarkImage = { img: StaticImageData; name: string; edge?: "light" | "dark" };

const WORLDS: TournamentMarkImage = { img: mWorlds, name: "Worlds", edge: "light" };

/** Event id → mark. Worlds 2026's play-in, main event and the All Worlds scope share Riot's Worlds league mark. */
export const TOURNAMENT_MARKS: Record<string, TournamentMarkImage> = {
  "worlds-2026": WORLDS,
  "worlds-2026-play-in": WORLDS,
  "worlds-2026-all": WORLDS,
  "lck-2026-playoffs": { img: mLck, name: "LCK", edge: "light" },
  "demacia-cup-2026": { img: mDemaciaCup, name: "Demacia Cup", edge: "light" },
};

/** Gol.gg's tournament names in the data (pro-drafts, pro-games, sources) → event id, for menus keyed by name. */
export const TOURNAMENT_NAMES: Record<string, string> = {
  "Worlds 2026 Main Event": "worlds-2026",
  "Worlds 2026 Play-In": "worlds-2026-play-in",
  "LCK 2026 Season Playoffs": "lck-2026-playoffs",
  "Demacia Cup Global Invitational 2026": "demacia-cup-2026",
};

/**
 * The mark for an event id, a tournament scope key ("worlds-2026:swiss", "worlds-2026-all") or an exact Gol.gg
 * tournament name; undefined for anything else ("" = All tournaments, which stays text only).
 */
export function tournamentMarkOf(key: string | undefined): TournamentMarkImage | undefined {
  if (!key) return undefined;
  const id = TOURNAMENT_NAMES[key] ?? key.split(":")[0];
  return TOURNAMENT_MARKS[id];
}

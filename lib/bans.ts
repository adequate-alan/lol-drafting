// Draft Room bans (alan, 2026-12-08, audit D1): up to ten champions nobody can pick this draft. A ban is board state
// like a pick: kept in this browser, written to the room's URL (?ban=a,b), shared by Copy link and restored by Undo.
// It only removes a champion from what can be acted on (the candidate lists and the pickers). It never enters the
// ranking, synergy, counter or Comp Check logic, and no research page reads it.
export const MAX_BANS = 10;
/** What `whereOf` answers for a banned champion, so pickers can say why it is not offered. */
export const BANNED = "banned";

/** Known champions only, each once, never one that is locked on either team, ten at most, in the order given. */
export function cleanBans(list: unknown, championIds: ReadonlySet<string>, locked: Iterable<string> = []): string[] {
  if (!Array.isArray(list)) return [];
  const out: string[] = [], skip = new Set(locked);
  for (const id of list) {
    if (typeof id !== "string" || !championIds.has(id) || skip.has(id)) continue;
    skip.add(id);
    out.push(id);
    if (out.length === MAX_BANS) break;
  }
  return out;
}

/** ?ban=aatrox,vi */
export const parseBans = (value: string | null | undefined, championIds: ReadonlySet<string>, locked: Iterable<string> = []): string[] =>
  cleanBans((value ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean), championIds, locked);
export const bansParam = (bans: readonly string[]): string => bans.join(",");

export type BanRefusal = "full" | "duplicate" | "locked";
/** Why a champion cannot be banned now, if it cannot. */
export function banRefusal(bans: readonly string[], id: string, locked: Iterable<string>): BanRefusal | undefined {
  if (bans.includes(id)) return "duplicate";
  if (new Set(locked).has(id)) return "locked";
  return bans.length >= MAX_BANS ? "full" : undefined;
}
/** The list with the ban added at the end; unchanged when it is refused. */
export const addBan = (bans: readonly string[], id: string, locked: Iterable<string>): string[] => (banRefusal(bans, id, locked) ? [...bans] : [...bans, id]);
export const removeBan = (bans: readonly string[], id: string): string[] => bans.filter((b) => b !== id);

/** Rows a banned champion is dropped from. The rows themselves (scores, labels, order) are untouched. */
export function unbanned<T extends { champion: string }>(rows: T[], bans: ReadonlySet<string>): T[] {
  return bans.size ? rows.filter((r) => !bans.has(r.champion)) : rows;
}
/** The same, for a per-role book of rows. */
export function unbannedByRole<B extends Partial<Record<string, { champion: string }[]>>>(book: B, bans: ReadonlySet<string>): B {
  if (!bans.size) return book;
  return Object.fromEntries(Object.entries(book).map(([r, rows]) => [r, rows ? unbanned(rows, bans) : rows])) as B;
}

/** A picker's line for a typed name that cannot be chosen: where it is locked, or that it is banned. */
export const takenText = (name: string, where: string | undefined): string =>
  where === BANNED ? `${name} · banned this draft` : `${name} · locked in ${where ?? "this draft"}`;

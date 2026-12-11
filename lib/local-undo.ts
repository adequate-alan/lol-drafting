// Undo a single removal where it happened (alan's motion brief, Dec 11, 2026, pattern 13: "genuine local undo"). Removing
// a pick (either team) or a ban leaves a small "Undo" in the place it left for UNDO_MS. Undo puts back exactly the board
// from before that removal, and only while nothing else on the board has changed since: any other lock, removal, ban or
// Clear ends it, so an undo can never overwrite later work. Pure, so the rules are tested without a page.
import type { Draft } from "./evaluate";
import type { EnemyPick } from "./enemy-roles";
import type { Role } from "./schema";

export const UNDO_MS = 8000;

export type Board = { draft: Draft; foes: EnemyPick[]; bans: string[] };
/** Where the removed champion was: an ally or enemy role slot, or the bans row. */
export type RemovedAt = { kind: "ally"; role: Role } | { kind: "enemy"; role: Role } | { kind: "ban" };
export type Removal = { at: RemovedAt; id: string; before: Board; after: Board; when: number };

/** The removal can still be undone: the board is the one it left (same objects, so no later edit) and time remains. */
export function undoable(r: Removal | undefined, board: Board, now: number): r is Removal {
  return !!r && now - r.when < UNDO_MS && board.draft === r.after.draft && board.foes === r.after.foes && board.bans === r.after.bans;
}

/** Whether this place shows the Undo for the removal. */
export function undoHere(r: Removal | undefined, at: RemovedAt): boolean {
  if (!r || r.at.kind !== at.kind) return false;
  return r.at.kind === "ban" || ("role" in at && "role" in r.at && r.at.role === at.role);
}

export const undoKey = (at: RemovedAt) => (at.kind === "ban" ? "ban" : `${at.kind}:${at.role}`);

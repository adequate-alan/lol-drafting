// Test-only comparison for #302's three explicitly added TOP roles.
import type { Role } from "../lib/schema";
export const ADDED_TOP = ["karma", "pantheon", "poppy"] as const;
export const isAddedTop = (id: string) => (ADDED_TOP as readonly string[]).includes(id);
export interface ReplayRow { champion: string; score: number; fixes: string[]; bestFix: boolean }
export interface ReplayBoard {
  draft: Partial<Record<Role, string>>;
  enemy: { id: string; role?: Role }[];
  rows: Partial<Record<Role, ReplayRow[]>>;
  byRole: Partial<Record<Role, string>>;
}
const roles: Role[] = ["TOP", "JUNGLE", "MID", "BOT", "SUPPORT"];
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function compareBoards(before: ReplayBoard[], after: ReplayBoard[]) {
  const errors: string[] = [], topFixChanges: number[] = [], placements: number[] = [];
  if (before.length !== after.length) errors.push("board count differs");
  before.forEach((old, i) => {
    const now = after[i];
    if (!now || !same([old.draft, old.enemy], [now.draft, now.enemy])) {
      errors.push(`board ${i}: input differs`); return;
    }
    for (const role of roles) {
      const previous = old.rows[role] ?? [], full = now.rows[role] ?? [];
      const next = role === "TOP" ? full.filter((c) => !isAddedTop(c.champion)) : full;
      // Existing candidates must retain score, fixes and order. The bestFix label is identical
      // unless a newly eligible TOP candidate itself wins that role's single bestFix.
      const winner = full.find((c) => c.bestFix);
      const allowed = role === "TOP" && winner !== undefined && isAddedTop(winner.champion);
      const expected = allowed ? previous.map((c) => ({ ...c, bestFix: false })) : previous;
      if (!same(next, expected)) errors.push(`board ${i}: ${role} existing candidates changed`);
      if (full.filter((c) => c.bestFix).length > 1) errors.push(`board ${i}: ${role} multiple best fixes`);
      if (allowed && previous.some((c) => c.bestFix)) topFixChanges.push(i);
    }
    for (const p of old.enemy) if (p.role && (old.byRole[p.role] !== p.id || now.byRole[p.role] !== p.id)) {
      errors.push(`board ${i}: confirmed ${p.id} moved`);
    }
    if (roles.some((r) => old.byRole[r] !== now.byRole[r])) {
      const top = now.byRole.TOP;
      if (!top || !isAddedTop(top) || old.byRole.TOP === top || old.enemy.find((p) => p.id === top)?.role) {
        errors.push(`board ${i}: placement changed without a newly eligible unconfirmed TOP pick`);
      } else placements.push(i);
    }
  });
  return { errors, topFixChanges, placements };
}

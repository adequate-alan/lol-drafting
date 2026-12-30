// Read-only release replay. Run the same file and comparison helper at both revisions, using
// only inputs legal before #302. See docs/top-role-revision-replay.md for the exact recipe.
import { readFileSync, writeFileSync } from "node:fs";
import { getDraftData } from "../lib/data";
import { recommend } from "../lib/recommend";
import { readEnemy } from "../lib/enemy-roles";
import { ROLES, type Role } from "../lib/schema";
import { compareBoards, isAddedTop, type ReplayBoard } from "./top-role-replay-compare";

function snapshot(): ReplayBoard[] {
  const data = getDraftData(), boards: ReplayBoard[] = [];
  const oldRole = (id: string, role: Role) => role !== "TOP" || !isAddedTop(id);
  const byRole = Object.fromEntries(ROLES.map((r) => [r, data.champions
    .filter((c) => c.roles.includes(r) && oldRole(c.id, r) && !c.rosterOnly)
    .map((c) => c.id).sort()])) as Record<Role, string[]>;
  const all = data.champions.filter((c) => !c.rosterOnly).map((c) => c.id).sort();
  let seed = 302;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 0x100000000; };
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(random() * xs.length)];
  for (let i = 0; i < 350; i++) {
    const draft: ReplayBoard["draft"] = {}, enemy: ReplayBoard["enemy"] = [];
    const taken = new Set<string>(), available = [...ROLES];
    const allyCount = 1 + Math.floor(random() * 4);
    for (let j = 0; j < allyCount; j++) {
      const r = pick(available); available.splice(available.indexOf(r), 1);
      const id = pick(byRole[r].filter((c) => !taken.has(c)));
      draft[r] = id; taken.add(id);
    }
    // Guarantee frequent coverage of the affected auto-placement paths, while also sampling
    // unrelated lineups and a confirmed enemy slot. No duplicate champion or confirmation.
    if (i % 2 === 0) {
      const flex = ["karma", "pantheon", "poppy"].filter((c) => !taken.has(c));
      if (flex.length) { const id = pick(flex); enemy.push({ id }); taken.add(id); }
    }
    const enemyCount = 1 + Math.floor(random() * 5);
    const confirmed = i % 3 === 0 ? pick(ROLES) : undefined;
    if (confirmed && enemy.length < enemyCount) {
      const id = pick(byRole[confirmed].filter((c) => !taken.has(c)));
      enemy.push({ id, role: confirmed }); taken.add(id);
    }
    while (enemy.length < enemyCount) {
      const id = pick(all.filter((c) => !taken.has(c)));
      enemy.push({ id }); taken.add(id);
    }
    const recs = recommend(draft, enemy.map((p) => p.id), data, Infinity);
    const rows = Object.fromEntries(ROLES.map((r) => [r, (recs[r] ?? []).map(({ champion, score, fixes, bestFix }) => ({ champion, score, fixes, bestFix }))]));
    boards.push({ draft, enemy, rows, byRole: readEnemy(enemy, data.champions, data.enemyRoles.book, data.enemyRoles.patch).byRole });
  }
  return boards;
}

const [mode, first, second] = process.argv.slice(2);
if (mode === "snapshot" && first) {
  writeFileSync(first, JSON.stringify(snapshot()));
  console.log("Captured 350 deterministic boards.");
} else if (mode === "compare" && first && second) {
  const result = compareBoards(JSON.parse(readFileSync(first, "utf8")), JSON.parse(readFileSync(second, "utf8")));
  console.log(JSON.stringify(result, null, 2));
  if (result.errors.length) process.exitCode = 1;
} else {
  console.error("Usage: snapshot <output.json> | compare <before.json> <after.json>");
  process.exitCode = 2;
}

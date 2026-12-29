// Karma, Pantheon and Poppy as top laners (alan, 2026-12-29): a role added at the end of each list, neutral and ungraded.
// Nothing saved changes, and with these three set aside every other candidate keeps its score and place.
import { describe, expect, it } from "vitest";
import { getCounters, getDraftData } from "@/lib/data";
import { parseEnemyPicks, readEnemy } from "@/lib/enemy-roles";
import type { Draft } from "@/lib/evaluate";
import { recommend } from "@/lib/recommend";
import { ROLES, type Role } from "@/lib/schema";

const data = getDraftData();
const ADDED = ["karma", "pantheon", "poppy"];
const before = { ...data, champions: data.champions.map((c) => (ADDED.includes(c.id) ? { ...c, roles: c.roles.filter((r) => r !== "TOP") } : c)) };

describe("the three added top laners", () => {
  it("hold no saved record, pool tier or blind grade as top laners", () => {
    for (const id of ADDED) {
      expect(data.topPicks.some((t) => t.champion === id), id).toBe(false);
      const pool = data.pool.find((p) => p.role === "TOP")!;
      expect([...pool.core, ...pool.depth, ...pool.flex], id).not.toContain(id);
    }
  });

  it("leave every other candidate's score, order and best fix as they were", () => {
    const boards: [Draft, string[]][] = [
      [{ JUNGLE: "vi", MID: "ahri", BOT: "xayah" }, ["gnar", "syndra", "poppy"]], [{ BOT: "ziggs", SUPPORT: "nautilus" }, ["pantheon", "karma"]],
      [{ JUNGLE: "sejuani" }, []], [{ TOP: "sion", MID: "orianna" }, ["poppy", "pantheon", "jinx"]], [{ MID: "yone", BOT: "jinx", SUPPORT: "lulu" }, ["karma", "ornn"]],
    ];
    for (const [draft, enemy] of boards) {
      const now = recommend(draft, enemy, data, Infinity), then = recommend(draft, enemy, before, Infinity);
      const rows = (r: Role, x: typeof now) => (x[r] ?? []).filter((c) => r !== "TOP" || !ADDED.includes(c.champion)).map((c) => [c.champion, c.score, c.fixes, r === "TOP" ? null : c.bestFix]);
      for (const r of ROLES) expect(rows(r, now), `${r} ${JSON.stringify(draft)}`).toEqual(rows(r, then));
    }
  });

  it("can be locked top, read from a link and confirmed top as an enemy, without moving out of their main role on their own", () => {
    for (const id of ADDED) {
      expect(() => recommend({ TOP: id }, ["ornn"], data)).not.toThrow();
      const linked = readEnemy(parseEnemyPicks(`top:${id}`, data.champions), data.champions, data.enemyRoles.book, data.enemyRoles.patch);
      expect(linked.byRole.TOP).toBe(id);
      const auto = readEnemy([{ id }], data.champions, data.enemyRoles.book, data.enemyRoles.patch).placements[0];
      const was = readEnemy([{ id }], before.champions, data.enemyRoles.book, data.enemyRoles.patch).placements[0];
      expect(auto.role, id).toBe(was.role);
    }
  });

  it("every top laner has a ranked page from the one stored collection, and the sample bar still hides thin rows", () => {
    const top = getCounters().dpm.filter((r) => r.role === "TOP"), pages = new Set(top.map((r) => r.champion));
    expect(data.champions.filter((c) => c.roles.includes("TOP") && !pages.has(c.id)).map((c) => c.id)).toEqual([]);
    expect(new Set(top.map((r) => `${r.patch}|${r.rank}|${r.updated}`)).size).toBe(1);
    expect(top.filter((r) => r.champion === "karma" && r.games >= 300).length).toBeLessThan(10); // rare there: most stay preliminary
  });
});

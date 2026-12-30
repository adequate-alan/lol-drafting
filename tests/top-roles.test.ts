// Karma, Pantheon and Poppy as top laners (alan, 2026-12-29): a role added at the end of each list, neutral and ungraded.
// Nothing saved changes, and with these three set aside every other candidate keeps its score and place.
import { describe, expect, it } from "vitest";
import { getCounters, getDraftData } from "@/lib/data";
import { parseEnemyPicks, readEnemy } from "@/lib/enemy-roles";
import type { Draft } from "@/lib/evaluate";
import { recommend } from "@/lib/recommend";
import { ROLES } from "@/lib/schema";
import { compareBoards, type ReplayBoard } from "../scripts/top-role-replay-compare";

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
      const rows = (x: typeof now) => Object.fromEntries(ROLES.map((r) => [r, (x[r] ?? []).map(({ champion, score, fixes, bestFix }) => ({ champion, score, fixes, bestFix }))]));
      const board = { draft, enemy: enemy.map((id) => ({ id })), byRole: {} };
      expect(compareBoards([{ ...board, rows: rows(then) }], [{ ...board, rows: rows(now) }]).errors, JSON.stringify(draft)).toEqual([]);
    }
  });

  it("rejects silent bestFix, score, ranking and confirmed-role changes, while accepting only a new TOP bestFix", () => {
    const old: ReplayBoard = { draft: {}, enemy: [{ id: "ornn", role: "TOP" }], byRole: { TOP: "ornn" },
      rows: { TOP: [{ champion: "sion", score: 2, fixes: ["frontline"], bestFix: true }, { champion: "rumble", score: 1, fixes: [], bestFix: false }], MID: [{ champion: "ahri", score: 1, fixes: ["engage"], bestFix: true }] } };
    const check = (change: (b: ReplayBoard) => void) => { const b = structuredClone(old); change(b); return compareBoards([old], [b]); };
    expect(check((b) => { b.rows.TOP![0].bestFix = false; }).errors).not.toEqual([]);
    expect(check((b) => { b.rows.MID![0].bestFix = false; }).errors).not.toEqual([]);
    expect(check((b) => { b.rows.TOP![0].score++; }).errors).not.toEqual([]);
    expect(check((b) => { b.rows.TOP!.reverse(); }).errors).not.toEqual([]);
    expect(check((b) => { b.byRole.TOP = "poppy"; }).errors).not.toEqual([]);
    const allowed = check((b) => { b.rows.TOP![0].bestFix = false; b.rows.TOP!.push({ champion: "poppy", score: 1, fixes: ["frontline"], bestFix: true }); });
    expect(allowed.errors).toEqual([]);
    expect(allowed.topFixChanges).toEqual([0]);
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

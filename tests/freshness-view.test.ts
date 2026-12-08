import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { coverage, settled } from "@/lib/freshness-view";
import type { Freshness } from "@/lib/pro-games";

// Data status as one line when nothing needs watching (alan, 2026-12-08, audit M5).
const done = (event: string, recorded: number, games: number): Freshness => ({ event, label: event, listed: true, status: "complete", lastUpdate: "2026-11-15", lastCheck: "2026-12-07", games, recorded });

describe("data status: compact only when every tracked tournament is finished and counted", () => {
  const all = [done("LCK 2026 Playoffs", 41, 41), done("Demacia Cup 2026", 70, 71), done("Worlds 2026", 76, 76)];
  it("is compact when all are listed, complete and counted, and keeps the coverage totals", () => {
    expect(settled(all)).toBe(true);
    expect(coverage(all)).toEqual({ tournaments: 3, recorded: 187, games: 188 });
  });
  it("a game that could not be imported stays visible in the totals instead of forcing or hiding anything", () => {
    const c = coverage(all);
    expect(c.recorded).toBeLessThan(c.games);
  });
  it("goes back to the full line for a live tournament", () => {
    expect(settled([...all.slice(0, 2), { ...all[2], status: "ongoing" }])).toBe(false);
  });
  it("goes back to the full line for a tournament Gol.gg has not listed, an unknown status, an unknown game count or no update", () => {
    expect(settled([...all, { event: "next", label: "Next", listed: false, lastUpdate: null, lastCheck: null, recorded: 0 }])).toBe(false);
    expect(settled([{ ...all[0], status: undefined }])).toBe(false);
    expect(settled([{ ...all[0], games: undefined }])).toBe(false);
    expect(settled([{ ...all[0], lastUpdate: null }])).toBe(false);
    expect(settled([])).toBe(false);
  });
  it("the component keeps the full per-tournament line and the Pro Drafts compact line, and opens the breakdown from a real button", () => {
    const src = readFileSync("components/ProFreshness.tsx", "utf8");
    expect(src).toMatch(/if \(settled\(items\)\)/);
    expect(src).toMatch(/<Popover label="Data status"/);
    expect(src).toMatch(/select-chevron/);
    expect(src).toMatch(/Last updated: /);
    expect(src).toMatch(/Not on Gol\.gg yet/);
    expect(src).toMatch(/pro-freshness compact/);
    expect(src).not.toMatch(/location\.search/); // no preview switch
  });
});

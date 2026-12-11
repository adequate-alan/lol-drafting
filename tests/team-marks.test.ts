// Team logos in Similar pro drafts (alan, 2026-12-11: "ADD ALL LOGOS"). Every team id the pro draft data can show has a
// local logo, matched exactly; the provenance file lists each one's source; nothing is fetched at run time.
import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getDraftData } from "@/lib/data";
import { TEAM_ALIASES, TEAM_MARKS, markOf } from "@/components/team-marks";

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const prov = JSON.parse(read("assets/teams/provenance.json"));
const teams = [...new Set(getDraftData().proDrafts.map((d) => d.team))].sort();

describe("team mark coverage", () => {
  it("every team id in the pro draft data has a mark (none unavailable today)", () => {
    const missing = teams.filter((t) => !markOf(t));
    expect(missing).toEqual(prov.unavailable.map((u: { team: string }) => u.team));
    expect(missing).toEqual([]);
  });
  it("the opponents in the data are the same set of teams", () => {
    for (const d of getDraftData().proDrafts) expect(markOf(d.opponent), d.opponent).toBeDefined();
  });
  it("aliases are only the LCK archive short names, each pointing at a mapped team", () => {
    expect(TEAM_ALIASES).toEqual({ HLE: "Hanwha Life Esports", DK: "Dplus KIA" });
    for (const t of Object.values(TEAM_ALIASES)) expect(TEAM_MARKS[t]).toBeDefined();
  });
  it("no mark for a team the data does not have (nothing kept for a guessed name)", () => {
    const data = new Set(teams.map((t) => TEAM_ALIASES[t] ?? t));
    for (const t of Object.keys(TEAM_MARKS)) expect(data.has(t), t).toBe(true);
  });
});

describe("team mark provenance", () => {
  const rows: { team: string; file: string; source: string; record: { name: string; slug: string }; image: { url: string; sha256: string } }[] = prov.logos;
  it("every Riot-sourced mark has a record, an image URL on static.lolesports.com, a hash and a local file", () => {
    for (const r of rows) {
      expect(r.source, r.team).toBe("LoL Esports (Riot Games) official team record");
      expect(r.image.url, r.team).toMatch(/^https?:\/\/static\.lolesports\.com\/teams\//);
      expect(r.image.sha256, r.team).toMatch(/^[0-9a-f]{64}$/);
      expect(existsSync(r.file), r.file).toBe(true);
      expect(statSync(r.file).size, r.file).toBeLessThan(8000); // optimized: 48px webp
    }
  });
  it("the provenance list and the mark table name the same teams", () => {
    const listed = [...rows.map((r) => r.team), ...prov.existing.map((e: { team: string }) => e.team)].sort();
    expect(listed).toEqual(Object.keys(TEAM_MARKS).sort());
  });
  it("each Riot file was already up before the team's first dated event (the logo of that era, not a later one)", () => {
    const { proDrafts, events } = getDraftData();
    const start = new Map(events.map((e) => [e.name, e.startDate ?? null]));
    for (const r of rows as unknown as { team: string; image: { lastModified: string } }[]) {
      const dates = proDrafts
        .filter((d) => (TEAM_ALIASES[d.team] ?? d.team) === r.team)
        .map((d) => start.get(d.tournament))
        .filter((x): x is string => !!x);
      expect(dates.length, r.team).toBeGreaterThan(0);
      expect(r.image.lastModified < dates.sort()[0], `${r.team} ${r.image.lastModified}`).toBe(true);
    }
  });
  it("each mark file is the one its provenance names", () => {
    const src = read("components/team-marks.ts");
    for (const r of rows) expect(src, r.team).toContain(`"@/${r.file}"`);
  });
});

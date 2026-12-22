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
  type Img = { variant: string; url: string; sha256: string; lastModified: string };
  const rows: { team: string; files: { light: string; dark: string }; edge?: { theme: string }; source: string; record: { slug: string }; images: { light: Img; dark: Img } }[] = prov.logos;
  it("every mark has a Riot record, an image URL on static.lolesports.com and a hash for each theme, and small local files", () => {
    for (const r of rows) {
      expect(r.source, r.team).toBe("LoL Esports (Riot Games) official team record");
      for (const t of ["light", "dark"] as const) {
        expect(r.images[t].url, r.team).toMatch(/^https?:\/\/static\.lolesports\.com\/teams\//);
        expect(r.images[t].sha256, r.team).toMatch(/^[0-9a-f]{64}$/);
        expect(existsSync(r.files[t]), r.files[t]).toBe(true);
        expect(statSync(r.files[t]).size, r.files[t]).toBeLessThan(9000); // optimized: 56x48 webp (2x the box)
      }
      expect(r.files.light === r.files.dark, r.team).toBe(r.images.light.url === r.images.dark.url);
    }
  });
  it("the provenance list and the mark table name the same teams, Gen.G and Bilibili Gaming included", () => {
    expect(rows.map((r) => r.team).sort()).toEqual(Object.keys(TEAM_MARKS).sort());
    expect(prov.existing).toBeUndefined();
  });
  it("only the three marks with no readable variant get an edge, each in one theme", () => {
    expect(Object.fromEntries(rows.filter((r) => r.edge).map((r) => [r.team, r.edge!.theme]))).toEqual({ "Team Liquid": "light", "Team Secret Whales": "light", FURIA: "dark" });
    for (const r of rows) expect(TEAM_MARKS[r.team].edge, r.team).toBe(r.edge?.theme);
  });
  it("each Riot file was already up before the team's first dated event (the logo of that era, not a later one)", () => {
    const { proDrafts, events } = getDraftData();
    const start = new Map(events.map((e) => [e.name, e.startDate ?? null]));
    for (const r of rows) {
      const dates = proDrafts
        .filter((d) => (TEAM_ALIASES[d.team] ?? d.team) === r.team)
        .map((d) => start.get(d.tournament))
        .filter((x): x is string => !!x);
      expect(dates.length, r.team).toBeGreaterThan(0);
      for (const t of ["light", "dark"] as const) expect(r.images[t].lastModified < dates.sort()[0], `${r.team} ${t} ${r.images[t].lastModified}`).toBe(true);
    }
  });
  it("each mark file is the one its provenance names", () => {
    const src = read("components/team-marks.ts");
    for (const r of rows) for (const t of ["light", "dark"] as const) expect(src, r.team).toContain(`"@/${r.files[t]}"`);
  });
});

describe("team mark presentation (alan: \"bigger no square just the logo\")", () => {
  const css = read("app/globals.css");
  const rule = (sel: string) => css.match(new RegExp(`^${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{([^}]*)\\}`, "m"))?.[1] ?? "";
  it("an invisible 28x24 box (26x22 on phones) with no fill, border, radius or shadow", () => {
    const box = rule(".team-mark");
    expect(box).toMatch(/width: 28px; height: 24px/);
    expect(box).not.toMatch(/background|border|shadow|radius/);
    expect(css).toMatch(/\.team-mark \{ width: 26px; height: 22px; \}/);
    expect(css).not.toMatch(/\.team-mark\.dark/);
  });
  it("the image is contained, never stretched or clipped", () => {
    expect(rule(".team-mark img")).toMatch(/object-fit: contain/);
    expect(rule(".team-mark")).not.toMatch(/overflow/);
  });
});

describe("team logos in Pro Drafts Games rows (alan, 2026-12-14)", () => {
  const view = read("components/views/ProDraftsView.tsx");
  const css = read("app/globals.css");
  it("each row's own team logo sits immediately left of its full name, with an aligned empty box when there is none", () => {
    expect(view).toMatch(/<TeamMark team=\{d\.team\} reserve \/><span className="team-name truncate">\{teamName\(d\.team\)\}<\/span>/);
    expect(view.match(/<TeamMark /g)).toHaveLength(1);
  });
  it("Games only: Pick order shows no team logos", () => {
    expect(read("components/PickOrderStats.tsx")).not.toMatch(/TeamMark|team-mark/);
  });
  it("the team column grows by the logo and its gap, so names that fit before still fit", () => {
    expect(css).toMatch(/--drafts-team-col: 232px;/);
  });
  it("Games marks are a little smaller than Similar pro drafts', each box the files' 7:6 shape (alan, 2026-12-14)", () => {
    for (const [w, h] of [[24, 21], [22, 19], [20, 17]]) {
      expect(css).toMatch(new RegExp(`\\.drafts-table \\.team-line \\.team-mark \\{ width: ${w}px; height: ${h}px;`));
      expect(Math.abs(w / h - 56 / 48)).toBeLessThan(0.05);
    }
    expect(css).toMatch(/^\.team-mark \{[^}]*width: 28px; height: 24px/m);
  });
  it("the Games Team filter shows each team's logo in its options, All teams text only, and no other menu does", () => {
    const picker = read("components/PlayerPicker.tsx");
    expect(picker).toMatch(/teamMarks && kind === "team" && p \? <TeamMark team=\{p\} reserve \/> : avatar\(p\)/);
    expect(view.match(/teamMarks=/g)).toHaveLength(1);
    expect(view).toMatch(/teamMarks=\{kind === "team"\}/);
    for (const f of ["components/PickOrderStats.tsx", "components/views/ProBuildsView.tsx", "components/views/PinnedPlayersView.tsx"]) expect(read(f), f).not.toMatch(/teamMarks/);
    expect(css).toMatch(/\.player-options \.team-mark \{ width: 24px; height: 21px; \}/);
  });
});

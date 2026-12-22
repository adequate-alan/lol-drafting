import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fullDate } from "@/lib/evidence";
import { gameLabel, teamName } from "@/lib/team-name";

// The fixes alan's assistant approved from the 18-point UI audit (2026-12-22): F1 to F16, G1 and G2.
const read = (f: string) => readFileSync(f, "utf8");
const css = read("app/globals.css");
const tsx = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? tsx(join(dir, e.name)) : e.name.endsWith(".tsx") ? [join(dir, e.name)] : []);
const components = tsx("components").map((f) => [f, read(f)] as const);

describe("team names and game labels (F2, F3)", () => {
  it("a series already named by its teams is not prefixed with the team again, and reads from the row's own team", () => {
    expect(gameLabel({ team: "Top Esports", opponent: "Invictus Gaming", seriesGame: "Top Esports vs IG G4" })).toBe("Top Esports vs IG G4");
    expect(gameLabel({ team: "Cloud9", opponent: "FURIA", seriesGame: "FURIA vs Cloud9 G4" })).toBe("Cloud9 vs FURIA G4");
    expect(gameLabel({ team: "Gen.G", opponent: "T1", seriesGame: "Finals G1" })).toBe("Gen.G Finals G1");
  });
  it("shows Anyone's Legend while the stored name stays the key", () => {
    expect(teamName("Anyone s Legend")).toBe("Anyone's Legend");
    expect(teamName("T1")).toBe("T1");
    expect(teamName(undefined)).toBeUndefined();
    expect(read("data/pro-games.json")).toContain('"Anyone s Legend"');
    expect(read("components/team-marks.ts")).toContain('"Anyone s Legend"');
    expect(read("components/views/ProDraftsView.tsx")).toContain("<TeamMark team={d.team} reserve />"); // the logo's key
    expect(read("components/views/ProDraftsView.tsx")).toContain('key: "team" as const, value: t,'); // the pin's and filter's key
  });
});

describe("real empty, failed and missing states (F4, F5)", () => {
  it("an unknown address keeps the site's shell and offers the Draft Room", () => {
    expect(existsSync("app/not-found.tsx")).toBe(true);
    const page = read("app/not-found.tsx");
    expect(page).toMatch(/<AppLayout>[\s\S]*Page not found[\s\S]*href="\/">Draft Room<\/Link>/);
  });
  it("an empty Champion Pool says so and clears; a failed load says what to do next", () => {
    expect(read("components/views/PoolView.tsx")).toMatch(/!rows\.length &&[\s\S]*No champions match[\s\S]*onClick=\{clearFilters\}/);
    for (const [f, s] of components) expect(s, f).not.toMatch(/could not be loaded\.</);
  });
});

describe("shared patterns (F6 to F13)", () => {
  it("rows, tabs and options tint while held and never scale", () => {
    expect(css.match(/--surface-press: #/g)?.length).toBe(2); // light and dark
    const block = css.slice(css.indexOf("/* ---------- Pressed rows, tabs"), css.indexOf("/* ---------- Bottom navigation prototype"));
    expect(block).toContain("var(--surface-press)");
    expect(block).not.toMatch(/transform|scale\(/);
  });
  it("chevrons and close marks are drawn, never typed", () => {
    for (const [f, s] of components) expect(s.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, ""), f).not.toMatch(/[▸▾▴›‹]|>×</);
    expect(css).not.toContain('content: "▸"');
  });
  it("phone text fields stay 16px and the page can still be zoomed", () => {
    expect(css).toMatch(/\.drafts-tools \.select-trigger, \.builds-tools \.select-trigger \{ font-size: 16px; \}/);
    expect(read("app/layout.tsx")).not.toMatch(/maximumScale|userScalable|user-scalable/);
  });
  it("the pairing search and the filter menus make room for the keyboard", () => {
    for (const f of ["components/PairingExplorer.tsx", "components/PlayerPicker.tsx"]) expect(read(f)).toContain("useKeyboardRoom(");
  });
  it("one label loads a draft", () => {
    for (const [f, s] of [...components, ["lib/drawer.ts", read("lib/drawer.ts")] as const])
      expect(s, f).not.toMatch(/Use in Draft Room|Use variation|Draft Room →|Open the Draft Room/);
  });
});

describe("dates (F12)", () => {
  it("a date on its own reads Sep 13, 2026", () => {
    expect(fullDate("2026-09-13")).toBe("Sep 13, 2026");
    expect(fullDate("2026-01-01")).toBe("Jan 1, 2026");
    expect(fullDate("soon")).toBe("soon");
  });
});

// Tournament marks (alan, 2026-12-14): every tracked tournament has its own verified, edition-appropriate mark or is
// listed as unavailable (name only); marks are matched by exact event id or exact Gol.gg name, never by a pattern, so a
// later edition (worlds-2027, a 2027 LCK event) gets no mark until its own is checked; "All tournaments" has none.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TOURNAMENT_MARKS, TOURNAMENT_NAMES, tournamentMarkOf } from "@/components/tournament-marks";

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url));
const prov = JSON.parse(read("assets/tournaments/provenance.json").toString("utf8"));
const meta = JSON.parse(read("data/meta.json").toString("utf8"));
const events: { id: string; name: string }[] = meta.events;

describe("tournament marks", () => {
  it("every tracked event has a mark or is listed as unavailable", () => {
    const listed = new Set(prov.marks.flatMap((m: { events: string[] }) => m.events));
    const unavailable = new Set(prov.unavailable.map((u: { event: string }) => u.event));
    for (const e of events) expect(listed.has(e.id) || unavailable.has(e.id), e.id).toBe(true);
    for (const e of events) expect(!!tournamentMarkOf(e.id), e.id).toBe(listed.has(e.id));
  });
  it("the mark table and the provenance file agree, file for file", () => {
    const fromProv = Object.fromEntries(prov.marks.flatMap((m: { file: string; events: string[] }) => m.events.map((e) => [e, m.file.split("/").pop()])));
    expect(Object.keys(TOURNAMENT_MARKS).sort()).toEqual(Object.keys(fromProv).sort());
  });
  it("each file exists and is the one recorded (hash), from Riot's LoL Esports host", () => {
    for (const m of prov.marks) {
      expect(existsSync(new URL(`../${m.file}`, import.meta.url)), m.file).toBe(true);
      expect(createHash("sha256").update(read(m.file)).digest("hex"), m.file).toBe(m.sha256);
      expect(m.url).toMatch(/^https:\/\/static\.lolesports\.com\/leagues\//);
      expect(m.lastModified && m.sourceSha256 && m.page).toBeTruthy();
    }
  });
  it("names map to the right event ids, exactly as the data spells them", () => {
    for (const [name, id] of Object.entries(TOURNAMENT_NAMES)) expect(events.find((e) => e.id === id)?.name, name).toBe(name);
    for (const e of events) expect(TOURNAMENT_NAMES[e.name], e.name).toBe(e.id);
  });
  it("scope keys resolve; All tournaments and other editions get no mark", () => {
    expect(tournamentMarkOf("worlds-2026:swiss")).toBe(TOURNAMENT_MARKS["worlds-2026"]);
    expect(tournamentMarkOf("worlds-2026-all")).toBe(TOURNAMENT_MARKS["worlds-2026"]);
    for (const k of ["", undefined, "worlds-2027", "worlds-2025", "lck-2027-playoffs", "demacia-cup-2027", "Worlds 2027 Main Event"]) expect(tournamentMarkOf(k), String(k)).toBeUndefined();
  });
});

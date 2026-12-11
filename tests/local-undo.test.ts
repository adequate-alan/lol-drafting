// Local undo (alan's motion brief, Dec 11, 2026, pattern 13): one removal can be put back where it happened, only while
// the board is still the one it left and for UNDO_MS.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { UNDO_MS, undoable, undoHere, type Board, type Removal } from "@/lib/local-undo";

const before: Board = { draft: { MID: "ahri" }, foes: [], bans: ["zed"] };
const after: Board = { draft: {}, foes: before.foes, bans: before.bans };
const r: Removal = { at: { kind: "ally", role: "MID" }, id: "ahri", before, after, when: 1000 };

describe("undoable", () => {
  it("holds while the board is the one the removal left, within the time", () => {
    expect(undoable(r, after, 1000 + UNDO_MS - 1)).toBe(true);
  });
  it("ends after UNDO_MS", () => {
    expect(undoable(r, after, 1000 + UNDO_MS)).toBe(false);
  });
  it("ends on any later change, even one that looks the same (a new object means a new edit)", () => {
    expect(undoable(r, { ...after, draft: { JUNGLE: "vi" } }, 1001)).toBe(false);
    expect(undoable(r, { ...after, bans: [...after.bans] }, 1001)).toBe(false);
    expect(undoable(r, { ...after, foes: [] }, 1001)).toBe(false);
  });
  it("nothing to undo without a removal", () => {
    expect(undoable(undefined, after, 1001)).toBe(false);
  });
});

describe("undoHere", () => {
  it("shows only in the slot or row it left", () => {
    expect(undoHere(r, { kind: "ally", role: "MID" })).toBe(true);
    expect(undoHere(r, { kind: "ally", role: "TOP" })).toBe(false);
    expect(undoHere(r, { kind: "enemy", role: "MID" })).toBe(false);
    expect(undoHere(r, { kind: "ban" })).toBe(false);
    expect(undoHere({ ...r, at: { kind: "ban" } }, { kind: "ban" })).toBe(true);
  });
});

describe("Draft Room wiring", () => {
  const room = readFileSync(new URL("../components/DraftRoom.tsx", import.meta.url), "utf8");
  it("every removal path records itself: ally slot, enemy slot, enemy role menu, ban", () => {
    expect(room).toMatch(/if \(!id && draft\[role\]\) noteRemoval\(\{ kind: "ally", role \}/);
    expect(room).toMatch(/if \(!id && enemy\[i\]\) noteRemoval\(\{ kind: "enemy", role: ROLES\[i\] \}/);
    expect(room).toMatch(/if \(action\.kind === "remove" && current\) noteRemoval\(\{ kind: "enemy", role: current \}/);
    expect(room).toMatch(/noteRemoval\(\{ kind: "ban" \}, id,/);
  });
  it("Undo restores the board from before and says so; the press never moves focus first", () => {
    expect(room).toMatch(/update\(before\.draft, before\.foes, chosenPatch, before\.bans\)/);
    expect(room).toMatch(/removed\. Undo is available\./);
    expect(room).toMatch(/className="slot-undo" onMouseDown=\{\(e\) => e\.preventDefault\(\)/);
  });
});

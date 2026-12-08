import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BANNED, MAX_BANS, addBan, banRefusal, bansParam, cleanBans, parseBans, removeBan, takenText, unbanned, unbannedByRole } from "@/lib/bans";
import { explicitBoard, openingBoard, readBoard, sanitizeBoard, withPair, writeBoard, type StoredBoard } from "@/lib/draft-persist";
import { cleanFrom, draftQuery } from "@/lib/my-role";

const ids = new Set(["aatrox", "ahri", "vi", "jhin", "thresh", "lulu", "nami", "karma", "leona", "braum", "rell", "bard", "renekton"]);
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };

describe("Draft Room bans (audit D1)", () => {
  it("keeps known champions once, in order, ten at most", () => {
    expect(cleanBans(["vi", "vi", "nope", 3, "ahri"], ids)).toEqual(["vi", "ahri"]);
    expect(cleanBans([...ids], ids)).toHaveLength(MAX_BANS);
    expect(cleanBans("vi", ids)).toEqual([]);
  });

  it("never bans a champion that is locked on either team", () => {
    expect(cleanBans(["jhin", "thresh"], ids, ["jhin"])).toEqual(["thresh"]);
    expect(banRefusal(["vi"], "jhin", ["jhin"])).toBe("locked");
    expect(banRefusal(["vi"], "vi", [])).toBe("duplicate");
    expect(addBan(["vi"], "vi", [])).toEqual(["vi"]);
    expect(addBan(["vi"], "ahri", [])).toEqual(["vi", "ahri"]);
  });

  it("stops at ten", () => {
    const ten = [...ids].slice(0, 10);
    expect(banRefusal(ten, "renekton", [])).toBe("full");
    expect(addBan(ten, "renekton", [])).toEqual(ten);
    expect(removeBan(ten, ten[3])).toHaveLength(9);
  });

  it("reads and writes ?ban=", () => {
    expect(parseBans("Vi, ahri,,vi,zzz", ids)).toEqual(["vi", "ahri"]);
    expect(parseBans(null, ids)).toEqual([]);
    expect(bansParam(["vi", "ahri"])).toBe("vi,ahri");
    expect(draftQuery({ draft: { BOT: "jhin" }, vs: "renekton", bans: ["vi", "ahri"] })).toBe("bot=jhin&vs=renekton&ban=vi,ahri");
    expect(draftQuery({ draft: { BOT: "jhin" }, bans: [] })).toBe("bot=jhin");
    // The way back from Pro Builds keeps the bans.
    expect(cleanFrom("bot=jhin&ban=vi,ahri&evil=1")).toBe("bot=jhin&ban=vi,ahri");
  });

  it("only removes rows: the rows that stay are the same objects in the same order", () => {
    const rows = [{ champion: "vi", score: 3 }, { champion: "ahri", score: 2 }, { champion: "lulu", score: 1 }];
    const out = unbanned(rows, new Set(["ahri"]));
    expect(out).toEqual([rows[0], rows[2]]);
    expect(out[0]).toBe(rows[0]);
    expect(unbanned(rows, new Set())).toBe(rows);
    const book = { TOP: rows, MID: undefined };
    expect(unbannedByRole(book, new Set())).toBe(book);
    expect(unbannedByRole(book, new Set(["vi"])).TOP).toEqual([rows[1], rows[2]]);
  });

  it("says why a typed champion cannot be chosen", () => {
    expect(takenText("Thresh", BANNED)).toBe("Thresh · banned this draft");
    expect(takenText("Vi", "Jungle")).toBe("Vi · locked in Jungle");
  });
});

describe("bans are stored and shared with the board", () => {
  const filters = ["all", "pro"];
  it("round-trips through storage, and a board of bans alone is kept", () => {
    const s = mem();
    writeBoard(s, { ally: { BOT: "jhin" }, enemy: {}, bans: ["vi", "ahri"] });
    expect(readBoard(s, ids, filters)?.bans).toEqual(["vi", "ahri"]);
    writeBoard(s, { ally: {}, enemy: {}, bans: ["vi"] });
    expect(readBoard(s, ids, filters)).toEqual({ ally: {}, enemy: {}, bans: ["vi"] });
    writeBoard(s, { ally: {}, enemy: {}, bans: [] });
    expect(readBoard(s, ids, filters)).toBeUndefined();
  });

  it("drops stored bans that are unknown, repeated or on the board", () => {
    const b = sanitizeBoard({ ally: { BOT: "jhin" }, enemy: { TOP: "renekton" }, foes: [{ id: "renekton", role: "TOP" }], bans: ["jhin", "renekton", "vi", "vi", "x"] }, ids, filters);
    expect(b?.bans).toEqual(["vi"]);
    expect(sanitizeBoard({ ally: {}, enemy: {}, bans: "vi" }, ids, filters)?.bans).toBeUndefined();
  });

  it("a link that names bans is a board of its own; a bare room restores the stored bans", () => {
    expect(explicitBoard(new URLSearchParams("ban=vi"))).toBe(true);
    const stored: StoredBoard = { ally: {}, enemy: {}, bans: ["vi"] };
    expect(openingBoard(new URLSearchParams(""), stored)).toEqual({ stored, restored: true });
    expect(openingBoard(new URLSearchParams("ban=ahri"), stored)).toEqual({ restored: false });
  });

  it("placing a champion on purpose lifts its ban", () => {
    expect(withPair({ ally: {}, enemy: {}, bans: ["vi", "ahri"] }, { JUNGLE: "vi" }).bans).toEqual(["ahri"]);
  });
});

describe("bans stay out of the analysis and the research pages", () => {
  const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(p) ? [p] : []; });
  it("only the room, its pickers and its storage read lib/bans", () => {
    const allowed = new Set(["lib/bans.ts", "lib/draft-persist.ts", "components/Bans.tsx", "components/DraftRoom.tsx", "components/EnemyRoles.tsx", "components/views/DraftRoomView.tsx"]);
    for (const f of [...files("lib"), ...files("components"), ...files("app")].filter((f) => !allowed.has(f)))
      expect(readFileSync(f, "utf8"), f).not.toMatch(/from "(@\/lib|\.)\/bans"|components\/Bans/);
  });

  it("the room filters after the ranking and never passes bans into it", () => {
    const room = readFileSync("components/DraftRoom.tsx", "utf8");
    expect(room).toMatch(/draftCandidates\(dDraft, enemyDraft, \{ \.\.\.data, priority: marks \}, sources, starting\)/);
    expect(room).toMatch(/usePlanRead\(dDraft, enemyIds, data\.champions, data\.botPairings\)/);
    const ranked = room.slice(room.indexOf("const { boardHits, enemyIds"), room.indexOf("// Bans (lib/bans.ts) take rows out after the ranking"));
    expect(ranked).not.toMatch(/\bbans\b|banSet|blocked/);
  });
});

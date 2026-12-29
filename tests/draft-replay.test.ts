// Draft-state regression replay (alan, 2026-12-26): one representative draft is played through the same functions the
// Draft Room calls, and its recommendations are compared before and after a removal and its undo, Clear draft, enemy
// role swaps and an allied role move. Champion data and boards are deep-frozen, so any step that writes to a saved pairing
// throws. Single-function rules stay in their own files (bans, local-undo, enemy-roles, draft-persist, recommend,
// locked-conclusions); this file checks what happens when they run one after another.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { addBan, removeBan, unbannedByRole } from "@/lib/bans";
import { draftCandidates, type Candidate } from "@/lib/candidates";
import { getDraftData, getDrawerData } from "@/lib/data";
import { withPair } from "@/lib/draft-persist";
import { applyRole, enemyPicksParam, placeInSlot, readEnemy, type EnemyPick } from "@/lib/enemy-roles";
import type { Draft } from "@/lib/evaluate";
import { undoable, UNDO_MS, type Board, type RemovedAt } from "@/lib/local-undo";
import { sourceMap } from "@/lib/lookup";
import { draftQuery } from "@/lib/my-role";
import { ROLES, type Role } from "@/lib/schema";

const link = vi.hoisted(() => ({ query: "" }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(link.query), useRouter: () => ({ push: () => {} }), usePathname: () => "/",
}));
import { DraftRoomView } from "@/components/views/DraftRoomView";

const freeze = <T,>(v: T): T => {
  if (v && typeof v === "object" && !Object.isFrozen(v)) { Object.freeze(v); Object.values(v).forEach(freeze); }
  return v;
};
const data = freeze(getDraftData());
const sources = freeze(sourceMap());

const placed = (b: Board) => readEnemy(b.foes, data.champions, data.enemyRoles.book, data.enemyRoles.patch);
const onBoard = (b: Board) => [...ROLES.flatMap((r) => b.draft[r] ?? []), ...b.foes.map((f) => f.id)];
const read = (b: Board) => draftCandidates(b.draft, placed(b).byRole, data, sources);
type Rows = Partial<Record<Role, Candidate[]>>;
/** Every candidate per open role, before the bans take rows out (as the room ranks them). */
const ranked = (b: Board): Rows => read(b).unified;
const shown = (b: Board): Rows => unbannedByRole(ranked(b), new Set(b.bans));
const savedRow = (rows: Rows, role: Role, id: string) => rows[role]?.find((c) => c.champion === id)?.fit.saved ?? null;

/** What no board may ever show: a champion twice, or a candidate who is locked, picked by the enemy or banned. */
function conflicts(b: Board, rows: Rows): string[] {
  const all = [...onBoard(b), ...b.bans], taken = new Set(all);
  return [
    ...all.filter((id, i) => all.indexOf(id) !== i).map((id) => `${id} twice`),
    ...ROLES.flatMap((r) => (rows[r] ?? []).filter((c) => taken.has(c.champion)).map((c) => `${c.champion} offered ${r}`)),
  ];
}

const EMPTY: Board = freeze({ draft: {}, foes: [], bans: [] });
// Xayah with SUPPORT open: her one saved default is Rakan. Ahri + Vi are each other's saved primary.
const DRAFT = freeze<Board>({
  draft: { JUNGLE: "vi", MID: "ahri", BOT: "xayah" },
  foes: [{ id: "gnar", role: "TOP" }, { id: "syndra", role: "MID" }, { id: "poppy" }],
  bans: ["thresh", "milio"],
});

describe("no champion is ever on a draft twice or offered while taken", () => {
  it("holds at every step of a pick and ban sequence, repeated picks and bans included", () => {
    let b = EMPTY;
    const seen: string[][] = [];
    const step = (next: Partial<Board>) => { b = freeze({ ...b, ...next }); seen.push(conflicts(b, shown(b))); };
    const ban = (id: string) => step({ bans: addBan(b.bans, id, onBoard(b)) });
    ban("thresh"); ban("milio"); ban("thresh");
    step({ draft: { ...b.draft, JUNGLE: "vi" } });
    step({ foes: placeInSlot(b.foes, "TOP", undefined, "gnar") });
    ban("vi"); ban("gnar"); // locked on either team: refused
    step({ foes: placeInSlot(b.foes, "MID", undefined, "syndra") });
    step({ foes: placeInSlot(b.foes, "JUNGLE", undefined, "syndra") }); // typed again in another slot: it moves
    step({ foes: placeInSlot(b.foes, "MID", undefined, "syndra") });
    step({ draft: { ...b.draft, MID: "ahri" } });
    step({ draft: { ...b.draft, BOT: "xayah" } });
    step({ foes: [...b.foes, { id: "poppy" }] });
    expect(seen).toEqual(seen.map(() => []));
    expect(b).toEqual(DRAFT);
    expect(shown(b).SUPPORT!.length).toBeGreaterThan(0);
  });

  it("control: the check reports a duplicate pick, a banned pick and a candidate who is taken", () => {
    const bad: Board = { draft: { ...DRAFT.draft, TOP: "vi" }, foes: DRAFT.foes, bans: ["thresh", "ahri"] };
    expect(conflicts(bad, {})).toEqual(["vi twice", "ahri twice"]);
    expect(conflicts({ ...DRAFT, bans: ["rakan"] }, ranked(DRAFT))).toEqual(["rakan offered SUPPORT"]);
  });
});

describe("undo and Clear draft bring back the same recommendations", () => {
  const cases: [string, RemovedAt, string, Board][] = [
    ["an allied pick", { kind: "ally", role: "MID" }, "ahri", { ...DRAFT, draft: { ...DRAFT.draft, MID: undefined } }],
    ["an enemy pick", { kind: "enemy", role: "TOP" }, "gnar", { ...DRAFT, foes: placeInSlot(DRAFT.foes, "TOP", "gnar", undefined) }],
    ["a ban", { kind: "ban" }, "milio", { ...DRAFT, bans: removeBan(DRAFT.bans, "milio") }],
  ];
  it.each(cases)("%s removed, then undone", (_, at, id, after) => {
    const start = shown(DRAFT);
    const left = shown(freeze(after));
    expect(left).not.toEqual(start); // the removal reached the list, so the comparison below means something
    const free = (b: Board) => !b.bans.includes(id) && Object.values(read(b).fits).some((l) => l.some((c) => c.champion === id));
    expect([free(DRAFT), free(after)], `${id} can be picked only after the removal`).toEqual([false, true]);
    const removal = { at, id, before: DRAFT, after, when: 0 };
    expect(undoable(removal, after, UNDO_MS - 1)).toBe(true);
    expect(shown(removal.before)).toEqual(start);
  });

  it("after Clear draft, the same draft entered again in another order reads the same", () => {
    const start = shown(DRAFT);
    expect(Object.values(shown(EMPTY)).flat()).toEqual([]);
    let draft: Draft = {};
    for (const r of ["BOT", "MID", "JUNGLE"] as const) draft = { ...draft, [r]: DRAFT.draft[r] };
    expect(shown({ draft, foes: [...DRAFT.foes].reverse(), bans: [...DRAFT.bans].reverse() })).toEqual(start);
  });
});

describe("role swaps", () => {
  it("swapping two enemy roles moves lane counters only: every draft-fit score stays, and swapping back restores the list", () => {
    const swap = (foes: EnemyPick[], id: string, from: Role, to: Role) => applyRole(foes, id, { kind: "confirm", role: to }, from);
    const swapped = freeze<Board>({ ...DRAFT, foes: swap(DRAFT.foes, "gnar", "TOP", "MID") });
    expect(placed(DRAFT).byRole).toMatchObject({ TOP: "gnar", MID: "syndra" });
    expect(placed(swapped).byRole).toMatchObject({ TOP: "syndra", MID: "gnar" });
    expect(conflicts(swapped, shown(swapped))).toEqual([]);

    const a = read(DRAFT), b = read(swapped);
    expect(a.fits.TOP!.length).toBeGreaterThan(0);
    expect(b.fits).toEqual(a.fits);
    expect(a.counters.TOP!.vs).toEqual(["gnar"]);
    expect(b.counters.TOP!.vs).toEqual(["syndra"]);

    const back = freeze<Board>({ ...DRAFT, foes: swap(swapped.foes, "gnar", "MID", "TOP") });
    expect(back.foes).toEqual(DRAFT.foes);
    expect(shown(back)).toEqual(shown(DRAFT));
  });

  it("a flex champion moved from Mid to Bot leaves Mid open and reads its Bot pairings, not its Mid ones", () => {
    const viktor = (role: string) => (role === "BOT" ? data.botPairings.find((p) => p.champion === "viktor")! : data.midJungle.find((p) => p.anchor === "viktor" && p.role === role)!);
    const mid = freeze({ ally: { MID: "viktor" }, enemy: {}, bans: ["thresh"] });
    const midRows = shown({ draft: mid.ally, foes: [], bans: mid.bans });
    for (const id of viktor("MID").clashDefault) expect(savedRow(midRows, "JUNGLE", id), id).toBe("default");

    const moved = withPair(mid, { BOT: "viktor" });
    expect(moved.ally).toEqual({ BOT: "viktor" });
    const b: Board = { draft: moved.ally, foes: [], bans: moved.bans! };
    const rows = shown(b);
    expect(conflicts(b, rows)).toEqual([]);
    for (const id of viktor("BOT").clashDefault) expect(savedRow(rows, "SUPPORT", id), id).toBe("default");
    expect(rows.JUNGLE!.filter((c) => c.fit.saved).map((c) => c.champion)).toEqual([]);
  });
});

describe("saved pairings survive the draft", () => {
  const xayah = data.botPairings.find((p) => p.champion === "xayah")!;
  const supports = (b: Board) => {
    const rows = shown(b).SUPPORT!;
    const by = (s: string) => rows.filter((c) => c.fit.saved === s).map((c) => c.champion).sort();
    return { default: by("default"), alt: by("alt") };
  };
  const without = (ids: string[], gone: string[]) => ids.filter((id) => !gone.includes(id)).sort();

  it("Rakan banned or taken: Xayah's alternatives stay alternatives, and lifting the ban makes him the default again", () => {
    const full = { default: ["rakan"], alt: without(xayah.alternatives, DRAFT.bans) };
    expect(supports(DRAFT)).toEqual(full);
    const banned: Board = { ...DRAFT, bans: addBan(DRAFT.bans, "rakan", onBoard(DRAFT)) };
    expect(supports(banned)).toEqual({ ...full, default: [] });
    expect(supports({ ...DRAFT, foes: placeInSlot(DRAFT.foes, "SUPPORT", undefined, "rakan") })).toEqual({ ...full, default: [] });
    expect(supports({ ...banned, bans: removeBan(banned.bans, "rakan") })).toEqual(full);
  });
});

describe("a shared draft link", () => {
  // The allied slots of the room as the page renders it for a link.
  const drawerData = getDrawerData();
  const allies = (query: string) => {
    link.query = query;
    const html = renderToStaticMarkup(createElement(DraftRoomView, { data, sources, drawerData, metaPicks: {} }));
    const row = html.slice(html.indexOf('class="team-row ally'), html.indexOf('class="team-row enemy'));
    return Object.fromEntries(row.split('data-role="').slice(1).flatMap((slot) => {
      const id = /data-champ="([^"]+)"/.exec(slot)?.[1];
      return id ? [[slot.slice(0, slot.indexOf('"')), id]] : [];
    }));
  };

  it("opens the draft it was copied from", () => {
    expect(allies(draftQuery({ draft: DRAFT.draft, vs: enemyPicksParam(DRAFT.foes), bans: DRAFT.bans }))).toEqual(DRAFT.draft);
    expect(allies("top=aatrox&jungle=vi&mid=ahri&bot=jhin&support=bard")).toEqual({ TOP: "aatrox", JUNGLE: "vi", MID: "ahri", BOT: "jhin", SUPPORT: "bard" });
  });

  // Same rule as a stored board (lib/draft-persist.ts sanitizeBoard): roles are read Top to Support, whatever the link's order.
  it("locks a champion named in several allied roles only in the first, and leaves the others open", () => {
    expect(allies("top=aatrox&mid=aatrox&bot=jhin")).toEqual({ TOP: "aatrox", BOT: "jhin" });
    expect(allies("mid=aatrox&bot=jhin&top=aatrox")).toEqual({ TOP: "aatrox", BOT: "jhin" });
    expect(allies("jungle=vi&mid=vi&support=vi")).toEqual({ JUNGLE: "vi" });
    expect(allies("top=not-a-champion&mid=aatrox&support=aatrox")).toEqual({ MID: "aatrox" });
  });
});

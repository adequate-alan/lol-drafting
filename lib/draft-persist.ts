// Persistent Draft Room (alan, 2026-10-18): the room is a workspace, not a page that resets when you leave it. The board
// (five ally slots, five enemy slots), the highlighted role tab, the list filter and a chosen pro meta patch are kept in
// this browser's localStorage, so going to another section, refreshing or reopening the site brings the draft back.
// "I'm playing" keeps its own key (lib/my-role.ts) and is never stored here.
//
// Never lose a draft silently (alan, 2026-12-08, UI audit C1): when a link replaces a board that had picks, the room
// keeps the previous board for this tab (REPLACED_KEY in sessionStorage) and offers to restore it whole: allied picks,
// enemy picks and their roles, bans, the open role tab, the list filter and a chosen patch. A link that brings one champion or a pair (`?add=support:alistar`, addHref) joins the current board
// instead of replacing it; only a full board (role slots, ?vs=, ?shell=: a shared draft, a comp, a pro game) replaces.
//
// Precedence: a URL that names a board (any role slot, ?vs= or ?shell=: a shared draft, a Pro Drafts or Comp Library
// link, Back to Draft Room) always wins and replaces what was stored; only a bare room URL restores. Clear draft empties
// the stored picks. Stored ids are checked against the roster: unknown ids are dropped, a champion appears once.
import { ROLES, type Role } from "./schema";
import { sanitizePicks, type EnemyPick } from "./enemy-roles";
import { cleanBans } from "./bans";

export const DRAFT_BOARD_KEY = "draft-room:board";

export type StoredBoard = {
  ally: Partial<Record<Role, string>>;
  enemy: Partial<Record<Role, string>>; // the board as shown (older stored boards hold only this: read as confirmed roles)
  foes?: EnemyPick[]; // the enemy picks in entry order with their confirmed or flexible roles (lib/enemy-roles.ts)
  bans?: string[]; // champions banned this draft, in entry order, ten at most (lib/bans.ts)
  focus?: Role; // the role tab chosen, only while that role is open
  filter?: string; // the list filter, when not "all"
  patch?: string; // a chosen pro meta patch, as the room keeps it
};

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const safe = <T,>(f: () => T): T | undefined => { try { return f(); } catch { return undefined; } };
const roleOf = (v: unknown): Role | undefined => (typeof v === "string" ? ROLES.find((r) => r === v.toUpperCase()) : undefined);
const BOARD_KEYS = [...ROLES.map((r) => r.toLowerCase()), "vs", "shell", "ban"];
const PLAIN = /^[a-z0-9._ -]{1,40}$/i;

/** Whether the URL brings its own board, which then wins over anything stored. */
export const explicitBoard = (q: Pick<URLSearchParams, "has">) => BOARD_KEYS.some((k) => q.has(k));

const isEmpty = (b: StoredBoard) => !ROLES.some((r) => b.ally[r] || b.enemy[r]) && !b.foes?.length && !b.bans?.length;

/** The enemy picks a board holds: its stored list, else (older boards) each shown champion confirmed in its slot. */
export const foesOf = (b: StoredBoard): EnemyPick[] => b.foes ?? ROLES.flatMap((r) => (b.enemy[r] ? [{ id: b.enemy[r]!, role: r }] : []));

/**
 * A stored board made safe to load: only known champions, each at most once (ally slots first, in role order), a focus
 * only on an open ally role, a filter from `filters`, a plain patch string. Anything unreadable gives undefined.
 */
export function sanitizeBoard(value: unknown, championIds: ReadonlySet<string>, filters: readonly string[]): StoredBoard | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const v = value as Record<string, unknown>;
  const seen = new Set<string>();
  const side = (raw: unknown) => {
    const out: Partial<Record<Role, string>> = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    for (const r of ROLES) {
      const id = (raw as Record<string, unknown>)[r];
      if (typeof id === "string" && championIds.has(id) && !seen.has(id)) { out[r] = id; seen.add(id); }
    }
    return out;
  };
  const ally = side(v.ally), enemy = side(v.enemy);
  const focus = roleOf(v.focus);
  const board: StoredBoard = { ally, enemy };
  if (Array.isArray(v.foes)) board.foes = sanitizePicks(v.foes, championIds, new Set(Object.values(ally) as string[]));
  // A ban never names a champion that is on the board.
  const bans = cleanBans(v.bans, championIds, [...seen, ...foesOf(board).map((f) => f.id)]);
  if (bans.length) board.bans = bans;
  if (focus && !ally[focus]) board.focus = focus;
  if (typeof v.filter === "string" && v.filter !== "all" && filters.includes(v.filter)) board.filter = v.filter;
  if (typeof v.patch === "string" && PLAIN.test(v.patch)) board.patch = v.patch;
  return board;
}

/** The stored board, sanitized; undefined when nothing usable is stored or storage is blocked. */
export function readBoard(store: Store | undefined, championIds: ReadonlySet<string>, filters: readonly string[]): StoredBoard | undefined {
  const raw = store ? safe(() => store.getItem(DRAFT_BOARD_KEY)) : undefined;
  if (!raw) return undefined;
  return sanitizeBoard(safe(() => JSON.parse(raw)), championIds, filters);
}

/** Saves the board. An empty board with no settings removes the key, so Clear draft leaves no picks behind. */
export function writeBoard(store: Store | undefined, board: StoredBoard): void {
  if (!store) return;
  const clean: StoredBoard = { ally: {}, enemy: {} };
  for (const r of ROLES) { if (board.ally[r]) clean.ally[r] = board.ally[r]; if (board.enemy[r]) clean.enemy[r] = board.enemy[r]; }
  if (board.foes?.length) clean.foes = board.foes.map((p) => ({ ...p }));
  if (board.bans?.length) clean.bans = [...board.bans];
  if (board.focus && !board.ally[board.focus]) clean.focus = board.focus;
  if (board.filter && board.filter !== "all") clean.filter = board.filter;
  if (board.patch) clean.patch = board.patch;
  if (isEmpty(clean) && !clean.focus && !clean.filter && !clean.patch) { safe(() => store.removeItem(DRAFT_BOARD_KEY)); return; }
  safe(() => store.setItem(DRAFT_BOARD_KEY, JSON.stringify(clean)));
}

/**
 * The board the room opens with: the URL's when it names one; otherwise the stored board, with any focus, filter or
 * patch the URL does give taking precedence. `restored` says whether stored picks were brought back.
 */
export function openingBoard(q: Pick<URLSearchParams, "has" | "get">, stored: StoredBoard | undefined): { stored?: StoredBoard; restored: boolean } {
  if (explicitBoard(q) || !stored) return { restored: false };
  const board: StoredBoard = { ...stored };
  const focus = roleOf(q.get("focus"));
  if (focus) board.focus = board.ally[focus] ? undefined : focus;
  if (q.get("filter")) board.filter = q.get("filter")!;
  if (q.get("patch")) board.patch = q.get("patch")!;
  return { stored: board, restored: !isEmpty(stored) };
}

/** Browser helper (client only). */
export const localStore = (): Store | undefined => safe(() => window.localStorage);

/**
 * The stored board with a pair placed on the allied side (Pairing Explorer's "Open in Draft Room", alan 2026-11-13): each
 * champion goes to its role, replacing only that slot; the same champion anywhere else on the board leaves it (a champion
 * appears once); every other pick, the enemy team and the room's settings stay as they were. The open tab moves to the
 * first role still empty, if any.
 */
export function withPair(board: StoredBoard | undefined, picks: Partial<Record<Role, string>>): StoredBoard {
  const b: StoredBoard = board ? { ...board, ally: { ...board.ally }, enemy: { ...board.enemy }, foes: board.foes?.map((f) => ({ ...f })) } : { ally: {}, enemy: {} };
  const ids = new Set(Object.values(picks).filter(Boolean) as string[]);
  for (const r of ROLES) {
    if (b.ally[r] && ids.has(b.ally[r]!)) delete b.ally[r];
    if (b.enemy[r] && ids.has(b.enemy[r]!)) delete b.enemy[r];
  }
  if (b.foes) b.foes = b.foes.filter((f) => !ids.has(f.id));
  if (b.bans) b.bans = b.bans.filter((id) => !ids.has(id)); // a champion placed on purpose is no longer banned
  for (const r of ROLES) if (picks[r]) b.ally[r] = picks[r];
  b.focus = ROLES.find((r) => !b.ally[r]);
  return b;
}

// ---------- never lose a draft silently (UI audit C1) ----------

export const REPLACED_KEY = "draft-room:replaced";
/** This tab's storage (client only): the replaced draft does not follow the user to another tab. */
export const tabBoardStore = (): Store | undefined => safe(() => window.sessionStorage);

type Picks = { ally: Partial<Record<Role, string>>; foes: readonly EnemyPick[]; bans?: readonly string[] };
const picksKey = (ally: Partial<Record<Role, string>>, foes: readonly EnemyPick[], bans: readonly string[] = []) =>
  JSON.stringify([ROLES.map((r) => ally[r] ?? ""), foes.map((f) => [f.id, f.role ?? "", (f.flex ?? []).join("/")]), [...bans]]);

/** Whether two boards hold the same draft: allies by role, enemies in order with their roles, bans in order. Settings are ignored. */
export const samePicks = (a: Picks, b: StoredBoard) => picksKey(a.ally, a.foes, a.bans) === picksKey(b.ally, foesOf(b), b.bans);

/** The board a link is about to replace: the stored one, when it has picks or bans and they differ from the incoming board. */
export function replacedBoard(next: Picks, stored: StoredBoard | undefined): StoredBoard | undefined {
  return stored && !isEmpty(stored) && !samePicks(next, stored) ? stored : undefined;
}

/** A link that adds champions to the current draft: `/?add=support:alistar` (one champion) or a pair. */
export const addHref = (picks: Partial<Record<Role, string>>) => `/?add=${ROLES.filter((r) => picks[r]).map((r) => `${r.toLowerCase()}:${picks[r]}`).join(",")}`;

/** The picks an `?add=` value names: known champions only, one per role, a champion once. */
export function parseAdd(value: string | null | undefined, championIds: ReadonlySet<string>): Partial<Record<Role, string>> {
  const out: Partial<Record<Role, string>> = {};
  const seen = new Set<string>();
  for (const part of (value ?? "").split(",")) {
    const [r, id] = part.split(":");
    const role = roleOf(r);
    if (role && id && championIds.has(id) && !out[role] && !seen.has(id)) { out[role] = id; seen.add(id); }
  }
  return out;
}

/**
 * Whether adding these picks changes something already on the board: a different champion locked in one of their roles,
 * one of them already placed somewhere else (it moves), or one of them banned (the add lifts that ban, withPair). A pick
 * that only fills an open slot displaces nothing.
 */
export function addDisplaces(board: StoredBoard | undefined, picks: Partial<Record<Role, string>>): boolean {
  if (!board) return false;
  const ids = new Set(Object.values(picks).filter(Boolean) as string[]);
  return ROLES.some((r) => (picks[r] && board.ally[r] && board.ally[r] !== picks[r]) || (board.ally[r] && ids.has(board.ally[r]!) && picks[r] !== board.ally[r]))
    || foesOf(board).some((f) => ids.has(f.id)) || (board.bans ?? []).some((id) => ids.has(id));
}

/** The stored board with the added picks, keeping the role tab the draft was on while that role stays open. */
export function withAdded(board: StoredBoard | undefined, picks: Partial<Record<Role, string>>): StoredBoard {
  const b = withPair(board, picks);
  b.focus = board?.focus && !b.ally[board.focus] ? board.focus : undefined;
  return b;
}

/** The replaced board kept for this tab, sanitized like the stored one (bans, role tab, filter and patch included). */
export function readReplaced(store: Store | undefined, championIds: ReadonlySet<string>, filters: readonly string[] = []): StoredBoard | undefined {
  const raw = store ? safe(() => store.getItem(REPLACED_KEY)) : undefined;
  const b = raw ? sanitizeBoard(safe(() => JSON.parse(raw)), championIds, filters) : undefined;
  return b && !isEmpty(b) ? b : undefined;
}

export function writeReplaced(store: Store | undefined, board: StoredBoard | undefined): void {
  if (!store) return;
  if (!board || isEmpty(board)) { safe(() => store.removeItem(REPLACED_KEY)); return; }
  safe(() => store.setItem(REPLACED_KEY, JSON.stringify({ ally: board.ally, enemy: board.enemy, foes: board.foes, bans: board.bans, focus: board.focus, filter: board.filter, patch: board.patch })));
}

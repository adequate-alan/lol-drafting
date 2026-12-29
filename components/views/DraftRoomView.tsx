"use client";
import { useSearchParams } from "next/navigation";
import { useRef } from "react";
import { ownQuery } from "@/lib/my-role";
import { DraftRoom } from "@/components/DraftRoom";
import { parseEnemyPicks } from "@/lib/enemy-roles";
import type { DraftData, DrawerData } from "@/lib/data";
import { ROLES, type Role, type Source } from "@/lib/schema";
import { parseRole } from "@/lib/my-role";
import type { Filter } from "@/lib/candidates";
import { addDisplaces, foesOf, localStore, openingBoard, parseAdd, readBoard, replacedBoard, withAdded, type StoredBoard } from "@/lib/draft-persist";
import { cleanBans, parseBans } from "@/lib/bans";

const FILTERS: Filter[] = ["all", "synergy", "pro", "fit", "counter", "priority", "rotation", "blind"];

export function DraftRoomView({ data, sources, drawerData, metaPicks }: {
  data: DraftData; sources: Record<string, Source>; drawerData: DrawerData;
  metaPicks: Record<string, { picks: number; winRate: number; lowSample: boolean }>;
}) {
  const q = useSearchParams();
  const ids = new Set(data.champions.map((c) => c.id));
  // A bare room URL reopens the draft this browser left (lib/draft-persist.ts); a URL naming a board always wins.
  const kept = typeof window === "undefined" ? undefined : readBoard(localStore(), ids, FILTERS);
  // A link that brings one champion or a pair (?add=) joins the draft in progress; only a full board replaces it.
  const add = parseAdd(q.get("add"), ids);
  const adding = Object.keys(add).length > 0;
  const { stored, restored } = adding ? { stored: withAdded(kept, add), restored: true } : openingBoard(q, kept);
  const initial: Partial<Record<Role, string>> = {};
  const shellId = q.get("shell");
  const shell = shellId ? data.shells.find((s) => s.id === shellId) : undefined;
  for (const role of ROLES) {
    const v = stored ? stored.ally[role] : shell ? shell.slots[role].champion : q.get(role.toLowerCase());
    // A champion is on the board once: a link that repeats one keeps the first role, as a stored board does.
    if (typeof v === "string" && ids.has(v) && !Object.values(initial).includes(v)) initial[role] = v;
  }
  // Enemy picks keep their entry order and how each role was set: `top:aatrox` confirmed, a bare id placed automatically.
  const initialEnemy = stored ? foesOf(stored) : parseEnemyPicks(q.get("vs"), data.champions, Object.values(initial) as string[]);
  // Bans (lib/bans.ts): from ?ban= or the stored board, never a champion that is on the board.
  const onBoard = [...(Object.values(initial) as string[]), ...initialEnemy.map((p) => p.id)];
  const initialBans = stored ? cleanBans(stored.bans ?? [], ids, onBoard) : parseBans(q.get("ban"), ids, onBoard);
  // Coming back from Pro Builds: the role being picked and the list filter the draft was left on.
  const focus = stored ? stored.focus : parseRole(q.get("focus"));
  const initialFocus = focus && !initial[focus] ? focus : undefined;
  const initialFilter = FILTERS.find((f) => f === (stored ? stored.filter : q.get("filter")));
  const patch = (stored ? stored.patch : q.get("patch")) ?? undefined;
  // A new board from outside (a link, Back to Draft Room, Open in Draft Room) starts a fresh room. The room's own URL
  // writes (every lock replaces the query so the draft can be shared) must not: Next.js echoes them through
  // useSearchParams, and re-keying there rebuilt the room on every lock, dropping the tab, filter, open rows, focus
  // and the Clear draft undo.
  const key = useRef<string>(undefined);
  // The draft this link replaced, if it had picks or bans: the room offers to restore it (never lose a draft silently).
  const replaced = useRef<StoredBoard>(undefined);
  if (key.current === undefined || !ownQuery(q.toString())) {
    key.current = JSON.stringify(initial) + JSON.stringify(initialEnemy) + (patch ?? "") + (initialBans.length ? `|${initialBans.join()}` : "");
    replaced.current = adding ? (addDisplaces(kept, add) ? kept : undefined) : replacedBoard({ ally: initial, foes: initialEnemy, bans: initialBans }, kept);
  }
  return (
    <DraftRoom key={key.current} data={data} sources={sources} drawerData={drawerData}
      initial={initial} initialEnemy={initialEnemy} initialBans={initialBans} initialFocus={initialFocus} initialFilter={initialFilter} initialPatch={patch} restored={restored} replaced={replaced.current} metaPicks={metaPicks}
      legacyCheck={q.get("legacy") === "1"} />
  );
}

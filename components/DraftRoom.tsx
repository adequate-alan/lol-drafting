"use client";
import { useKeyboardRoom } from "./useKeyboardRoom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ListGlide } from "@/components/ListGlide";
import { flyPick, landNow, portraitOf, uncovered, type Box } from "@/lib/pick-flight";
import { clearLights, light } from "@/lib/stage-light";
import { Fragment, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { picksOf, profile, RULES, warnings, type Draft, type DraftWarning } from "@/lib/evaluate";
import { teamNeeds, type Recommendation } from "@/lib/recommend";
import { hoverEnter, hoverLeave } from "@/lib/hover-intent";
import { blank, compFitOf, draftCandidates, hasSignal, startingCandidates, type Candidate, type Filter } from "@/lib/candidates";
import { ROLES, type Attr, type Role, type Source } from "@/lib/schema";
import { handoffDir, handoffPanel, isHandoff, settlePanel, type HandoffAsk } from "@/lib/role-handoff";
import { slideFromActive } from "@/components/SlideSelection";
import type { Tier } from "@/lib/pool-stats";
import type { PriorityData } from "@/lib/pro-priority";
import { describeLine } from "@/lib/evidence";
import { patchKey, patchLabel, patchesOf, priorityMarks } from "@/lib/pro-priority";
import { blindLabel, defaultPatch, engineReader, rotationLabel, sortForView, startLine, startingPicks, type StartView, type StartingPick } from "@/lib/starting-picks";
import { counterPicks, describeEvidence, describePro, emptyText, laneMatchups, poolTier, preliminaryText, tierLabel, type Counter, type EnemyDraft, type RoleCounters } from "@/lib/counters";
import { matchWhy, similarProDrafts, similarShells, type ProSuggestion, type SuggestData } from "@/lib/suggest";
import type { DraftData, DrawerData } from "@/lib/data";
import { ChampionDrawer, useDrawerIndex, type DrawerTarget } from "./ChampionDrawer";
import { CompCheck, CompStatus, CompSummaryLine, planFlags, useCandidateReads, usePlanRead, type SiegeCell } from "./CompCheck";
import { ChampionHoverCard, useHoverIntent } from "./ChampionInteraction";
import { useLeave } from "./useLeave";
import { StatusStrip } from "./StatusStrip";
import { GenRang } from "./GenRang";
import { PairingCard, type CardRecord } from "./PairingCard";
import { proposedCard } from "@/lib/proposed";
import { Disclosure } from "./Disclosure";
import { LaneMatchups } from "./LaneMatchups";
import { JungleTypeLine } from "./JungleTypeLine";
import { CounterTrigger, MetaEvidenceTrigger, ProEvidenceTrigger, type ProCtx } from "./EvidenceCards";
import { Select } from "./Select";
import { Popover } from "./Popover";
import { AUTO_BUILDS_KEY, MY_ROLE_KEY, buildsEntry, draftQuery, markOwnQuery, myBuildsHref, opensBuilds, parseRole } from "@/lib/my-role";
import { noteDraftRole, restoredDraftRole, sessionStore } from "@/lib/synergy-nav";
import { foesOf, localStore, readReplaced, tabBoardStore, samePicks, writeBoard, writeReplaced, type StoredBoard } from "@/lib/draft-persist";
import { ChampIcon, ChampionRow, Checkbox, WarningBadge, type Severity } from "./ui";
import { scrollBehavior, shakeOnce, takenExact } from "@/lib/motion";
import { CopyLink } from "./CopyLink";
import { useDrawerFromUrl } from "./useDrawerFromUrl";
import { whyOff } from "./whyOff";
import { duoRead, explorerHref, kitsById, noteFor, topRead, type ChampionKit } from "@/lib/pairings";
import type { PairingNote } from "@/lib/schema";
import { rovingIndex, rovingKeys } from "./roving";
import { BOARD_KEY, boardKeyLabel, wantsBoard } from "@/lib/board-shortcut";
import { isLaneRole, PAIR_LABEL, USAGE_LABEL, type MidPair, type TopUsageMark, type TopUsageMarks } from "@/lib/top-draft";
import { boardTraits, TRAIT_LABEL, type CompResponse, type TraitHit } from "@/lib/jungle-context";
import { comparePatch } from "@/lib/patch";
import { COMPARE_MAX, effectLine, pruneCompare, readCompare, sameCompare, tabStore, toggleCompare, writeCompare, type CompareState, type PreviewEffect } from "@/lib/candidate-preview";
import { ComparePanel, EffectList, PreviewBlock } from "./CandidateCompare";
import type { BlindLine } from "@/lib/top-blind";
import { undoable, undoHere, undoKey, UNDO_MS, type Board, type Removal, type RemovedAt } from "@/lib/local-undo";
import { applyRole, counterClaim, enemyPicksParam, placeInSlot, readEnemy, type EnemyPick, type EnemyRead, type Placement, type RoleAction } from "@/lib/enemy-roles";
import { Bans } from "./Bans";
import { Odometer } from "./Odometer";
import { Toasts } from "./Toasts";
import { FanStack } from "./FanStack";
import { useEnemyDrag, useSwipeTray, type TrayAt } from "./useSlotGestures";
import { HOLD_MS, dropToast, pushToast, type Toast } from "@/lib/toast-stack";
import { groupChips } from "@/lib/chip-groups";
import { RecordLine } from "./RecordLine";
import { BANNED, addBan, banRefusal, bansParam, removeBan, takenText, unbanned, unbannedByRole } from "@/lib/bans";
import { TeamMark, teamMarkKey } from "./TeamLogo";
import { EnemyAdd, EnemyRoleMenu, UnplacedEnemies, roleTagNote, laneFoeNote } from "./EnemyRoles";
import { gameLabel, teamName } from "@/lib/team-name";
import { Chevron, CloseMark } from "@/components/icons";

const ROLE_LABEL: Record<Role, string> = { TOP: "Top", JUNGLE: "Jungle", MID: "Mid", BOT: "Bot", SUPPORT: "Support" };
// Lane partner: with Bot locked, Support is the natural next pick (and the other way round).
const PARTNER: Partial<Record<Role, Role>> = { BOT: "SUPPORT", SUPPORT: "BOT", MID: "JUNGLE", JUNGLE: "MID" };
// Whom an open role plays against: its lane opponent, or both enemy bot laners.
const LANE: Record<Role, Role[]> = { TOP: ["TOP"], JUNGLE: ["JUNGLE"], MID: ["MID"], BOT: ["BOT", "SUPPORT"], SUPPORT: ["BOT", "SUPPORT"] };

// Display grouping only: which rule warnings read as a structural hole versus something to keep an eye on.
// The rules themselves (lib/evaluate.ts) are unchanged.
const CRITICAL = new Set(["no-engage", "needs-fight-starter", "no-frontline", "insufficient-peel", "vulnerable-hard-engage"]);
const severityOf = (w: DraftWarning): Severity => (CRITICAL.has(w.id) ? "critical" : "caution");

const KIND_LABEL: Record<string, string> = { saved: "Saved", proposed: "Proposed", synergy: "Kit synergy", need: "Need", matchup: "Matchup", counter: "Counter", risk: "Risk" };
const STATUS = { default: "Preferred", alt: "Alt", fits: "Fits" } as const;
const REC_LIMIT = 8; // picker and role-tab hints: the top of the draft-fit list
const ROW_LIMIT = 12; // unified list rows shown before "Show all"
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" }, { key: "synergy", label: "Synergy" }, { key: "pro", label: "Pro" }, { key: "fit", label: "Best fit" }, { key: "counter", label: "Counters" },
];
// The pro meta filters sit in one menu once drafting starts (alan, 2026-10-19): the labels stay on every row.
const META_FILTERS: { key: Filter; label: string }[] = [
  { key: "rotation", label: "First rotation" }, { key: "blind", label: "Blind" }, { key: "priority", label: "Pro priority" },
];
// Before anything is locked: the pro meta starting picks and their own views (lib/starting-picks.ts).
const START_FILTERS: { key: Filter & StartView; label: string }[] = [
  { key: "all", label: "Recommended" }, { key: "rotation", label: "First rotation" }, { key: "blind", label: "Blind picks" }, { key: "priority", label: "Pro priority" },
];
const ALL_FILTERS: string[] = [...FILTERS, ...META_FILTERS].map((f) => f.key);
const BLIND_OFF = "No classified blind picks for this role on this patch";
const START_NOTE = "Before any pick: champions with recorded pro picks in this role on the patch. First rotation = picks within the team's first three. Your pool first (Core, Depth, Prepared / flex), "
  + "then everyone else; each by first-rotation picks, then role picks, then presence. Real counts only, no score. "
  + "Once a pick is locked the list orders by your saved pairings and comp fit, and these stay labels.";
const enemyDraftOf = (list: (string | undefined)[]): EnemyDraft => Object.fromEntries(ROLES.flatMap((r, i) => (list[i] ? [[r, list[i]]] : [])));
const ORDER_NOTE = "Order: your preferred pairing first, then comp fit (synergy with your picks, team needs, matchups and risks). "
  + "Synergy, Pro, Counter, First rotation and Pro priority are labels on each row; pro game counts, counters and presence never move a row. Ties go to the row with more signals.";

export function DraftRoom({ data, sources, drawerData, initial, initialEnemy, initialBans = [], initialFocus, initialFilter = "all", initialPatch, restored = false, replaced, metaPicks, legacyCheck = false }: {
  data: DraftData;
  sources: Record<string, Source>;
  drawerData: DrawerData;
  initial: Draft;
  initialEnemy: EnemyPick[]; // from ?vs= (top:aatrox confirmed, a bare id placed automatically) or the stored board
  initialBans?: string[]; // from ?ban= or the stored board (lib/bans.ts)
  initialFocus?: Role; initialFilter?: Filter; // restored on the way back from Pro Builds
  initialPatch?: string; // ?patch=: the pro meta patch, when chosen
  restored?: boolean; // the board came back from this browser's storage (lib/draft-persist.ts), not from the URL
  replaced?: StoredBoard; // the draft this link replaced, offered back under the header (never lose a draft silently)
  metaPicks: Record<string, { picks: number; winRate: number; lowSample: boolean }>;
  legacyCheck?: boolean; // ?legacy=1: a debugging switch that adds the previous Comp Check rules under Full analysis
}) {
  const [draft, setDraft] = useState<Draft>(initial);
  // The enemy picks in the order they were entered, each with a confirmed or flexible role or none (lib/enemy-roles.ts).
  // The board places the whole lineup at once; `enemy` is that board, one slot per role in ROLES order.
  const [foes, setFoes] = useState<EnemyPick[]>(initialEnemy);
  // Champions banned this draft (lib/bans.ts): out of the candidate lists and the pickers, and nothing else.
  const [bans, setBans] = useState<string[]>(initialBans);
  const readFoes = useCallback((list: EnemyPick[]) => readEnemy(list, data.champions, data.enemyRoles.book, data.enemyRoles.patch), [data.champions, data.enemyRoles]);
  const foeRead = useMemo(() => readFoes(foes), [readFoes, foes]);
  const enemy = useMemo(() => ROLES.map((r) => foeRead.byRole[r]), [foeRead]);
  const [focus, setFocus] = useState<Role | undefined>(initialFocus);
  const [hover, setHover] = useState<string>();
  // The slot preview follows the row the pointer rests on, not every row it crosses: a short intent delay, and leaving
  // a row waits a moment so moving to the next row swaps the preview instead of blanking it in between.
  const previewTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const preview = (id: string | undefined) => { clearTimeout(previewTimer.current); previewTimer.current = setTimeout(() => setHover(id), id ? 80 : 120); };
  useEffect(() => () => clearTimeout(previewTimer.current), []);
  const [drawer, setDrawer] = useState<DrawerTarget>();
  useDrawerFromUrl(setDrawer, (id) => data.champions.some((c) => c.id === id));
  const [pinned, setPinned] = useState(false);
  const [filter, setFilter] = useState<Filter>(initialFilter);
  // Pro meta patch: the newest with usable pro evidence unless one is chosen (kept in the URL). Never combined.
  const metaPatches = useMemo(() => patchesOf(drawerData.priority), [drawerData.priority]);
  const [chosenPatch, setChosenPatch] = useState<string | undefined>(() => initialPatch && metaPatches.includes(patchKey(initialPatch)) ? patchKey(initialPatch) : undefined);
  const roomPatch = chosenPatch ?? defaultPatch(drawerData.priority);
  // Pick-order engine (lib/top-draft.ts): first overall for every role, blind / response for Top.
  const reader = useMemo(() => engineReader(drawerData.priority.contributions.flatMap((c) => c.records), data.champions), [drawerData.priority, data.champions]);
  // The slot locked last ("ally:BOT", "enemy:MID"): only it plays the lock acknowledgement.
  const [fresh, setFresh] = useState<string>();
  // My Role: the role I play, kept in this browser. Separate from the role being picked below.
  const [myRole, setMyRoleState] = useState<Role>();
  const [autoBuilds, setAutoBuildsState] = useState(false);
  useEffect(() => {
    try { setMyRoleState(parseRole(localStorage.getItem(MY_ROLE_KEY))); setAutoBuildsState(localStorage.getItem(AUTO_BUILDS_KEY) === "1"); }
    catch { /* storage blocked: the preference lasts for this page only */ }
  }, []);
  const store = (k: string, v: string | undefined) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* see above */ } };
  const router = useRouter();
  const [showAll, setShowAll] = useState(false);
  // Candidate preview and comparison (alan, 2026-10-19; lib/candidate-preview.ts): a row click previews, only a Lock
  // button (or Shift+Enter) locks. Neither is ever part of the board, its URL or its stored copy; the comparison is kept
  // for this browser tab under its own key.
  const [previewed, setPreviewed] = useState<{ role: Role; id: string }>();
  const [compare, setCompareState] = useState<CompareState>({});
  const [cmpFolded, setCmpFolded] = useState(false);
  const setCompare = (next: CompareState) => { setCompareState(next); writeCompare(tabStore(), next); };
  // Clear draft keeps the last board for a few seconds so one misclick in champion select is recoverable.
  const [cleared, setCleared] = useState<{ draft: Draft; enemy: EnemyPick[]; compare: CompareState; bans: string[] }>();
  // Copy and undo feedback also rises into a toast stack (pattern 6, components/Toasts.tsx). While the visitor reads
  // the stack (hover, focus, tap) the undo windows below pause with it, so an Undo on screen always still works.
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastSeq = useRef(0);
  const toast = useCallback((t: Omit<Toast, "id">) => setToasts((l) => pushToast(l, { ...t, id: ++toastSeq.current })), []);
  const dropT = useCallback((key: string) => setToasts((l) => dropToast(l, key)), []);
  const heldAt = useRef<number | undefined>(undefined);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!cleared || held) return;
    const t = setTimeout(() => setCleared(undefined), 8000);
    return () => clearTimeout(t);
  }, [cleared, held]);
  // The draft a link replaced (alan, 2026-12-08): kept for this tab until it is restored or dismissed, so a refresh
  // still offers it. Clear draft has its own undo and drops it.
  const [prior, setPrior] = useState<StoredBoard | undefined>(replaced);
  useEffect(() => {
    if (replaced) writeReplaced(tabBoardStore(), replaced);
    else setPrior(readReplaced(tabBoardStore(), new Set(data.champions.map((c) => c.id)), ALL_FILTERS));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const title = useRef<HTMLHeadingElement>(null);
  // The notice leaves with its buttons, so keyboard focus goes to the page title, not to the top of the document.
  const dropPrior = (refocus = false) => { setPrior(undefined); writeReplaced(tabBoardStore(), undefined); if (refocus) title.current?.focus({ preventScroll: true }); };
  const board = useRef<HTMLDivElement>(null);
  const enemySlots = useRef<HTMLDivElement>(null);
  // Phone swipe tray (pattern 7, lib/slot-gestures.ts): which locked tile's actions are pulled in, if any.
  const [tray, setTray] = useState<TrayAt>();
  // Undo clear puts the picks and bans back with a short fade where they reappear (alan's motion brief 2026-12-11,
  // pattern 13), and says so. Clearing never animates. The board is restored before the first frame; the fade only
  // marks what came back, and a later undo starts a fresh one. Reduced motion keeps the fade (no movement).
  const [undone, setUndone] = useState(0);
  useLayoutEffect(() => {
    if (!undone) return;
    const v = getComputedStyle(document.documentElement).getPropertyValue("--dur-swap").trim(); // the minifier writes .16s
    const dur = (/ms$/.test(v) ? parseFloat(v) : parseFloat(v) * 1000) || 160;
    document.querySelectorAll<HTMLElement>(".board .draft-slot.locked .slot-icon, .ban-chip, .draft-mini .mini-slot.locked .champ").forEach((el) => {
      if (typeof el.animate !== "function") return;
      el.getAnimations().filter((a) => a.id === "restore").forEach((a) => a.cancel());
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur, easing: "cubic-bezier(.16, 1, .3, 1)", id: "restore" });
    });
    const t = setTimeout(() => setUndone(0), 1500);
    return () => clearTimeout(t);
  }, [undone]);
  // Undo one removal where it happened (lib/local-undo.ts, alan's motion brief pattern 13): the emptied slot or the bans
  // row offers Undo for a few seconds; it puts that board back only while nothing else changed. The champion that returns
  // fades in where it was and takes focus, so the keyboard carries on from it.
  const [removal, setRemoval] = useState<Removal>();
  const [reveal, setReveal] = useState(0);
  // Draft completion (stage light): the lock that completes my team sends one band of light across my five picks and
  // draws the row's gold rule, once. `swept` is the last completion already played, so a full board that loads, a
  // shared link, Undo and Restore never replay it, and reopening a role ends it at once.
  const [swept, setSwept] = useState(0);
  // What the enemy's pick changed, said once for assistive technology (the light itself is aria-hidden).
  // Two lines, so a pick that both re-ranks the role and exposes a weak point announces both. Every board change clears
  // them first (`update`), so a line never outlives the board it described and the same words can be said again.
  // Counts champions the enemy deliberately added (typed into a slot or "Add champion"). Only such a pick is "the enemy
  // pick" the light and its status lines speak of: Undo, Restore, a shared link or a role change re-rank without them.
  const [enemyPicks, setEnemyPicks] = useState(0);
  const [rankNote, setRankNote] = useState("");
  const [exposeNote, setExposeNote] = useState("");
  const [exposed, setExposed] = useState<{ n: number; ids: string[] }>({ n: 0, ids: [] });
  const [returned, setReturned] = useState<{ at: RemovedAt; id: string; n: number }>();
  useEffect(() => {
    if (!removal || held) return;
    const t = setTimeout(() => setRemoval(undefined), Math.max(0, UNDO_MS - (Date.now() - removal.when)));
    return () => clearTimeout(t);
  }, [removal, held]);
  // Reading the stack pauses the undo clock; leaving it moves the removal's start on by the time spent reading.
  const holdUndo = useCallback((h: boolean) => {
    if (h) { heldAt.current ??= Date.now(); setHeld(true); return; }
    if (heldAt.current === undefined) return;
    const d = Date.now() - heldAt.current;
    heldAt.current = undefined;
    setRemoval((r) => r && { ...r, when: r.when + d });
    setHeld(false);
  }, []);
  useLayoutEffect(() => {
    if (!returned) return;
    const { at, id } = returned;
    const slot = at.kind === "ban" ? document.querySelector<HTMLElement>(`.board .ban-chip[data-ban="${id}"]`)
      : document.querySelector<HTMLElement>(`.board .team-row.${at.kind} .draft-slot[data-role="${at.role}"]`);
    const shown = at.kind === "ban" ? slot : slot?.querySelector<HTMLElement>(".slot-icon");
    if (shown && typeof shown.animate === "function") {
      const v = getComputedStyle(document.documentElement).getPropertyValue("--dur-swap").trim();
      const dur = (/ms$/.test(v) ? parseFloat(v) : parseFloat(v) * 1000) || 160;
      shown.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur, easing: "cubic-bezier(.16, 1, .3, 1)", id: "restore" });
    }
    slot?.querySelector<HTMLElement>(at.kind === "ban" ? "button" : ".slot-body")?.focus({ preventScroll: true });
  }, [returned]);
  const drawerIndex = useDrawerIndex(drawerData);
  const hoverCard = useHoverIntent();
  const quick = useLeave(hoverCard.card && !drawer ? hoverCard.card : undefined);
  const names = useMemo(() => Object.fromEntries(data.champions.map((c) => [c.id, c.name])), [data.champions]);
  const byName = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of data.champions) { m.set(c.name.toLowerCase(), c.id); c.aliases.forEach((a) => m.set(a.toLowerCase(), c.id)); }
    return m;
  }, [data.champions]);
  const eventMap = useMemo(() => Object.fromEntries((data.events ?? []).map((e) => [e.id, e])), [data.events]);
  const draftLabels = useMemo(() => Object.fromEntries(data.proDrafts.map((d) => [d.id, gameLabel(d)])), [data.proDrafts]);

  // The condensed draft bar appears once the full board scrolls out of view.
  useEffect(() => {
    const el = board.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setPinned(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const update = (next: Draft, nextEnemy = foes, nextPatch = chosenPatch, nextBans = bans) => {
    setDraft(next);
    setFoes(nextEnemy);
    setRankNote(""); setExposeNote("");
    clearLights(board.current?.closest(".draft-room")); // any board input ends the washes the last one left (latest input wins)
    if (nextBans !== bans) setBans(nextBans);
    writeUrl(next, nextEnemy, nextPatch, focus, nextBans);
  };
  const writeUrl = (next: Draft, nextEnemy: EnemyPick[], nextPatch: string | undefined, nextFocus: Role | undefined, nextBans: string[] = bans) => {
    const q = new URLSearchParams();
    ROLES.forEach((r) => next[r] && q.set(r.toLowerCase(), next[r]!));
    const vs = enemyPicksParam(nextEnemy);
    if (vs) q.set("vs", vs);
    if (nextBans.length) q.set("ban", bansParam(nextBans));
    if (nextPatch) q.set("patch", patchLabel(nextPatch));
    // The role tab the user chose, so a refresh or Back keeps it (only while that role is open).
    if (nextFocus && !next[nextFocus]) q.set("focus", nextFocus.toLowerCase());
    if (legacyCheck) q.set("legacy", "1");
    // window.location keeps the GitHub Pages base path; usePathname() would drop it. Marked as the room's own write so
    // the page keeps this room (components/views/DraftRoomView.tsx).
    markOwnQuery(q.toString());
    window.history.replaceState(null, "", `${window.location.pathname}${q.size ? `?${q.toString().replace(/%2C/g, ",").replace(/%7C/g, "|").replace(/%3A/g, ":")}` : ""}`);
  };
  const noteRemoval = (at: RemovedAt, id: string, after: Board) => {
    setRemoval({ at, id, before: { draft, foes, bans }, after, when: Date.now() });
    const who = names[id] ?? id;
    toast({ key: "undo", tone: "info", action: "Undo", ttl: null,
      text: at.kind === "ban" ? `${who} unbanned` : `${who} removed from ${at.kind === "enemy" ? "enemy " : ""}${ROLE_LABEL[at.role]}` });
  };
  const lock = (role: Role, id: string | undefined) => {
    clearTimeout(previewTimer.current);
    setHover(undefined);
    setPreviewed(undefined);
    setFresh(`ally:${role}`);
    const next = { ...draft, [role]: id };
    // Locking the role being picked hands the room to the next open role (lib/role-handoff.ts). Asked before the commit,
    // while the locked tab is still the active one, so the underline can slide from it; the effect below decides.
    if (!id && draft[role]) noteRemoval({ kind: "ally", role }, draft[role]!, { draft: next, foes, bans });
    // The lock that completes my team: one band of light across my five picks and the final read's rule, once (stage light).
    if (id && !draft[role] && ROLES.every((r) => r === role || draft[r])) setReveal((n) => n + 1);
    if (id && role === active) { handoff.current = { from: role, at: Date.now() }; slideFromActive(roleTabs.current); }
    update(next);
    // Only a confirmed lock of my own role opens Pro Builds, and only with the preference on (alan, 2026-10-12).
    if (opensBuilds({ myRole, auto: autoBuilds, role, champion: id, previous: draft[role], hasBuilds: !!id && !!buildsEntry(drawerData.builds, id, role) }))
      router.push(myBuildsHref(drawerData.builds, id!, role, draftQuery({ draft: next, vs: enemyPicksParam(foes), bans, focus, filter })));
  };
  // A champion typed into an enemy role slot is confirmed there; one added without a role is placed with the whole
  // lineup, and every automatic placement is read again (confirmed roles never move).
  const lockEnemy = (i: number, id: string | undefined) => {
    setFresh(`enemy:${ROLES[i]}`);
    const next = placeInSlot(foes, ROLES[i], enemy[i], id);
    if (id) setEnemyPicks((n) => n + 1);
    if (!id && enemy[i]) noteRemoval({ kind: "enemy", role: ROLES[i] }, enemy[i]!, { draft, foes: next, bans });
    update(draft, next);
  };
  const addEnemy = (id: string) => {
    const next = [...foes.filter((p) => p.id !== id), { id }];
    const at = readFoes(next).placements.find((p) => p.id === id)?.role;
    if (at) setFresh(`enemy:${at}`);
    setEnemyPicks((n) => n + 1);
    update(draft, next);
  };
  const setEnemyRole = (id: string, action: RoleAction) => {
    const current = foeRead.placements.find((p) => p.id === id)?.role;
    if (action.kind === "confirm") setFresh(`enemy:${action.role}`);
    const next = applyRole(foes, id, action, current);
    if (action.kind === "remove" && current) noteRemoval({ kind: "enemy", role: current }, id, { draft, foes: next, bans });
    update(draft, next);
  };

  // Pattern 4: dragging an enemy champion onto another enemy slot is the role menu's "confirm this role".
  useEnemyDrag(enemySlots, (from, to) => {
    const id = enemy[ROLES.indexOf(from)];
    if (id) setEnemyRole(id, { kind: "confirm", role: to });
  });
  useSwipeTray(board, tray, setTray);
  // A tile swipes only while its row fits the screen: a row that scrolls sideways keeps its own scroll.
  useLayoutEffect(() => {
    board.current?.querySelectorAll<HTMLElement>(".draft-slots").forEach((r) => r.classList.toggle("fits", r.scrollWidth <= r.clientWidth + 1));
  });
  useEffect(() => {
    if (!tray) return;
    const off = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest(".slot-tray, .draft-slot.locked")) setTray(undefined); };
    document.addEventListener("pointerdown", off);
    return () => document.removeEventListener("pointerdown", off);
  }, [tray]);
  const trayFor = (side: "ally" | "enemy") => {
    if (!tray || tray.side !== side) return null;
    const i = ROLES.indexOf(tray.role), id = side === "ally" ? draft[tray.role] : enemy[i];
    if (!id) return null;
    const slotSel = `.board .team-row.${side} .draft-slot[data-role="${tray.role}"]`;
    return <SlotTray key={`${side}-${tray.role}`} id={id} name={names[id] ?? id} side={side} role={tray.role} onClose={() => setTray(undefined)}
      onChange={() => { setTray(undefined); requestAnimationFrame(() => document.querySelector<HTMLElement>(`${slotSel} .slot-change`)?.click()); }}
      onRemove={() => {
        setTray(undefined);
        if (side === "ally") lock(tray.role, undefined); else lockEnemy(i, undefined);
        requestAnimationFrame(() => document.querySelector<HTMLElement>(`${slotSel} .slot-undo`)?.focus({ preventScroll: true }));
      }} />;
  };

  // Everything read from the board is derived once per board change. Hovering a row, opening a card, switching the
  // filter or the role tab re-renders the room without re-ranking the roster (they were 70-160ms long tasks).
  // A lock shows at once (alan, 2026-10-16, interaction polish): the board, slots and tabs follow `draft` / `enemy`
  // immediately, and the ranking below reads deferred copies, so re-ranking never holds the lock back (it was a 300-400ms
  // task on a slow phone). Until it catches up the list is marked busy and keeps its previous rows.
  // A removal or Clear ranks at once. A first pick is deferred like any other lock (alan, 2026-12-07, UI/UX audit: it was
  // a 650-730ms task on a slow phone); the list below follows the deferred board (`listStarted`), so for that beat it
  // keeps showing the starting views, marked busy, never a started view over starting rows.
  const deferredDraft = useDeferredValue(draft), deferredRead = useDeferredValue(foeRead);
  const inPlay = (d: Draft, e: EnemyRead) => Object.values(d).some(Boolean) || e.placements.length > 0;
  const deferOk = inPlay(draft, foeRead) && ROLES.every((r) => !(deferredDraft[r] && !draft[r]));
  const dDraft = deferOk ? deferredDraft : draft, dRead = deferOk ? deferredRead : foeRead;
  const ranking = dDraft !== draft || dRead !== foeRead;
  // Every enemy champion is taken, placed or not.
  const takenNow = useMemo(() => [...Object.values(draft), ...foes.map((p) => p.id)].filter((x): x is string => !!x), [draft, foes]);
  // Banned champions cannot be picked either: the pickers leave them out and say why when one is typed.
  const banSet = useMemo(() => new Set(bans), [bans]);
  const blocked = useMemo(() => (bans.length ? [...takenNow, ...bans] : takenNow), [takenNow, bans]);
  const addBanned = (id: string) => { if (!banRefusal(bans, id, takenNow)) update(draft, foes, chosenPatch, addBan(bans, id, takenNow)); };
  const removeBanned = (id: string) => {
    const next = removeBan(bans, id);
    noteRemoval({ kind: "ban" }, id, { draft, foes, bans: next });
    update(draft, foes, chosenPatch, next);
  };
  const live = undoable(removal, { draft, foes, bans }, heldAt.current ?? Date.now()) ? removal : undefined;
  // An undo message lives exactly as long as its undo; Clear's as long as Undo clear.
  useEffect(() => { if (!live) dropT("undo"); }, [live, dropT]);
  useEffect(() => { if (!cleared) dropT("clear"); }, [cleared, dropT]);
  const undoRemoval = () => {
    if (!live) return;
    const { before, at, id } = live;
    setRemoval(undefined);
    dropT("undo");
    toast({ key: "undone", tone: "success", text: `${names[id] ?? id} put back`, ttl: HOLD_MS });
    update(before.draft, before.foes, chosenPatch, before.bans);
    setReturned((r) => ({ at, id, n: (r?.n ?? 0) + 1 }));
  };
  const undoAt = (at: RemovedAt) => (live && undoHere(live, at) ? { name: names[live.id] ?? live.id, onUndo: undoRemoval, key: undoKey(at) } : undefined);
  const { boardHits, enemyIds, picks, prof, warns, needs, enemyDraft, proAll, fits: allFits, counters: allCounters, unified: allUnified, starting: allStarting, recs: allRecs, similar, shells } = useMemo(() => {
    // The draft-fit score and Comp Check read every enemy champion, whatever its role; only the counters read roles.
    const enemyIds = dRead.placements.map((p) => p.id);
    const picks = picksOf(dDraft, data.champions);
    const enemyDraft = dRead.byRole;
    // Pro meta starting picks for every open role on the room's patch: the list before any pick, labels after.
    const taken = [...(Object.values(dDraft).filter(Boolean) as string[]), ...enemyIds];
    const marks = roomPatch ? priorityMarks(drawerData.priority, roomPatch) : {};
    const starting = Object.fromEntries(ROLES.filter((r) => !dDraft[r]).map((r) => [r, roomPatch
      ? startingPicks(drawerData.priority, data.pool, r, roomPatch, { reader }).rows.filter((s) => !taken.includes(s.champion)) : []])) as Partial<Record<Role, StartingPick[]>>;
    // One candidate list per open role (lib/candidates.ts). Pro pairings first: a support seen next to a locked pick in
    // pro games is read for fit even outside the locked bot's saved supports (eligible: false). `fits` is the eligible
    // draft-fit list: picker hints, tab hints, counters' fit rank.
    const started = picks.length > 0 || enemyIds.length > 0;
    const res = draftCandidates(dDraft, enemyDraft, { ...data, priority: marks }, sources, starting);
    const { pro: proAll, fits, counters } = res;
    const unified = started ? res.unified
      : Object.fromEntries(Object.entries(starting).map(([r, rows]) => [r, startingCandidates(rows!, r as Role, marks)])) as typeof res.unified;
    // The enemy board's traits (General Draft Logic from kit facts), for Jungle composition-response labels.
    const boardHits = boardTraits(ROLES.flatMap((r) => (enemyDraft[r] ? [{ champion: enemyDraft[r]!, role: r }] : [])), data.jungleBoard.facts);
    return {
      boardHits, enemyIds, picks, enemyDraft, proAll, fits, counters, unified, starting,
      prof: profile(dDraft, data.champions),
      warns: warnings(dDraft, data.champions),
      needs: picks.length ? teamNeeds(picks) : [],
      recs: Object.fromEntries(Object.entries(fits).map(([r, list]) => [r, list!.slice(0, REC_LIMIT)])) as typeof fits,
      similar: similarProDrafts(dDraft, data.proDrafts),
      shells: similarShells(dDraft, data.shells),
    };
  }, [dDraft, dRead, data, sources, roomPatch, drawerData.priority, reader]);
  // Bans (lib/bans.ts) take rows out after the ranking: nothing above reads them, so no score, label or order of the
  // rows that stay can change, and adding a ban never re-ranks the roster.
  const { fits, unified, starting, recs, counters } = useMemo(() => ({
    counters: banSet.size ? Object.fromEntries(Object.entries(allCounters).map(([r, rc]) => [r, rc && { ...rc, counters: unbanned(rc.counters, banSet) }])) as typeof allCounters : allCounters,
    fits: unbannedByRole(allFits, banSet), unified: unbannedByRole(allUnified, banSet), starting: unbannedByRole(allStarting, banSet), recs: unbannedByRole(allRecs, banSet),
  }), [allFits, allUnified, allStarting, allRecs, allCounters, banSet]);
  // Lane matchups: both sides of a lane locked, read from DPM rows only (labels, never the ranking).
  const laneReads = useMemo(() => laneMatchups(draft, foeRead.byRole, data.counters.dpm, data.newestPatch), [draft, foeRead, data.counters.dpm, data.newestPatch]);
  const placementAt = (r: Role): Placement | undefined => foeRead.placements.find((p) => p.role === r);
  const open = ROLES.filter((r) => !draft[r]);
  const lockedCount = ROLES.length - open.length;
  const started = lockedCount > 0 || enemyIds.length > 0;
  // The recommendation list's views follow the board it was ranked from (the deferred copy above).
  const listStarted = Object.values(dDraft).some(Boolean) || enemyIds.length > 0;
  // One plan read for every Comp Check surface (rail, phone line, header badge). The rule warnings above stay for the
  // ?legacy=1 debugging view only.
  const planRead = usePlanRead(dDraft, enemyIds, data.champions, data.botPairings);

  // The comparison follows the real board: a champion locked on either team leaves it, a locked role's list closes.
  // Read once from this tab's storage, then kept in step with every board change.
  const championIds = useMemo(() => new Set(data.champions.map((c) => c.id)), [data.champions]);
  const compareLoaded = useRef(false);
  useEffect(() => {
    const base = compareLoaded.current ? compare : readCompare(tabStore(), championIds);
    compareLoaded.current = true;
    const next = pruneCompare(base, draft, blocked);
    if (!sameCompare(next, compare)) setCompare(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, foes, bans]);

  // The role being picked: the one the user chose, else the open lane partner of a locked pick, else the open role
  // with the strongest fit.
  const topScore = (r: Role) => recs[r]?.[0]?.score ?? (listStarted ? -99 : -99 - ROLES.indexOf(r)); // nothing locked: Top first
  const partnered = open.filter((r) => PARTNER[r] && draft[PARTNER[r]!]);
  const completing = reveal > swept && !open.length;
  useEffect(() => {
    if (reveal <= swept) return;
    if (open.length) { setSwept(reveal); return; } // a role reopened mid-sweep: latest input wins
    const t = setTimeout(() => setSwept(reveal), 900); // the band ends itself; this also covers reduced motion and hidden tabs
    return () => clearTimeout(t);
  }, [reveal, swept, open.length]);
  const active: Role | undefined = focus && open.includes(focus) ? focus
    : [...(partnered.length ? partnered : open)].sort((a, b) => topScore(b) - topScore(a))[0];
  // How surely the active lane's opponent is there: Counter, Potential counter or Conditional counter (lib/enemy-roles.ts).
  const claim = useMemo(() => (active ? counterClaim(dRead, LANE[active], names) : undefined), [active, dRead, names]);
  const proCtx: ProCtx = useMemo(() => ({ drafts: data.proDrafts, sources, enemy: enemyDraft, names, counterFresh: data.counterFreshness, matchupBook: data.matchupBook, counterClaim: claim }), [data.proDrafts, sources, enemyDraft, names, data.counterFreshness, data.matchupBook, claim]);
  const activeRows = active ? unified[active] ?? [] : [];
  // Bot lane plan on a previewed row: with the other half of the bot lane locked, the pair's written read or kit read
  // (lib/pairings.ts, General Draft Logic) and a link to the Pairing Explorer. A line in the preview, never a score.
  const kitMap = useMemo(() => kitsById(data.champions), [data.champions]);
  // Top + jungle (alan, 2026-11-14): the same line for a jungler previewed beside a locked top, or a top beside a jungler.
  const duoPartner = active === "BOT" ? draft.SUPPORT : active === "SUPPORT" ? draft.BOT : active === "JUNGLE" ? draft.TOP : active === "TOP" ? draft.JUNGLE : undefined;
  const duo = active && duoPartner ? { role: active, partner: duoPartner, kits: kitMap, notes: data.pairingNotes } : undefined;
  const previewId = previewed && previewed.role === active && !blocked.includes(previewed.id) ? previewed.id : undefined;
  const compared = useMemo(() => (active ? (compare[active] ?? []).filter((id) => !blocked.includes(id)) : []), [active, compare, blocked]);
  // Each candidate's read is the board with it in the open role, read by the Comp Check itself (useCandidateReads) from
  // the same deferred board as the ranking, so a lock never waits on it. Hovering never reads; only a preview or the
  // comparison does.
  const wanted = useMemo(() => [...new Set([...(previewId ? [previewId] : []), ...compared])], [previewId, compared]);
  const simIds = useDeferredValue(wanted);
  const effects = useCandidateReads(planRead, dDraft, active, simIds, enemyIds, data.champions, data.botPairings);
  const simBusy = ranking || wanted.some((id) => !effects[id]);
  const previewLine = previewId && effects[previewId] && effects[previewId].plan.kind !== "none" ? { name: names[previewId] ?? previewId, text: effectLine(effects[previewId]) } : undefined;
  const togglePreview = (id: string) => { if (active) setPreviewed(previewId === id ? undefined : { role: active, id }); };
  const toggleCompareOf = (id: string) => { if (active) { setCompare(toggleCompare(compare, active, id)); setCmpFolded(false); } };
  // Focus after a lock from the list (alan, 2026-12-08, UI audit H3): the locked row leaves with its role, and focus
  // used to fall to the document. It now goes to the next decision: the first row of the role the room moves to, or
  // the Comp Check heading once all five are locked. Never scrolls (preventScroll); a typed slot lock is unchanged.
  const listPanel = useRef<HTMLDivElement>(null);
  // Role handoff (lib/role-handoff.ts): only the automatic move after a lock animates the incoming panel; any other
  // change of role (a tab, Undo, Restore) settles a running handoff from its current frame. The last pick never animates.
  const roleTabs = useRef<HTMLDivElement>(null);
  const handoff = useRef<HandoffAsk>(undefined);
  useLayoutEffect(() => {
    const ask = handoff.current;
    handoff.current = undefined;
    if (isHandoff(ask, active, Date.now())) handoffPanel(listPanel.current, handoffDir(ask.from, active!));
    else settlePanel(listPanel.current);
  }, [active]);
  const refocus = useRef<{ from: Role; at: number; keys: boolean }>(undefined);
  // Lock-in handoff (lib/pick-flight.ts): the row's portrait is measured before the lock takes the row away; after the
  // commit a copy travels from there onto the slot (or the pinned summary's cell when the board is scrolled away).
  const flight = useRef<{ role: Role; from: Box; look: HTMLElement }>(undefined);
  const lockCandidate = (id: string, keys = false) => {
    if (!active || takenNow.includes(id)) return;
    const src = listPanel.current?.querySelector<HTMLElement>(`.fit-row[data-glide-key="${CSS.escape(id)}"] .fit-icon .champ`);
    const r = src && uncovered(src) ? src.getBoundingClientRect() : undefined;
    flight.current = src && r ? { role: active, from: { left: r.left, top: r.top, width: r.width, height: r.height }, look: portraitOf(src) } : undefined;
    refocus.current = { from: active, at: Date.now(), keys };
    lock(active, id);
  };
  useLayoutEffect(() => {
    const f = flight.current;
    flight.current = undefined;
    // Any other change to my team (Undo, Clear, a removal, a typed pick) ends a copy still in the air.
    if (!f || !draft[f.role]) { landNow(); return; }
    const to = document.querySelector<HTMLElement>(`.draft-mini.show .mini-team:not(.enemy) .mini-slot.role-${f.role} .champ`)
      ?? document.querySelector<HTMLElement>(`.board .draft-slot.role-${f.role} .slot-icon .champ`);
    flyPick(f.from, to, f.look);
  }, [draft]);
  useEffect(() => landNow, []);
  useEffect(() => {
    const asked = refocus.current;
    if (!asked || active === asked.from || ranking) return; // not asked, the room has not moved on, or the list is still catching up (its rows are replaced when it does)
    if (Date.now() - asked.at > 1500) { refocus.current = undefined; return; } // never steal focus long after the lock
    // Shift+Enter goes on to the next list's first row, ready for the next key. A clicked Lock keeps focus on the list
    // itself instead: focusing a row previews it in the slot, which a pointer user did not ask for.
    const target = active
      ? (asked.keys ? listPanel.current?.querySelector<HTMLElement>(".fit-row .fit-lock") : listPanel.current)
      : document.getElementById("comp-check"); // already focusable (tabIndex -1), labelled "Comp Check"
    if (!target) return; // the next role's rows are still being ranked: the render that brings them tries again
    refocus.current = undefined;
    target.focus({ preventScroll: true });
  });
  // Back on an empty board in this tab (the sidebar's Draft Room link): highlight the role left highlighted (read before
  // the effect below records this render's role).
  useEffect(() => {
    const r = restoredDraftRole(sessionStore(), { urlFocus: initialFocus, emptyBoard: !Object.values(initial).some(Boolean) && !initialEnemy.length });
    if (r && r !== initialFocus) setFocus(r);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Synergies navigation follows the highlighted role (lib/synergy-nav.ts), never My Role.
  useEffect(() => { if (active) noteDraftRole(active); }, [active]);
  // A chosen tab goes in the room's URL; the first render already matches it.
  const focusWritten = useRef(focus);
  useEffect(() => {
    if (focusWritten.current === focus) return;
    focusWritten.current = focus;
    writeUrl(draft, foes, chosenPatch, focus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);
  // The room is a workspace (alan, 2026-10-18): every board change is kept in this browser, so leaving, refreshing or
  // reopening the site brings it back; Clear draft empties it. A restored board also goes back in the URL so it can be
  // shared and Back / refresh read it as before.
  useEffect(() => {
    writeBoard(localStore(), { ally: draft, enemy: enemyDraftOf(enemy), foes, bans, focus, filter, patch: chosenPatch });
  }, [draft, enemy, foes, bans, focus, filter, chosenPatch]);
  useEffect(() => {
    if (restored) writeUrl(draft, foes, chosenPatch, focus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Alt+P goes to the board (audit M6, lib/board-shortcut.ts): the field of the role being picked, else the first open
  // field, else the first locked slot. Never while typing; "/" stays the browser's (Firefox quick find).
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (!wantsBoard(e, e.target as HTMLElement | null)) return;
      const el = board.current?.querySelector<HTMLElement>(".draft-slot.open.active input")
        ?? board.current?.querySelector<HTMLElement>(".draft-slot.open input") ?? board.current?.querySelector<HTMLElement>(".draft-slot .slot-body");
      if (!el) return;
      e.preventDefault();
      el.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  // "I'm playing" is one Tab stop (audit M6): arrows move between the five roles without choosing one, since a role
  // here is a toggle with a saved preference behind it; Enter or Space toggles as before.
  const myRoleKeys = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step && e.key !== "Home" && e.key !== "End") return;
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("button"));
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    e.preventDefault();
    items[e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : (i + step + items.length) % items.length].focus();
  };
  // Nothing locked: only the starting views apply, each in its own order (real counts, lib/starting-picks.ts).
  const startView: StartView = START_FILTERS.some((f) => f.key === filter) ? filter as StartView : "all";
  const viewFilter: Filter = listStarted ? filter : startView;
  // A new role or filter starts collapsed again.
  const listKey = `${active}-${filter}`;
  const [shownFor, setShownFor] = useState(listKey);
  if (shownFor !== listKey) { setShownFor(listKey); setShowAll(false); }
  const activeCounters: RoleCounters | undefined = active ? counters[active] : undefined;
  const shownRows = listStarted ? activeRows.filter((c) => hasSignal(c, filter))
    : active ? startingCandidates(sortForView(starting[active] ?? [], startView), active, roomPatch ? priorityMarks(drawerData.priority, roomPatch) : {}) : [];
  const visibleRows = viewFilter === "all" && !showAll ? shownRows.slice(0, ROW_LIMIT) : shownRows;
  // The first starting pick outside your pool gets a divider in the Recommended order.
  const firstOut = !listStarted && startView === "all" ? visibleRows.find((c) => !c.meta?.tier && visibleRows.some((x) => x.meta?.tier))?.champion : undefined;
  const scope = roomPatch ? patchLabel(roomPatch) : undefined;
  const choosePatch = (p: string) => { const next = p === defaultPatch(drawerData.priority) ? undefined : p; setChosenPatch(next); update(draft, foes, next); };
  const proIds = active ? (proAll[active] ?? []).map((s) => s.champion) : [];
  const proSourceLine = `Recorded Gol.gg games next to your picks: ${(data.events ?? []).map((e) => `${e.short} ${patchLabel(e.patch)}${e.status === "ongoing" ? " (ongoing)" : ""}`).join(" · ")}. Evidence, never part of the order.`;
  const laneFoes = active ? LANE[active].map((r) => enemy[ROLES.indexOf(r)]).filter((e): e is string => !!e) : [];
  // Champions placed elsewhere who could play the lane are possible opponents. Their counters are read as conditional
  // advice from the same DPM rows (labels only).
  const laneAlts = active ? [...new Set(LANE[active].flatMap((r) => foeRead.possible[r] ?? []))].filter((id) => !laneFoes.includes(id)) : [];
  const ifCounters = useMemo(() => {
    if (!active || !listStarted) return [];
    return LANE[active].flatMap((r) => (dRead.possible[r] ?? []).flatMap((id) => {
      const board = dRead.alt[id]?.[r];
      if (!board) return [];
      const rc = counterPicks(dDraft, board, data, allFits)[active];
      const list = rc ? rc.counters.filter((c) => !c.theoretical && !banSet.has(c.champion)).slice(0, 3).map((c) => c.champion) : [];
      return rc ? [{ id, role: r, list, coverage: list.length ? undefined : rc.coverage }] : [];
    }));
  }, [active, listStarted, dRead, dDraft, data, allFits, banSet]);
  const countOf = (f: Filter) => !active ? 0 : listStarted ? (f === "all" ? activeRows.length : activeRows.filter((c) => hasSignal(c, f)).length)
    : sortForView(starting[active] ?? [], f as StartView).length;

  const cards: CardRecord[] = ROLES.flatMap((role): CardRecord[] => {
    const id = draft[role];
    if (!id) return [];
    if (role === "BOT") { const r = data.botPairings.find((b) => b.champion === id); if (r) return [{ kind: "bot", record: r }]; }
    if (role === "MID" || role === "JUNGLE") { const r = data.midJungle.find((m) => m.anchor === id && m.role === role); if (r) return [{ kind: "mid-jungle", record: r }]; }
    if (role === "TOP") { const r = data.topPicks.find((t) => t.champion === id); if (r) return [{ kind: "top", record: r, stats: metaPicks[id] }]; }
    // No saved record in this role: Claude's proposed partners (labelled Proposed), when there are any.
    const card = proposedCard(id, role, data.proposed, data);
    return card.links.length ? [card] : [];
  });
  const pickNotes = cards.flatMap((c) => c.kind === "bot" && c.record.logic.warning
    ? [{ id: c.record.champion, text: c.record.logic.warning }]
    : c.kind === "top" ? [{ id: c.record.champion, text: `avoid ${c.record.logic.avoid}` }] : []);

  // My champion's Pro Builds link carries the whole draft back (lib/my-role.ts).
  const setMyRole = (r: Role | undefined) => { setMyRoleState(r); store(MY_ROLE_KEY, r); if (r && !draft[r]) setFocus(r); };
  const setAutoBuilds = (on: boolean) => { setAutoBuildsState(on); store(AUTO_BUILDS_KEY, on ? "1" : undefined); };
  const mine = myRole ? draft[myRole] : undefined;
  const myEntry = mine && myRole ? buildsEntry(drawerData.builds, mine, myRole) : undefined;
  const myHref = mine && myRole ? myBuildsHref(drawerData.builds, mine, myRole, draftQuery({ draft, vs: enemyPicksParam(foes), bans, focus, filter })) : undefined;

  const whereOf = useCallback((id: string) => {
    const mine = ROLES.find((r) => draft[r] === id);
    if (mine) return ROLE_LABEL[mine];
    const i = enemy.indexOf(id);
    return i >= 0 ? `enemy ${ROLE_LABEL[ROLES[i]]}` : banSet.has(id) ? BANNED : undefined;
  }, [draft, enemy, banSet]);
  const slotProps = { names, byName, champions: data.champions, taken: blocked, whereOf, onOpen: (id: string, role?: Role) => { hoverCard.hide(); setDrawer({ id, role }); },
    onHover: hoverCard.hover, onUnhover: hoverCard.unhover };

  const nothingToClear = !started && !Object.keys(compare).length && !bans.length;
  const undoClear = () => {
    if (!cleared) return;
    update(cleared.draft, cleared.enemy, chosenPatch, cleared.bans); setCompare(cleared.compare); setCleared(undefined); setUndone((n) => n + 1);
    dropT("clear");
    toast({ key: "undone", tone: "success", text: "Draft restored", ttl: HOLD_MS });
  };
  const onToastAction = (key: string) => { if (key === "undo") undoRemoval(); else if (key === "clear") undoClear(); };
  const copied = useCallback((ok: boolean) => toast(ok
    ? { key: "copy", tone: "success", text: "Draft link copied", ttl: HOLD_MS, check: true }
    : { key: "copy", tone: "error", text: "The draft link could not be copied: the browser refused clipboard access.", ttl: null }), [toast]);
  return (
    <div className="draft-room">
      <header className="page-header draft-head">
        <div className="titles"><h1 ref={title} tabIndex={-1}>Draft Room</h1></div>
        <div className="actions">
          <span className="draft-count xs muted tnum"><span><Odometer value={lockedCount} />/5 locked</span>{enemyIds.length > 0 && <><span className="sep"> · </span><span><Odometer value={enemyIds.length} /> enemy</span></>}</span>
          {/* On a phone the header is two fixed rows (globals.css ".draft-head" phone block): title + comp status, then counter + buttons. */}
          <StatusStrip>{lockedCount >= 2 && <CompStatus read={planRead} />}</StatusStrip>
          <span className="draft-btns">
            <CopyLink onResult={copied} title="Copy a link that opens this draft" disabledReason={started ? undefined : "Lock a pick to share this draft"}
              href={() => { const q = draftQuery({ draft, vs: enemyPicksParam(foes), bans }); return `${window.location.origin}${window.location.pathname}${q ? `?${q}` : ""}`; }} />
            {cleared
              ? <button className="btn sm hold-w" data-hold-a="Clear draft" title="Put the cleared draft back" onClick={undoClear}><span className="sw-in">Undo clear</span></button>
              : <button className="btn sm hold-w" data-hold-a="Undo clear" title={nothingToClear ? "Nothing to clear yet" : bans.length ? "Unlock every pick on both teams and lift the bans" : "Unlock every pick on both teams"} {...whyOff(nothingToClear, () => { dropPrior(); setCleared({ draft, enemy: foes, compare, bans }); setFocus(undefined); setPreviewed(undefined); setCompare({}); update({}, [], chosenPatch, []); toast({ key: "clear", tone: "info", text: "Draft cleared", action: "Undo", ttl: 8000 }); })}><span>Clear draft</span></button>}
          </span>
          <span className="sr-only" role="status">{cleared ? "Draft cleared. Undo clear is available." : undone ? "Draft restored." : ""}{!cleared && !undone && (live ? `${names[live.id] ?? live.id} removed. Undo is available.` : returned ? `${names[returned.id] ?? returned.id} put back.` : "")}</span>
        </div>
      </header>
      {prior && !samePicks({ ally: draft, foes, bans }, prior) && (
        <div className="draft-prior" role="status">
          <span>This replaced the draft you had open: <b>{[...ROLES.flatMap((r) => (prior.ally[r] ? [names[prior.ally[r]!] ?? prior.ally[r]!] : [])), ...(foesOf(prior).length ? [`${foesOf(prior).length} enemy`] : []), ...(prior.bans?.length ? [`${prior.bans.length} banned`] : [])].join(", ")}</b>.</span>
          {/* The whole previous state comes back: both teams, enemy roles, bans, the role tab, the list filter and a chosen patch. */}
          <button className="btn sm" onClick={() => {
            const p = prior;
            const patch = p.patch && metaPatches.includes(patchKey(p.patch)) ? patchKey(p.patch) : undefined;
            dropPrior(true); setPreviewed(undefined); setFocus(p.focus); setFilter((ALL_FILTERS.includes(p.filter ?? "") ? p.filter : "all") as Filter); setChosenPatch(patch);
            update({ ...p.ally }, foesOf(p), patch, p.bans ?? []);
          }}>Restore my draft</button>
          <button className="btn sm ghost" onClick={() => dropPrior(true)}>Keep this one</button>
        </div>
      )}

      <div className="my-role">
        <span className="label" id="my-role-label">I&apos;m playing</span>
        <div className="seg" role="group" aria-labelledby="my-role-label" onKeyDown={myRoleKeys}>
          {ROLES.map((r, i) => (
            <button key={r} type="button" className={r === myRole ? "active" : undefined} aria-pressed={r === myRole} tabIndex={rovingIndex(myRole ? r === myRole : i === 0)}
              title={r === myRole ? "Your role. Click again to clear it." : `You play ${ROLE_LABEL[r]}: your slot is marked and its champion links to Pro Builds`}
              onClick={() => setMyRole(r === myRole ? undefined : r)}>{ROLE_LABEL[r]}</button>
          ))}
        </div>
        {myRole && (
          <Checkbox className="xs" checked={autoBuilds} onChange={setAutoBuilds}
            title="Only a confirmed lock in your own role opens Pro Builds; your draft is kept for the way back">Open Pro Builds when I lock</Checkbox>
        )}
        {mine && myRole && myHref && (
          <span className="my-builds">
            <ChampIcon id={mine} name={names[mine] ?? mine} role={myRole} size="xs" />
            <span className="xs muted tnum"><b className="my-name">{names[mine] ?? mine}</b> · {myEntry ? `${myEntry.games} recorded build${myEntry.games > 1 ? "s" : ""} · latest ${patchLabel(myEntry.latest)}` : "No recorded builds in this role"}</span>
            <Link className="btn sm" href={myHref}>View Pro Builds →</Link>
          </span>
        )}
      </div>

      <div className="board" ref={board}>
        <div className={`team-row ally${open.length ? "" : " complete"}${completing ? " completing" : ""}`}>
          <div className="team-label">My team</div>
          <div className="draft-slots">
            {completing && <span className="stage-sweep" aria-hidden="true" onAnimationEnd={() => setSwept(reveal)} />}
            {trayFor("ally")}
            {ROLES.map((role) => (
              <DraftSlot key={role} side="ally" role={role} value={draft[role]} fresh={fresh === `ally:${role}`} active={role === active} mine={role === myRole} builds={role === myRole ? myHref : undefined} preview={role === active ? hover ?? previewId : undefined}
                onActivate={() => setFocus(role)} onLock={(id) => lock(role, id)} suggested={recs[role]} undo={undoAt({ kind: "ally", role })} {...slotProps} />
            ))}
          </div>
        </div>
        <div className="team-row enemy">
          {/* Know their role? Click the slot. Unsure? Add champion places them with the whole lineup (lib/enemy-roles.ts). */}
          <div className="enemy-head">
            <div className="team-label">Enemy</div>
            <div className="enemy-head-actions">
              <EnemyAdd champions={data.champions} taken={blocked} byName={byName} names={names} whereOf={whereOf} full={foes.length >= ROLES.length} onAdd={addEnemy} />
              {!foes.length && <span className="enemy-add-hint">Unsure of their role? Add a champion and we&rsquo;ll place them automatically.</span>}
            </div>
          </div>
          <div className="draft-slots" ref={enemySlots}>
            {trayFor("enemy")}
            {ROLES.map((role, i) => {
              const p = placementAt(role);
              return (
                <DraftSlot key={role} side="enemy" role={role} value={enemy[i]} fresh={fresh === `enemy:${role}`} onLock={(v) => lockEnemy(i, v)} undo={undoAt({ kind: "enemy", role })} {...slotProps}
                  tagNote={p ? roleTagNote(p) : undefined} provisional={!!p && p.status !== "confirmed"}
                  menu={p ? (replace, close) => <EnemyRoleMenu placement={p} read={foeRead} names={names} patch={data.enemyRoles.patch} onSet={(a) => { close(); setEnemyRole(p.id, a); }} onReplace={replace} /> : undefined} />
              );
            })}
          </div>
        </div>
        <Bans bans={bans} champions={data.champions} locked={takenNow} byName={byName} names={names} whereOf={whereOf} onAdd={addBanned} onRemove={removeBanned} undo={undoAt({ kind: "ban" })} />
        <UnplacedEnemies read={foeRead} names={names} onSet={setEnemyRole} />
      </div>

      <LaneMatchups reads={laneReads} names={names} fresh={data.counterFreshness} top={draft.TOP ? { id: draft.TOP, jungle: draft.JUNGLE } : undefined} unconfirmed={Object.fromEntries(ROLES.map((r) => [r, placementAt(r)?.status !== "confirmed"]))} />
      <JungleTypeLine guide={data.jungleGuide} mine={draft.JUNGLE} theirs={foeRead.byRole.JUNGLE} names={names} unconfirmed={placementAt("JUNGLE")?.status !== "confirmed"} />

      {/* Narrow screens put Comp Check below the list: one line says what the draft is missing, here and pinned */}
      <CompSummaryLine read={planRead} active={active} className="cc-summary-board" preview={previewLine} exposed={exposed} />
      <MiniBoard show={pinned} draft={draft} enemy={enemy} active={active} names={names} onActivate={setFocus} fresh={fresh} completing={completing}
        summary={<CompSummaryLine read={planRead} active={active} className="cc-summary-mini" preview={previewLine} exposed={exposed} />} />
      <span className="sr-only" role="status">{rankNote}</span>
      <span className="sr-only" role="status">{exposeNote}</span>

      {/* All five locked (audit H1): the recommendation column has nothing left to say, so Comp Check takes the page;
          it goes back to the rail the moment a role reopens. */}
      <div className={open.length ? "draft-layout" : "draft-layout complete"}>
        <div className="draft-main">
          <section className="recs" aria-label="Recommended Picks">
            {!open.length ? <p className="rec-empty">All five roles are locked.</p> : (
              <>
                <div ref={roleTabs} className="role-tabs" role="tablist" aria-label="Role to pick" onKeyDown={(e) => rovingKeys(e)}>
                  {open.map((r) => {
                    const top = unified[r]?.[0];
                    return (
                      <button key={r} role="tab" aria-selected={r === active} tabIndex={rovingIndex(r === active)} className={`role-tab role-${r} ${r === active ? "active" : ""}`} onClick={() => setFocus(r)}>
                        <span className="role-name">{ROLE_LABEL[r]}</span>
                        {top && r !== active && <span className="tab-top"><ChampIcon id={top.champion} name={names[top.champion]} size="xs" />{names[top.champion]}</span>}
                      </button>
                    );
                  })}
                </div>
                {active && (
                  <div ref={listPanel} tabIndex={-1} className={`fit-role role-${active} ${ranking ? "ranking" : ""}`.trim()} aria-busy={ranking || undefined} role="tabpanel" aria-label={`${ROLE_LABEL[active]} recommendations`} onKeyDown={rowKeys}>
                    <div className="fit-context">
                      <div className="seg fit-filters" role="group" aria-label="Show recommendations by signal">
                        {(listStarted ? FILTERS : START_FILTERS).map((f) => {
                          const n = countOf(f.key);
                          const off = (f.key === "counter" && !activeCounters) || (f.key === "blind" && !n && !(starting[active] ?? []).some((s) => s.blind != null));
                          return (
                            <button key={f.key} type="button" className={viewFilter === f.key ? "active" : undefined} aria-pressed={viewFilter === f.key} disabled={off}
                              title={off ? (f.key === "blind" ? BLIND_OFF : "Add the enemy lane opponent to read counters") : f.key === "pro" ? proSourceLine : undefined} onClick={() => setFilter(f.key)}>
                              {f.label}{!off && <span className="n tnum">{n}</span>}
                            </button>
                          );
                        })}
                      </div>
                      {listStarted && (
                        <Select label="Pro meta filters" className={`fit-meta ${META_FILTERS.some((f) => f.key === filter) ? "on" : ""}`.trim()} value={META_FILTERS.some((f) => f.key === filter) ? filter : ""}
                          options={[{ value: "", label: "Pro meta" }, ...META_FILTERS.map((f) => ({ value: f.key, label: `${f.label} · ${countOf(f.key)}` }))]}
                          onChange={(v) => setFilter((v || "all") as Filter)} />
                      )}
                      {laneFoes.length
                        ? <span className="vs" title={laneFoeNote(active, foeRead, names)}>vs {laneFoes.map((id, i) => <span key={id}>{i > 0 && " + "}<b>{names[id]}</b>{foeRead.placements.find((p) => p.id === id)?.status !== "confirmed" && <span className="faint"> (likely)</span>}</span>)}
                          {laneAlts.length > 0 && <span className="faint"> · or {laneAlts.map((id) => names[id] ?? id).join(", ")}</span>}</span>
                        : enemyIds.length ? <span className="vs muted">vs {enemyIds.map((id) => names[id]).join(" · ")}</span> : null}
                      {listStarted ? <span className="order-note xs faint" title={ORDER_NOTE}>Preferred, then comp fit</span>
                        : <span className="order-note xs faint" title={START_NOTE}>Pro meta starting picks</span>}
                    </div>
                    {scope && (
                      <div className="fit-scope xs muted">
                        <span>Pro meta · {ROLE_LABEL[active]}</span>
                        {metaPatches.length > 1
                          ? <Select label="Pro meta patch" value={roomPatch!} options={metaPatches.map((p) => ({ value: p, label: `Patch ${patchLabel(p)}${p === defaultPatch(drawerData.priority) ? " (latest)" : ""}` }))} onChange={choosePatch} />
                          : <span className="tnum">Patch {scope}</span>}
                        <ScopeLine priority={drawerData.priority} patch={roomPatch!} events={eventMap} />
                      </div>
                    )}
                    {activeCounters && (filter === "counter" || activeCounters.note) && (
                      <p className="fit-note xs muted">
                        {activeCounters.counters.length ? `Counters vs ${vsNames(activeCounters.vs, names)}${activeCounters.scope === "duo" ? " (duo)" : ""}.` : emptyText(activeCounters.coverage, vsNames(activeCounters.vs, names), data.newestPatch)}
                        {activeCounters.note ? ` ${activeCounters.note}` : ""}
                        {activeCounters.counters.some((c) => c.evidence.stale) ? ` From DPM.LOL patch ${patchLabel(activeCounters.counters[0].evidence.patch)}, older than ${patchLabel(data.newestPatch!)}: historical matchups that may no longer reflect current balance.` : ""}
                        {filter === "counter" && activeCounters.coverage.preliminary.length > 0 ? ` ${preliminaryText(activeCounters.coverage, (id) => names[id] ?? id)}` : ""}
                        {claim && claim.kind !== "confirmed" ? ` ${claim.label}s · ${claim.detail}.` : ""}
                      </p>
                    )}
                    {ifCounters.length > 0 && (filter === "counter" || !!activeCounters) && (
                      <p className="fit-note fit-if xs muted">
                        {ifCounters.map((x) => <span key={x.id}>If {names[x.id] ?? x.id} plays {ROLE_LABEL[x.role].toLowerCase()}: {x.list.length ? `counters ${x.list.map((id) => names[id] ?? id).join(", ")}` : emptyText(x.coverage!, names[x.id] ?? x.id, data.newestPatch)}. </span>)}
                      </p>
                    )}
                    {compared.length > 0 && (
                      <ComparePanel entries={compared.map((id) => ({ c: activeRows.find((x) => x.champion === id) ?? standIn(id, active, fits[active]), e: effects[id], tier: poolTier(data.pool, id, active) }))}
                        names={names} proCtx={proCtx} busy={simBusy} collapsed={cmpFolded} onCollapse={setCmpFolded} onLock={lockCandidate}
                        onRemove={(id) => setCompare(toggleCompare(compare, active, id))} onClear={() => setCompare({ ...compare, [active]: [] })} onOpen={(id) => setDrawer({ id, role: active })} />
                    )}
                    {/* An enemy pick that re-ranks this list glides the rows that moved (lib/list-glide.ts). Nothing else does: the
                        scope carries the role, view, filter, "Show all", my picks, the bans and the patch the rows were
                        ranked for, and the cause is the enemy's draft they were ranked against. */}
                    <ListGlide box={listPanel} pick={enemyPicks} order={visibleRows.map((c) => c.champion).join("|")}
                      onShift={({ first, risen }) => setRankNote(first
                        ? `${ROLE_LABEL[active]} recommendations changed after the enemy pick: ${names[first] ?? first} is now first.`
                        : `${ROLE_LABEL[active]} recommendations changed after the enemy pick: ${risen.map((id) => names[id] ?? id).join(" and ")} moved into the top three.`)}
                      scope={[active, listStarted ? "ranked" : "start", viewFilter, showAll ? "all" : "top", ROLES.map((r) => dDraft[r] ?? "").join(","), bans.join(","), roomPatch ?? "", chosenPatch ?? ""].join("|")}
                      cause={dRead.placements.map((p) => `${p.id}:${p.role ?? ""}:${p.status ?? ""}`).join(",")} />
                    {!listStarted && !visibleRows.length && startView === "all"
                      ? <div className="rec-empty start"><GenRang size={44} /><span>No recorded pro picks for {ROLE_LABEL[active]}{scope ? ` on patch ${scope}` : ""}. Lock a pick and recommendations for the open role appear here.</span></div>
                      : visibleRows.length
                        ? visibleRows.map((c) => (
                          <Fragment key={c.champion}>
                            {c.champion === firstOut && <p className="fit-divider xs faint">Outside your pool</p>}
                            <FitRow c={c} duo={duo} tier={poolTier(data.pool, c.champion, active)} bot={draft.BOT ? names[draft.BOT] ?? draft.BOT : undefined} names={names} proCtx={proCtx} hovered={hover === c.champion}
                              previewed={previewId === c.champion} compareAt={compared.indexOf(c.champion) + 1} compareFull={compared.length >= COMPARE_MAX} effect={previewId === c.champion ? effects[c.champion] : undefined}
                              onPreview={() => togglePreview(c.champion)} onCompare={() => toggleCompareOf(c.champion)}
                              onHover={(h) => preview(h ? c.champion : undefined)} onPick={(keys) => lockCandidate(c.champion, keys)} onOpen={() => setDrawer({ id: c.champion, role: active })}
                              top={isLaneRole(active) ? laneCtx(data.laneUsage[active], c.champion, enemyDraft, draft, active === "JUNGLE" ? { hits: boardHits, responses: data.jungleBoard.responses[c.champion] ?? [] } : undefined) : undefined} />
                          </Fragment>
                        ))
                        : <p className="rec-empty">{viewFilter === "all" ? "Nothing stands out yet." : viewFilter === "counter" && activeCounters?.counters.length === 0 ? "No counter found in our matchup data (why above)." : "No candidate has this signal yet."}</p>}
                    {visibleRows.length < shownRows.length && (
                      <button type="button" className="btn sm fit-more" onClick={() => setShowAll(true)}>Show all {shownRows.length}</button>
                    )}
                  </div>
                )}
              </>
            )}
          </section>

        </div>

        <CompCheck lead={!open.length} completing={completing} enemyPick={enemyPicks} onExposed={(found) => {
            setExposed((e) => ({ n: e.n + 1, ids: found.map((w) => w.id) }));
            setExposeNote(`The enemy pick exposes ${found.length === 1 ? "a weak point" : "weak points"}: ${found.map((w) => `${w.label}${w.against ? ` (${w.against})` : ""}`).join("; ")}.`);
          }} preview={previewId && active ? <PreviewBlock name={names[previewId] ?? previewId} effect={effects[previewId]} busy={simBusy}
            compared={compared.includes(previewId)} full={compared.length >= COMPARE_MAX} onLock={() => lockCandidate(previewId)} onCompare={() => toggleCompareOf(previewId)} /> : undefined}
          read={planRead} legacy={legacyCheck} draft={dDraft} enemyIds={enemyIds} champions={data.champions} botPairings={data.botPairings} active={active}
          bestOverall={activeRows.find((c) => !c.theoretical)?.champion} bestFixId={active ? fits[active]?.find((r) => r.bestFix)?.champion : undefined} proIds={proIds} names={names} grid={(siege, disengage) => <Indicators prof={prof} flags={planFlags(planRead)} picks={picks.length} siege={siege} disengage={disengage} />}>
          {legacyCheck && <div className="cc-section">
            <div className="cc-label">Rule checks (debug, ?legacy=1)</div>
            {!warns.length && (lockedCount < 2 ? <p className="xs muted">Needs two picks.</p> : <p className="cc-ok">No warnings.</p>)}
            {[...warns].sort((a, b) => Number(severityOf(b) === "critical") - Number(severityOf(a) === "critical")).map((w) => (
              <details key={w.id} className={`warning-item ${severityOf(w)}`}>
                <summary><WarningBadge severity={severityOf(w)} />{w.label}</summary>
                <p>{w.why}</p>
                <p className="xs muted">Rule: {w.rule}.</p>
              </details>
            ))}
          </div>}
          {pickNotes.length > 0 && (
            <div className="cc-section notes">
              <div className="cc-label">Pick notes</div>
              {pickNotes.map((n) => <p key={n.id}><b>{names[n.id]}:</b> {n.text}</p>)}
            </div>
          )}
          {legacyCheck && <details className="rules cc-section">
            <summary>All {RULES.length} rules</summary>
            <ul>{RULES.map((r) => <li key={r.id}><b>{r.label}:</b> {r.rule}</li>)}</ul>
          </details>}
        </CompCheck>
      </div>

      <div className="draft-research">
        {cards.length > 0 && (
          <Disclosure section summary="Locked picks" meta={`${cards.length}`}>
            <div className="grid cols-auto">{cards.map((c) => (
              <PairingCard key={c.kind + (c.kind === "proposed" ? c.id + c.role : "champion" in c.record ? c.record.champion : c.record.anchor)} item={c} names={names} sources={sources} events={eventMap} compact draftLabels={draftLabels} />
            ))}</div>
          </Disclosure>
        )}
        {similar.length > 0 && <Disclosure key={open.length ? "folded" : "open"} open={!open.length} section lazy summary="Similar pro drafts" meta={`${similar.length}`}>
          {(
            <div className="table-wrap">
              <table>
                <thead><tr><th>Game</th><th>Team</th>{ROLES.map((r) => <th key={r}><span className={`role-tag role-${r}`}>{r}</span></th>)}</tr></thead>
                <tbody>{similar.map(({ draft: d, sameRole, anyRole, of }) => (
                  <tr key={d.id}>
                    <td><Link className="cell-link nowrap" href={`/pro-drafts?id=${d.id}`}>{d.seriesGame}</Link></td>
                    {/* This team's own mark only, never the opponent's (components/TeamLogo.tsx). The line under the name is
                        why the row matched, from the same counts that ordered it (lib/suggest.ts similarProDrafts). */}
                    <td className="muted nowrap"><span className="team-name-cell"><TeamMark team={d.team} reserve={similar.some((x) => teamMarkKey(x.draft.team))} />{teamName(d.team)}</span>
                      <span className="sim-why">{matchWhy(sameRole, anyRole, of)}</span></td>
                    {ROLES.map((r) => <td key={r}><ChampionRow id={d.picks[r]} name={names[d.picks[r]] ?? d.picks[r]} role={r} hit={draft[r] === d.picks[r]} /></td>)}
                  </tr>))}</tbody>
              </table>
            </div>
          )}
        </Disclosure>}
        {shells.length > 0 && <Disclosure section lazy summary="Similar comps" meta={`${shells.length}`}>
          <div className="shell-list">
            {shells.map(({ shell, exact, swap }) => (
              <div key={shell.id} className="shell-line">
                <div className="row">
                  <Link href={`/comps#${shell.id}`}><b>{shell.name}</b></Link>
                  <span className="xs faint">{shell.kind === "observed" ? "pro" : "template"}</span>
                  <span className="xs muted tnum">{exact} exact · {swap} swap</span>
                  <FanStack picks={ROLES.map((r) => ({ id: shell.slots[r].champion, role: r }))} names={names} label={`${shell.name} lineup`} />
                </div>
                <p className="xs muted">{ROLES.map((r) => names[shell.slots[r].champion]).join(" · ")} · {shell.winCondition}</p>
              </div>
            ))}
          </div>
        </Disclosure>}
      </div>

      {quick.shown && (
        <ChampionHoverCard key={`${quick.shown.t.id}-${quick.shown.t.role}`} target={quick.shown.t} anchor={quick.shown.el} swap={quick.shown.swap} data={drawerData} index={drawerIndex}
          leaving={quick.leaving} onGone={quick.end} onEnter={hoverCard.keep} onLeave={hoverCard.unhover} />
      )}
      {drawer && <ChampionDrawer target={drawer} opened={drawer} data={drawerData} index={drawerIndex} onClose={() => setDrawer(undefined)} onSelect={setDrawer}
        context={{ page: "draft", locked: [...Object.values(draft), ...enemy].filter((x): x is string => !!x), from: draftQuery({ draft, vs: enemyPicksParam(foes), bans, focus, filter }) }} />}
      <Toasts toasts={toasts} onDismiss={dropT} onAction={onToastAction} onHold={holdUndo} />
    </div>
  );
}

// ---------- recommendation rows ----------

/** A compared champion the list no longer shows (a filter or the board moved it out): its draft-fit read, no labels. */
const standIn = (id: string, role: Role, fits: Recommendation[] | undefined): Candidate => {
  const fit = fits?.find((r) => r.champion === id) ?? blank(id, role, true);
  return { champion: id, role, fit, compFit: compFitOf(fit), pro: null, counter: null, priority: null, meta: null, bestFit: false, theoretical: !fit.eligible, signals: [] };
};

/** Up / Down move between the candidates' names (focus only: a preview is a choice, never a side effect of moving). */
function rowKeys(e: KeyboardEvent<HTMLElement>) {
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  const t = e.target as HTMLElement;
  if (!t.classList.contains("fit-lock")) return;
  const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(".fit-row .fit-lock"));
  const i = items.indexOf(t);
  const next = items[i + (e.key === "ArrowDown" ? 1 : -1)];
  if (!next) return;
  e.preventDefault();
  next.focus();
}

type Chip = { key: string; label: string; title?: string; href?: string };
// Under five classified games the usage word stays neutral: the counts, flagged (alan, 2026-10-13: Nocturne 3/3 on 26.18).
const smallUsage = (m: TopUsageMark) => (m.usage === "blind" ? `Blind ${m.blind}/${m.classified}` : m.usage === "response" ? `Response ${m.response}/${m.classified}` : `Blind ${m.blind} · response ${m.response} of ${m.classified}`) + " · small sample";

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const proLine = (pro: ProSuggestion) => pro.lines.map((l) => `${describeLine({ ...l, label: l.event })}${l.ongoing ? " · ongoing" : ""}`).join("; ");
const BONUS = new Set(["saved", "proposed"]);

// The row's labels, one per independent signal, each in its own layer colour. Nothing here changes the order.
type TopCtx = {
  mark?: TopUsageMark; patch?: string; enemyTop?: string; enemyDuo?: [string, string]; blind?: BlindLine[];
  allyMid?: string; mid?: MidPair; // JUNGLE with a mid locked: the pair's pro games on every patch
  comp?: (CompResponse & { champions: string[] })[]; // JUNGLE: its composition responses whose trait is on the enemy board now
};

/** The lane usage context for one candidate: its mark, the enemy lane opponent and, for Bot and Support, the whole enemy
 *  bot lane once both are locked. */
const laneCtx = (u: TopUsageMarks, id: string, enemy: Partial<Record<Role, string>>, ally: Partial<Record<Role, string>>, board?: { hits: TraitHit[]; responses: CompResponse[] }): TopCtx => ({
  allyMid: u.role === "JUNGLE" ? ally.MID : undefined,
  mid: u.role === "JUNGLE" && ally.MID ? u.withMid?.[id]?.[ally.MID] : undefined,
  comp: board?.responses.flatMap((r) => { const h = board.hits.find((x) => x.trait === r.trait); return h ? [{ ...r, champions: h.champions }] : []; }),
  mark: u.marks[id], patch: u.patch, enemyTop: u.role ? enemy[u.role] : undefined, blind: u.blind[id],
  enemyDuo: (u.role === "BOT" || u.role === "SUPPORT") && enemy.BOT && enemy.SUPPORT ? [enemy.BOT, enemy.SUPPORT] : undefined,
});
const LANE_WORD: Record<string, string> = { TOP: "top", JUNGLE: "jungle", MID: "mid", BOT: "ADC", SUPPORT: "support" };

// Lane draft usage (lib/top-draft.ts): when pros picked this champion in the role, and what it was picked into. Observed
// Pro Evidence: a label and a detail line, never part of the order or the comp fit.
const topUsageTitle = (c: Candidate, t: TopCtx, names: Record<string, string>) => {
  const m = t.mark!, p = t.patch ? patchLabel(t.patch) : "all patches", lane = LANE_WORD[c.role] ?? c.role.toLowerCase();
  const n = (id: string) => names[id] ?? id;
  const duo = t.enemyDuo ? m.duoInto?.[t.enemyDuo.join("+")] : undefined;
  const into = t.enemyTop ? m.into[t.enemyTop] : undefined;
  const base = `Patch ${p} pro games at ${lane}: blind ${m.blind}/${m.classified}, response ${m.response}/${m.classified}${m.low ? " (small sample)" : ""}.`;
  if (duo) return `${base} Its duo was completed after ${n(t.enemyDuo![0])} + ${n(t.enemyDuo![1])} were both known in ${duo.games} game${duo.games === 1 ? "" : "s"} (${duo.series} series, won ${duo.wins}): ${duo.series >= 2 ? "a repeated response" : "an observed response"}, not a counter. Never part of the order or the fit.`;
  if (into) return `${base} Picked after ${n(t.enemyTop!)} was revealed in ${into.games} game${into.games === 1 ? "" : "s"} (${into.series} series): ${PAIR_LABEL[into.status].toLowerCase()}${into.status === "supported" ? "" : ", not a proven counter"}. Never part of the order or the fit.`;
  return `${base} Being blinded often is not proof it is safe to blind. Never part of the order or the fit.`;
};

// Mid/Jungle pairing (alan, 2026-10-13): pro games with the locked mid on every patch, who was picked first, games per
// patch. Same-turn picks are never ordered; picked after the mid does not mean picked for that mid.
const midTitle = (t: TopCtx, names: Record<string, string>) => {
  const m = t.mid!, mid = names[t.allyMid!] ?? t.allyMid!;
  const order = [`jungler first ${m.jungleFirst}`, `same turn ${m.together}`, `mid first ${m.midFirst}`, ...(m.unknown ? [`no order recorded ${m.unknown}`] : [])].join(", ");
  const patches = Object.entries(m.byPatch).sort(([a], [b]) => comparePatch(b, a)).map(([p, n]) => `${patchLabel(p)}: ${n}`).join(", ");
  return `Every recorded pro game with ${mid} at mid, the LCK archive included: ${m.games} game${m.games === 1 ? "" : "s"} (${m.series} series, won ${m.wins}/${m.games}; ${patches}). The Pro label is narrower: stored drafts with your locked picks only, so it can show fewer. Order: ${order}. ${m.series >= 2 ? "A repeated" : "An observed"} pro pairing, not a saved one; picked after the mid does not mean picked for it. Never part of the order or the fit.`;
};
const compTitle = (r: CompResponse & { champions: string[] }, names: Record<string, string>) =>
  `${TRAIT_LABEL[r.trait]} was on the enemy board in ${r.with} of this jungler's ${r.picks} ordered pro picks (all patches), against ${Math.round((r.base / r.baseOf) * 100)}% of every jungle pick. On your enemy board now: ${r.champions.map((x) => names[x] ?? x).join(", ")}. A potential composition response read from kits (general draft logic): what was visible, not why teams picked, and not a counter. Never part of the order or the fit.`;
const lower1 = (s: string) => s[0].toLowerCase() + s.slice(1);

function chipsOf(c: Candidate, names: Record<string, string>, bot?: string, tier?: Tier | null, top?: TopCtx): Chip[] {
  const r = c.fit;
  const out: Chip[] = [];
  // alan's pool tier in this role, or a clear "Not in pool": never changed by anything here.
  out.push(tier ? { key: `tier ${tier}`, label: tierLabel(tier), title: `Your Champion Pool: ${tierLabel(tier)} (${ROLE_LABEL[c.role]})` }
    : { key: "tier out", label: "Not in pool", title: `Not in your ${ROLE_LABEL[c.role]} pool` });
  if (r.eligible && r.saved) {
    out.push({ key: `syn ${r.saved}`, label: `Synergy · ${STATUS[r.saved]}`, title: "Your saved pairing with a locked pick" });
  } else if (r.eligible && r.proposed) {
    out.push({ key: "syn proposed", label: "Proposed", title: "Proposed synergy with a locked pick: kit-based synergy that hasn't been added to your saved pairings." });
  }
  if (c.pro) out.push({ key: "pro", label: `Pro · ${plural(c.pro.score, "game")}` }); // rendered as the Pro evidence popover
  // One label when a pick is both, so "Best fix · Best fit" never reads as a typo
  const FIX = "Covers the most of this role's needs", FIT = "Top three on comp fit: synergy with your picks, team needs, matchups and risks";
  if (r.bestFix && c.bestFit) out.push({ key: "fix", label: "Best fix and fit", title: `Best fix: ${FIX.toLowerCase()}. Best fit: ${FIT.toLowerCase()}` });
  else if (r.bestFix) out.push({ key: "fix", label: "Best fix", title: FIX });
  else if (c.bestFit) out.push({ key: "fit", label: "Best fit", title: FIT });
  if (c.counter) out.push({ key: "counter", label: "Counter" }); // rendered as the Counter popover, labelled by the opponent's role status
  if (c.priority) out.push({ key: "prio", label: `Pro priority · ${Math.round(c.priority.presence * 100)}%`, title: priorityTitle(c) });
  const tu = top?.mark;
  if (tu) {
    const duo = top.enemyDuo ? tu.duoInto?.[top.enemyDuo.join("+")] : undefined;
    const into = top.enemyTop ? tu.into[top.enemyTop] : undefined;
    if (duo) out.push({ key: "usage", label: `Picked into ${top.enemyDuo!.map((x) => names[x] ?? x).join(" + ")} · ${duo.games}`, title: topUsageTitle(c, top, names) });
    else if (top.enemyTop && into) out.push({ key: "usage", label: `Picked into ${names[top.enemyTop] ?? top.enemyTop} · ${into.games}`, title: topUsageTitle(c, top, names) });
    else if (!top.enemyTop && tu.usage !== "too-few") out.push({ key: "usage", label: tu.low ? smallUsage(tu) : USAGE_LABEL[tu.usage], title: topUsageTitle(c, top, names) });
  }
  if (top?.mid && top.allyMid) out.push({ key: "mate", label: `With ${names[top.allyMid] ?? top.allyMid} · ${plural(top.mid.games, "game")}`, title: midTitle(top, names),
    href: `/synergies/jungle/?champ=${c.champion}&view=mates&mate=${top.allyMid}` });
  for (const r of top?.comp ?? []) out.push({ key: "comp", label: `Picked vs ${lower1(TRAIT_LABEL[r.trait])} · ${r.with}/${r.picks}`, title: compTitle(r, names),
    href: `/synergies/jungle/?champ=${c.champion}&view=matchups` });
  // Pro meta counts: each opens the games behind it (rendered as MetaEvidenceTrigger).
  const rot = c.meta && c.meta.firstRotation > 0 ? rotationLabel(c.meta) : undefined;
  if (rot) out.push({ key: "rot", label: rot });
  // Top already carries the usage label ("Often blinded", "Picked into …"); the count shows on other roles only.
  const blind = c.meta && (c.meta.blind ?? 0) > 0 && !out.some((x) => x.key === "usage") ? blindLabel(c.meta) : undefined;
  if (blind) out.push({ key: "blind", label: blind });
  // Nothing locked and no other label: the role picks themselves open the evidence.
  if (c.meta && !c.priority && !rot && !blind && !out.some((x) => x.key === "usage")) out.push({ key: "meta", label: c.meta.rolePicks != null ? `Pro · ${plural(c.meta.rolePicks, `${ROLE_LABEL[c.role].toLowerCase()} pick`)}` : `Pro · ${plural(c.meta.picks, "pick")}` });
  if (c.theoretical) out.push({ key: "theory", label: "Theoretical", title: `Not one of ${bot ?? "the bot"}'s saved supports: theoretical, not recommended` });
  if (r.parts.some((p) => p.kind === "risk")) out.push({ key: "risk", label: "Risk" });
  return out;
}

// Presence carried by bans (twice the picks or more) says little about pick behaviour (alan, 2026-10-13: Nocturne 46 bans, 3 picks).
const banHeavy = (p: { picks: number; bans: number }) => p.bans >= 2 * p.picks;
const priorityTitle = (c: Candidate) => {
  const p = c.priority!;
  const n = p.rolePicks[c.role] ?? 0;
  return `Patch ${patchLabel(p.patch)}: picked or banned in ${Math.round(p.presence * 100)}% of ${p.games} pro games (${p.picks} picks, ${n} as ${c.role.toLowerCase()}; ${p.bans} bans, champion-wide).${banHeavy(p) ? " Mostly bans: ban priority, not evidence about when or how it is picked." : ""} Pro meta context only: it does not change the order or the fit.`;
};

/** Main benefit and potential drawback, one line. */
function reasonOf(c: Candidate): { benefit: string; drawback?: string } {
  const r = c.fit;
  if (!r.parts.length && c.meta) return { benefit: `Patch ${patchLabel(c.meta.patch)}: ${startLine(c.meta, ROLE_LABEL[c.role], false)}` }; // first rotation is its own label
  const lead = r.parts.find((p) => p.points > 0 && !BONUS.has(p.kind));
  const benefit = r.fixes.length ? `Fixes ${r.fixes.join(", ").toLowerCase()}`
    : lead?.text ?? (c.pro ? proLine(c.pro) : r.parts.find((p) => BONUS.has(p.kind))?.text ?? (c.counter ? `Counter: ${describeEvidence(c.counter.evidence)}` : "No comp reasons yet"));
  const risk = r.parts.find((p) => p.kind === "risk" && !p.text.startsWith("Tradeoff"));
  return { benefit, drawback: r.tradeoffs[0] ?? risk?.text };
}

/** Why the row is here, in one line: the saved or proposed link first, then pro games, then its strongest reason. */
function whyOf(c: Candidate): string | undefined {
  const r = c.fit;
  const bonus = r.eligible ? r.parts.find((p) => BONUS.has(p.kind)) : undefined;
  if (bonus) return bonus.text;
  if (c.pro) return `Pro: ${proLine(c.pro)}`;
  const lead = r.parts.find((p) => p.points > 0 && !BONUS.has(p.kind));
  if (lead) return lead.text;
  if (c.counter) return `Counter: ${describeEvidence(c.counter.evidence)}`;
  if (c.meta) return `Patch ${patchLabel(c.meta.patch)}: ${startLine(c.meta, ROLE_LABEL[c.role], false)}`;
  return undefined;
}

// A click anywhere on a row previews it; its controls (the name, portrait, evidence labels, score, buttons) handle their own.
const OWN = "button, a, input, summary, [role='button'], .fit-detail, .fit-preview";

type DuoCtx = { role: Role; partner: string; kits: Map<string, ChampionKit>; notes: PairingNote[] };
function laneLine(duo: DuoCtx, id: string, names: Record<string, string>) {
  if (duo.role === "TOP" || duo.role === "JUNGLE") {
    const [t, j] = duo.role === "TOP" ? [id, duo.partner] : [duo.partner, id];
    const read = topRead(duo.kits.get(t), duo.kits.get(j), { top: names[t] ?? t, jungle: names[j] ?? j });
    return read ? { label: read.plan.label, text: read.plan.text, href: explorerHref(t, j, undefined, "top-jungle"), title: "Gank plan" } : undefined;
  }
  const [b, s] = duo.role === "BOT" ? [id, duo.partner] : [duo.partner, id];
  const note = noteFor(duo.notes, b, s);
  const read = duoRead(duo.kits.get(b), duo.kits.get(s), { bot: names[b] ?? b, sup: names[s] ?? s });
  const text = note?.plan ?? read?.plan.text;
  return text ? { label: read?.plan.label, text, href: explorerHref(b, s), title: "Lane plan" } : undefined;
}

function FitRow({ c, duo, tier, bot, names, proCtx, hovered, previewed, compareAt, compareFull, effect, onHover, onPick, onOpen, onPreview, onCompare, top }: {
  c: Candidate; duo?: DuoCtx; tier?: Tier | null; bot?: string; names: Record<string, string>; proCtx: ProCtx; hovered: boolean; top?: TopCtx;
  previewed: boolean; compareAt: number; compareFull: boolean; effect?: PreviewEffect;
  onHover: (on: boolean) => void; onPick: (keys?: boolean) => void; onOpen: () => void; onPreview: () => void; onCompare: () => void;
}) {
  const [open, setOpen] = useState(false);
  const rec = c.fit;
  const name = names[c.champion] ?? c.champion;
  const tctx = top?.mark || top?.mid || top?.comp?.length ? top : undefined;
  const chips = chipsOf(c, names, bot, tier, tctx);
  const metaChip = new Set(["prio", "rot", "blind", "meta"]);
  const { benefit, drawback } = reasonOf(c);
  const counter = c.counter;
  const read = rec.parts.length > 0;
  const canCompare = compareAt > 0 || !compareFull;
  const why = previewed ? whyOf(c) : undefined;
  const lane = previewed && duo ? laneLine(duo, c.champion, names) : undefined;
  const onRow = (e: MouseEvent<HTMLDivElement>) => { if (!(e.target as HTMLElement).closest(OWN)) onPreview(); };
  // Enter / Space preview (the button's own click); Shift+Enter locks; C compares; Escape ends the preview.
  const onNameKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Enter" && e.shiftKey) { e.preventDefault(); onPick(true); }
    else if ((e.key === "c" || e.key === "C") && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) { e.preventDefault(); if (canCompare) onCompare(); }
    else if (e.key === "Escape" && previewed) { e.preventDefault(); e.stopPropagation(); onPreview(); }
  };
  // What decides the pick sits beside the name; the pro record has its own quiet line (audit H4, lib/chip-groups.ts).
  // Same chips, same order inside each group, same popovers and links.
  const { decide, record } = groupChips(chips);
  const chip = (s: Chip) => s.key === "pro" && c.pro
    ? <ProEvidenceTrigger key={s.key} pro={c.pro} champion={c.champion} role={c.role} ctx={proCtx}
      mate={tctx?.mid && tctx.allyMid ? { name: names[tctx.allyMid] ?? tctx.allyMid, games: tctx.mid.games } : undefined} />
    : s.key === "counter" && counter ? <CounterTrigger key={s.key} c={counter} names={names} fresh={proCtx.counterFresh} book={proCtx.matchupBook} claim={proCtx.counterClaim} />
      : metaChip.has(s.key) && c.meta ? <MetaEvidenceTrigger key={s.key} s={c.meta} label={s.label} cls={s.key} names={names} />
        : s.href ? <Link key={s.key} className={`sig ${s.key} sig-link`} href={s.href} title={s.title}>{s.label}</Link>
          : <span key={s.key} className={`sig ${s.key}`} title={s.title}>{s.label}</span>;
  return (
    <div className={`fit-row ${open ? "open" : ""} ${hovered ? "hovered" : ""} ${previewed ? "previewed" : ""} ${c.theoretical ? "ref" : ""}`} data-glide-key={c.champion} onMouseEnter={() => onHover(true)} onMouseLeave={() => onHover(false)} onClick={onRow}>
      <button className="fit-icon" onClick={onOpen} aria-label={`${name} details`} title={`${name}: details`}>
        <ChampIcon id={c.champion} name={name} role={c.role} size="md" />
      </button>
      {/* The preview button covers the whole head (stretched); the evidence labels sit above it so they open their own cards. */}
      <div className="fit-head">
        <span className="fit-line">
          <button type="button" className="name fit-lock" onClick={onPreview} onKeyDown={onNameKey} onFocus={() => onHover(true)} onBlur={() => onHover(false)}
            aria-pressed={previewed} aria-keyshortcuts="Shift+Enter C" aria-label={`Preview ${name} at ${ROLE_LABEL[c.role]}`}><span className="name-text">{name}</span></button>
          {compareAt > 0 && <span className="cmp-n" aria-label={`Compared, column ${compareAt}`}>{compareAt}</span>}
          {decide.length > 0 && <span className="sig-line decide">{decide.map(chip)}</span>}
        </span>
        <span className="fit-reason truncate">{benefit}{drawback && <span className="drawback"> · {drawback}</span>}</span>
        {record.length > 0 && <RecordLine label="Pro record" name={name}>{record.map(chip)}</RecordLine>}
      </div>
      {read ? <FitScore c={c} />
        : c.meta && !c.fit.parts.length && !c.pro && !c.counter ? <span className="fit-score" aria-hidden="true" />
          : <span className="fit-score" title="No champion attributes yet, so no comp fit">—</span>}
      <button type="button" className="btn sm primary fit-lock-btn" onClick={() => onPick()} tabIndex={previewed ? 0 : -1} aria-label={`Lock ${name} at ${ROLE_LABEL[c.role]}`}>Lock</button>
      <button className="fit-toggle" aria-expanded={open} aria-label={`Why ${name}`} title={`${rec.parts.length} reasons`} onClick={() => setOpen((o) => !o)}>
        <Chevron />
      </button>
      {previewed && (
        <div className="fit-preview">
          <dl className="cmp-effect">
            {why && <><dt>Why</dt><dd>{why}</dd></>}
            {rec.tradeoffs.length > 0 && <><dt>Tradeoff</dt><dd className="bad">{rec.tradeoffs.join("; ")}</dd></>}
            {lane && <><dt>{lane.title}</dt><dd title="Draft logic from the two kits, not a score">{lane.label && <b>{lane.label}. </b>}{lane.text} <Link className="xs" href={lane.href}>Pairing details</Link></dd></>}
          </dl>
          {effect ? <EffectList e={effect} /> : <p className="xs faint">Reading the comp…</p>}
          <div className="cmp-actions">
            <button type="button" className="btn sm" aria-pressed={compareAt > 0} {...whyOff(!canCompare, onCompare)}
              title={!canCompare ? "Three candidates are being compared: remove one first" : undefined}>{compareAt > 0 ? "Comparing" : "Compare"}</button>
            <button type="button" className="btn sm ghost" onClick={onOpen}>Details</button>
            <span className="xs faint hide-phone">Shift+Enter locks · C compares</span>
          </div>
        </div>
      )}
      <div className="fit-detail">
        {(rec.fixes.length > 0 || rec.also.length > 0 || rec.tradeoffs.length > 0) && (
          <dl className="fit-read">
            {rec.fixes.length > 0 && <><dt>Fixes</dt><dd>{rec.fixes.join(", ")}</dd></>}
            {rec.also.length > 0 && <><dt>Also</dt><dd>{rec.also.join(", ")}</dd></>}
            {rec.tradeoffs.length > 0 && <><dt>Tradeoff</dt><dd>{rec.tradeoffs.join("; ")}</dd></>}
          </dl>
        )}
        {read && <ul className="fit-why">{rec.parts.map((p, i) => (
          <li key={i} className={`k-${p.kind}`}><span className="k">{KIND_LABEL[p.kind] ?? p.kind}</span><span className="t">{p.text}</span><span className="pts">{BONUS.has(p.kind) ? "" : `${p.points > 0 ? "+" : ""}${p.points}`}</span></li>
        ))}</ul>}
        {c.pro && (
          <div className="fit-pro">
            <span className="k">Pro</span>
            <span className="t">With {c.pro.with.map((id) => names[id] ?? id).join(" or ")} · {proLine(c.pro)}</span>
          </div>
        )}
        {counter && (
          <div className="fit-counter">
            <span className="k">Counter</span>
            <span className="t">{counterLine(counter, names)} · Pool: {tierLabel(counter.tier)}{counter.fitRank ? ` · draft fit #${counter.fitRank}` : ""}{counter.cautions.length ? ` · ${counter.cautions.join("; ")}` : ""}</span>
          </div>
        )}
        {c.priority && (
          <div className="fit-pro">
            <span className="k">Priority</span>
            <span className="t">{priorityTitle(c)}</span>
          </div>
        )}
        {tctx?.mark && (
          <div className="fit-pro">
            <span className="k">Usage</span>
            <span className="t">{topUsageTitle(c, tctx, names)}</span>
          </div>
        )}
        {tctx?.mid && (
          <div className="fit-pro">
            <span className="k">Mid/Jungle</span>
            <span className="t">{midTitle(tctx, names)}</span>
          </div>
        )}
        {tctx?.comp?.map((r) => (
          <div key={r.trait} className="fit-logic">
            <span className="k">Comp response</span>
            <span className="t">{compTitle(r, names)}</span>
          </div>
        ))}
        {tctx && !tctx.enemyTop && tctx.blind && tctx.blind.length > 0 && (
          <div className="fit-logic">
            <span className="k">Blind read</span>
            <span className="t">{tctx.blind.map((l) => `${l.tone === "minus" ? "− " : l.tone === "plus" ? "+ " : ""}${l.text}`).join(" · ")} <span className="faint">(general draft logic)</span></span>
          </div>
        )}
        {!rec.eligible && c.pro && <p className="fit-note xs muted">Not one of {bot ?? "the bot"}&apos;s saved supports: a pro pairing, not a saved one.</p>}
        {c.meta && (
          <div className="fit-pro">
            <span className="k">Pro meta</span>
            <span className="t">Patch {patchLabel(c.meta.patch)}: {startLine(c.meta, ROLE_LABEL[c.role])}{c.meta.blind != null ? ` · ${c.meta.blind} blind, ${c.meta.response} response of ${c.meta.games.length}` : ""}</span>
          </div>
        )}
        {!read && !c.meta && <p className="fit-note xs muted">No champion attributes yet, so no comp read.</p>}
        {!read && c.meta && <p className="fit-note xs muted">No pick locked yet, so no comp read: these are pro counts on one patch, not a score.</p>}
      </div>
    </div>
  );
}

const STRENGTH = { confirmed: "Strong · pro agrees", strong: "Strong", favorable: "Favorable" } as const;
const vsNames = (ids: string[], names: Record<string, string>) => ids.map((v) => names[v] ?? v).join(" + ");
/** The comp-fit number opens its breakdown: every point with its reason. Saved, proposed, pro and counter are labels. */
function FitScore({ c }: { c: Candidate }) {
  const parts = c.fit.parts.filter((p) => !BONUS.has(p.kind));
  const label = `${c.compFit > 0 ? "+" : ""}${c.compFit}`;
  return (
    <Popover label="Comp fit breakdown" triggerClass={`fit-score ${c.compFit < 0 ? "neg" : ""}`} className="fs" side="below" trigger={label}>
      {() => (
        <div>
          <header className="pop-head"><span className="pop-title">Comp fit</span><span className="mono">{label}</span></header>
          <ul className="pop-points">{parts.map((p, i) => (
            <li key={i}><span className="k">{KIND_LABEL[p.kind] ?? p.kind}</span><span className="t">{p.text}</span><span className={`pts ${p.points < 0 ? "neg" : ""}`}>{p.points > 0 ? "+" : ""}{p.points}</span></li>
          ))}</ul>
          <footer className="pop-foot"><span>Synergy with your picks, team needs, matchups and risks. Saved pairings, pro games and counters are labels, never counted.</span></footer>
        </div>
      )}
    </Popover>
  );
}

const counterLine = (c: Counter, names: Record<string, string>) =>
  `${STRENGTH[c.strength]} vs ${vsNames(c.evidence.vs, names)}${c.evidence.with ? ` with ${names[c.evidence.with] ?? c.evidence.with}` : ""} · ${describeEvidence(c.evidence)}${c.pro ? ` · ${describePro(c.pro)}` : ""}`;

// ---------- draft board ----------

type SlotShared = {
  names: Record<string, string>; byName: Map<string, string>; champions: SuggestData["champions"]; taken: string[];
  /** Where a locked champion sits, for the picker's "locked in …" line: "Jungle", "enemy Mid". */
  whereOf: (id: string) => string | undefined;
  onOpen: (id: string, role?: Role) => void;
  onHover: (t: DrawerTarget, el: HTMLElement) => void; onUnhover: () => void;
};

/** An unconfirmed enemy role in words: "Mid role not confirmed (likely · or Top)". For labels; the board shows a "?" on phones. */
export const unsureText = (role: Role, note: string | undefined) => `${ROLE_LABEL[role]} role not confirmed${note ? ` (${note.replace(/ · /g, ", ")})` : ""}`;

function DraftSlot({ side, role, value, fresh = false, active = false, mine = false, builds, preview, onActivate, onLock, suggested = [], names, byName, champions, taken, whereOf, onOpen, onHover, onUnhover, tagNote, provisional = false, menu, undo }: SlotShared & {
  undo?: { name: string; onUndo: () => void; key: string }; // a removal from this slot that can still be undone (lib/local-undo.ts)
  side: "ally" | "enemy"; role: Role; value?: string; fresh?: boolean; active?: boolean; mine?: boolean; builds?: string; preview?: string;
  onActivate?: () => void; onLock: (id: string | undefined) => void; suggested?: Recommendation[];
  // Enemy slots (lib/enemy-roles.ts): how the role was set, and the role menu in place of "Change".
  tagNote?: string; provisional?: boolean; menu?: (replace: () => void, close: () => void) => React.ReactNode;
}) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const [up, setUp] = useState(false);
  // The board key hint names the Option key on Apple keyboards (known only in the browser, so set after mount).
  const [keyLabel, setKeyLabel] = useState(() => boardKeyLabel(undefined));
  useEffect(() => { setKeyLabel(boardKeyLabel(navigator.platform)); }, []);
  const list = useRef<HTMLUListElement>(null);
  const keyed = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  // Changing a locked pick keeps it until a replacement is chosen; Escape or clicking away keeps it.
  const [editing, setEditing] = useState(false);
  // On phones each team row scrolls sideways: keep the role being picked in view.
  useEffect(() => {
    const el = slot.current, row = el?.parentElement;
    if (!active || !el || !row || row.scrollWidth <= row.clientWidth) return;
    const left = el.offsetLeft - row.offsetLeft;
    if (left < row.scrollLeft || left + el.offsetWidth > row.scrollLeft + row.clientWidth) row.scrollTo({ left: Math.max(0, left - 8), behavior: scrollBehavior() });
  }, [active]);
  const ally = side === "ally";
  const listId = ally ? `champs-${role}` : `champs-enemy-${role}`;
  const label = ally ? role : `Enemy ${role}`;
  // "Change" clears the slot; focus the picker once it is back.
  useEffect(() => { if (editing) input.current?.focus(); }, [editing]);
  const q = text.trim().toLowerCase();
  // With no query: the best draft fits first, then the role alphabetically. With a query: names that contain it, champions
  // who play the role, then everyone else. Locked picks (both teams) are left out.
  const fit = useMemo(() => new Map(suggested.map((s) => [s.champion, s.score])), [suggested]);
  const matches = useMemo(() => {
    const hit = (c: (typeof champions)[number]) => !q || c.name.toLowerCase().includes(q) || c.aliases.some((a) => a.toLowerCase().includes(q));
    const pool = champions.filter((c) => !taken.includes(c.id) && hit(c) && (q || c.roles.includes(role)));
    const starts = (c: (typeof champions)[number]) => (q && c.name.toLowerCase().startsWith(q) ? 0 : 1);
    const off = (c: (typeof champions)[number]) => Number(!c.roles.includes(role));
    const rank = (c: (typeof champions)[number]) => (q ? 0 : -(fit.get(c.id) ?? -99));
    return [...pool].sort((a, b) => off(a) - off(b) || starts(a) - starts(b) || rank(a) - rank(b) || a.name.localeCompare(b.name));
  }, [champions, taken, q, role, fit]);
  // The typed name is a champion already locked: Enter locks nothing until another option is chosen with the arrows.
  const dup = takenExact(q, byName, taken);
  const [moved, setMoved] = useState(false);
  const held = !!dup && !moved;
  const dupLine = dup ? takenText(names[dup] ?? dup, whereOf(dup)) : undefined;
  const mark = (name: string) => {
    const i = q ? name.toLowerCase().indexOf(q) : -1;
    return i < 0 ? name : <>{name.slice(0, i)}<mark>{name.slice(i, i + q.length)}</mark>{name.slice(i + q.length)}</>;
  };
  // Keyboard navigation keeps the highlighted option in view; hovering with the mouse never scrolls the list.
  useEffect(() => {
    if (!keyed.current || !list.current) return;
    keyed.current = false;
    (list.current.children[hi + (editing && value ? 1 : 0) + (dup ? 1 : 0)] as HTMLElement | undefined)?.scrollIntoView({ block: "nearest" });
  }, [hi, editing, value]);
  // Open below the input, or above it when there is clearly more room there.
  const room = useKeyboardRoom(input, list, open, text);
  const place = () => {
    const r = input.current?.getBoundingClientRect();
    if (r) { const below = window.innerHeight - r.bottom, above = r.top; setUp(below < 260 && above > below); }
  };
  // A keyboard lock or Escape ends on the slot's champion, so focus never drops to the page (and Tab carries on from here).
  const refocus = useRef(false);
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    slot.current?.querySelector<HTMLElement>(value && !editing ? ".slot-body" : "input")?.focus({ preventScroll: true });
  }, [value, editing]);
  const pick = (id: string | undefined) => { if (id) { onLock(id); setText(""); setOpen(false); setHi(0); setEditing(false); } };
  const remove = () => { onLock(undefined); setText(""); setOpen(false); setEditing(false); };
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); keyed.current = true; setOpen(true); if (held) setMoved(true); else setHi((i) => Math.min(i + 1, matches.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); keyed.current = true; setHi((i) => Math.max(i - 1, 0)); }
    else if (e.key === "PageDown" || e.key === "PageUp") { e.preventDefault(); keyed.current = true; setHi((i) => Math.max(0, Math.min(matches.length - 1, i + (e.key === "PageDown" ? 7 : -7)))); }
    // An exact name locks that champion only while it is free; a pick already on either team is never locked twice.
    else if (e.key === "Enter") {
      e.preventDefault();
      if (held) { setOpen(true); shakeOnce(input.current); return; }
      const exact = byName.get(q), id = exact && !taken.includes(exact) ? exact : matches[hi]?.id; refocus.current = !!id; pick(id);
    }
    // Escape closes the list first and keeps the field; a second Escape (or the first while changing a pick) leaves it.
    else if (e.key === "Escape") {
      if (open && !editing) { e.preventDefault(); setOpen(false); }
      else if (editing && value) { e.preventDefault(); refocus.current = true; setOpen(false); setEditing(false); setText(""); }
      else input.current?.blur();
    }
    else if (editing && !text && (e.key === "Delete" || e.key === "Backspace")) { e.preventDefault(); remove(); }
  };
  const cls = `draft-slot ${ally ? `role-${role}` : "enemy"} ${value ? "locked" : "open"} ${active ? "active" : ""} ${mine ? "mine" : ""} ${fresh ? "fresh" : ""} ${value && provisional ? "provisional" : ""}`;
  // A locked slot carries a small lock beside its role; a fresh lock closes its shackle and rings the slot once
  // (alan, 2026-12-07, "when i click lock shouldnt there be an animation").
  const lockGlyph = value && !provisional ? <svg className="slot-lock" key={value} viewBox="0 0 12 12" width="11" height="11" fill="none" aria-hidden="true"><path className="slot-lock-shackle" d="M3.8 5.5V4a2.2 2.2 0 0 1 4.4 0v1.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /><rect x="2.3" y="5.5" width="7.4" height="5" rx="1.2" fill="currentColor" /></svg> : null;
  const roleTag = <span className={`role-tag role-${role}`}>{role}{lockGlyph}{mine && <span className="slot-you">You</span>}{value && tagNote && <span className="slot-auto">{tagNote}</span>}</span>;

  if (value && !editing) {
    const name = names[value] ?? value;
    const c = champions.find((x) => x.id === value);
    return (
      <div className={cls} data-role={role} ref={slot}>
        <button className="slot-body" onClick={() => onOpen(value, role)} data-drawer-trigger aria-haspopup="dialog" aria-keyshortcuts="Delete Backspace"
          onKeyDown={(e) => { if ((e.key === "Delete" || e.key === "Backspace") && e.target === e.currentTarget && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); refocus.current = true; remove(); } }}
          onPointerEnter={(e) => { if (e.pointerType === "mouse") { const el = e.currentTarget; hoverEnter(e, el, () => onHover({ id: value, role }, el)); } }}
          onPointerLeave={(e) => { if (e.pointerType === "mouse") { hoverLeave(e.currentTarget); onUnhover(); } }}>
          <span className="slot-icon" key={value}><ChampIcon id={value} name={name} role={ally ? role : undefined} size={ally ? "xxl" : "lg"} />
            {/* Portrait depth and the lock-in light (stage light): an inert layer over the picture, never the picture itself. */}
            <span className="slot-light" aria-hidden="true" />
            {/* Phones drop the role line, so an unconfirmed enemy role keeps a "?" on the portrait (audit L4): not the dashed border alone. */}
            {provisional && <span className="slot-unsure" aria-hidden="true">?</span>}</span>
          <span className="slot-text">{roleTag}<span className="slot-name truncate">{name}</span>{provisional && <span className="slot-unsure-text">, {unsureText(role, tagNote)}</span>}</span>
        </button>
        {menu
          ? <Popover label={provisional ? `${name}: ${unsureText(role, tagNote)}. Confirm the role, mark it flexible, replace or remove` : `Role of ${name}: confirm, mark flexible, replace or remove`} triggerClass="slot-change" className="role-menu-pop"
              trigger={<><svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M7.8 2.2 9.8 4.2 4.3 9.7 1.8 10.2 2.3 7.7Z" /></svg><span className="slot-change-text">{provisional ? "Role" : "Change"}</span></>}>
              {(api) => menu(() => { api.close(); setEditing(true); }, api.close)}
            </Popover>
          : <button className="slot-change" onClick={() => setEditing(true)} aria-label={`Change ${label} (${name})`} title={`Pick a different ${ROLE_LABEL[role]}, or remove ${name}`}>
              <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M7.8 2.2 9.8 4.2 4.3 9.7 1.8 10.2 2.3 7.7Z" /></svg>
              <span className="slot-change-text">Change</span>
            </button>}
        {/* Remove in one step (audit M1): the same removal as the picker's "Remove" row; focus lands in the emptied slot.
            Enemy slots keep Remove in their role menu: their corner shares a line with the role tag. */}
        {!menu && <button type="button" className="slot-remove" onClick={() => { refocus.current = true; remove(); }} aria-label={`Remove ${name} from ${label}`} title={`Remove ${name}`}>
          <CloseMark />
        </button>}
        {builds && <Link className="slot-builds" href={builds} title={`${name}'s recorded pro builds in this role`}>Pro Builds →</Link>}
      </div>
    );
  }
  const current = editing && value ? names[value] ?? value : undefined;
  const shown = preview ?? (editing ? value : undefined);
  return (
    <div className={`${cls} ${editing ? "editing" : ""} ${undo && !editing ? "has-undo" : ""}`} data-role={role} ref={slot} onMouseDown={(e) => { if (e.target !== input.current && !(e.target as Element).closest(".slot-undo")) { e.preventDefault(); input.current?.focus(); } }}>
      <div className="slot-body">
        <span className="slot-icon">
          {shown
            ? <span className="ghost"><ChampIcon id={shown} name={names[shown] ?? shown} role={role} size={ally ? "xxl" : "lg"} /></span>
            : <span className={`champ ${ally ? "xxl" : "lg"} empty`}><span className="mono">{role.slice(0, 1)}</span></span>}
        </span>
        <span className="slot-text">
          {roleTag}
          <span className="picker">
            <input autoComplete="off" spellCheck={false} ref={input} value={text} placeholder={preview ? names[preview] : current ? `Replace ${current}…` : ally ? "Pick champion…" : "Enemy pick…"} aria-label={ally ? `${role} champion` : `Enemy ${role} champion`}
              role="combobox" aria-autocomplete="list" aria-expanded={open && matches.length > 0} aria-controls={listId} aria-keyshortcuts={active && ally ? BOARD_KEY : undefined}
              aria-activedescendant={open && !held && matches[hi] ? `${listId}-${matches[hi].id}` : undefined}
              onChange={(e) => { setText(e.target.value); setOpen(true); setHi(0); setMoved(false); if (list.current) list.current.scrollTop = 0; }}
              onFocus={() => { place(); setOpen(true); onActivate?.(); }} onBlur={() => { setOpen(false); setEditing(false); setText(""); }} onKeyDown={onKey} />
            {active && ally && !text && <kbd className={`slot-key ${keyLabel.length > 2 ? "long" : ""}`.trim()} aria-hidden="true" title="Press Alt+P (Option+P on a Mac) anywhere in the Draft Room to pick here">{keyLabel}</kbd>}
            <span className="sr-only" role="status">{open && dupLine ? dupLine : ""}</span>
            {open && (matches.length > 0 || current || dup) && (
              <ul id={listId} ref={list} role="listbox" tabIndex={-1} className={`picker-list ${up && room === undefined ? "up" : ""}`} style={room === undefined ? undefined : { maxHeight: room }}>
                {dup && (
                  <li className="taken" role="presentation" onMouseDown={(e) => e.preventDefault()}>
                    <ChampIcon id={dup} name={names[dup] ?? dup} size="sm" /><span className="name">{dupLine}</span>
                  </li>
                )}
                {current && (
                  <li className="remove" role="presentation" onMouseDown={(e) => { e.preventDefault(); remove(); }}>
                    <span className="x" aria-hidden="true"><CloseMark /></span><span className="name">Remove {current}</span><span className="roles">Delete</span>
                  </li>
                )}
                {matches.map((c, i) => (
                  <li key={c.id} id={`${listId}-${c.id}`} role="option" aria-selected={!held && i === hi} className={!held && i === hi ? "active" : undefined}
                    onMouseDown={(e) => { e.preventDefault(); pick(c.id); }} onMouseEnter={() => { setHi(i); }}>
                    <ChampIcon id={c.id} name={c.name} role={c.roles.includes(role) ? role : undefined} size="sm" />
                    <span className="name">{mark(c.name)}</span>
                    {fit.has(c.id)
                      ? <span className="fit tnum">+{fit.get(c.id)}</span>
                      : <span className="roles">{c.roles.includes(role) ? c.roles.join(" · ") : `off-role · ${c.roles.join(" · ")}`}</span>}
                  </li>
                ))}
              </ul>
            )}
          </span>
        </span>
      </div>
      {/* Undo the removal that emptied this slot (lib/local-undo.ts): in the slot's corner, or across a phone's folded tile. */}
      {undo && !editing && <button type="button" className="slot-undo" onMouseDown={(e) => e.preventDefault() /* no focus-within: a phone's folded tile must not unfold under the press */} onClick={undo.onUndo} aria-label={`Undo: put ${undo.name} back in ${label}`} title={`Put ${undo.name} back`}>Undo</button>}
    </div>
  );
}

function MiniBoard({ show, draft, enemy, active, names, onActivate, summary, fresh, completing = false }: {
  show: boolean; draft: Draft; enemy: (string | undefined)[]; active?: Role; names: Record<string, string>; onActivate: (r: Role) => void; summary?: React.ReactNode; fresh?: string; completing?: boolean;
}) {
  const cell = (id: string | undefined, role: Role, ally: boolean) => {
    const on = ally && role === active;
    const body = id ? <ChampIcon id={id} name={names[id] ?? id} role={ally ? role : undefined} size="md" /> : <span className="mini-empty">{role.slice(0, 1)}</span>;
    const title = `${ally ? "" : "Enemy "}${ROLE_LABEL[role]}${id ? `: ${names[id] ?? id}` : ""}`;
    return ally && !id
      ? <button key={role} className={`mini-slot role-${role} ${on ? "active" : ""}`} title={`Pick ${ROLE_LABEL[role]}`} onClick={() => onActivate(role)}>{body}</button>
      : <span key={`${role}:${id ?? ""}`} className={`mini-slot ${ally ? `role-${role}` : "enemy"} ${id ? "locked" : ""} ${id && fresh === `${ally ? "ally" : "enemy"}:${role}` ? "fresh" : ""}`} title={title}>{body}</span>;
  };
  return (
    <div className={`draft-mini ${show ? "show" : ""}`} inert={!show} aria-label="Draft summary">
      <span className="mini-team">{completing && show && <span className="stage-sweep" aria-hidden="true" />}{ROLES.map((r) => cell(draft[r], r, true))}</span>
      <span className="mini-vs">vs</span>
      <span className="mini-team enemy">{ROLES.map((r, i) => cell(enemy[i], r, false))}</span>
      {active && <span className="mini-active">Picking <b>{ROLE_LABEL[active]}</b></span>}
      {summary}
    </div>
  );
}

// ---------- Comp Check indicators ----------

const scale = (v: number) => (v >= 3 ? "High" : v >= 2 ? "Mid" : "Low");

function Indicators({ prof, flags, picks, siege, disengage }: { prof: ReturnType<typeof profile>; flags: Record<string, string>; picks: number; siege: SiegeCell; disengage: SiegeCell }) {
  const m = Object.fromEntries(prof.meters.map((x) => [x.attr, x])) as Record<Attr, (typeof prof.meters)[number]>;
  // The values are kit facts; a cell is marked only when the Comp Check's plan read names that gap (planFlags), so the
  // grid never disagrees with the read above it.
  const share = prof.damage.physicalShare;
  const cells: { label: string; value: string; bad?: string; title?: string }[] = [
    { label: "Engage", value: !picks ? "—" : m.engage.best >= 2 ? "✓" : "None", title: m.engage.bestBy ? `Best engage: ${m.engage.bestBy}` : undefined },
    // Bare kit numbers read as a scale of 0-3 (best champion) or as a team total; the cell says which (alan, 2026-12-11).
    { label: "Frontline", value: picks ? `${m.frontline.best}/3` : "—", title: `Best champion ${m.frontline.best} of 3 · team total ${m.frontline.total}` },
    { label: "Peel", value: picks ? `${m.peel.total} total` : "—", title: `Team total · best champion ${m.peel.best} of 3` },
    { label: "Disengage", value: disengage.value, title: disengage.title },
    { label: "AD / AP", value: share === null ? "—" : `${Math.round(share * 100)}% / ${Math.round((1 - share) * 100)}%`, title: "Share of the damage threat: physical (AD) / magic (AP)" },
    { label: "Sustained", value: picks ? `${m.sustainedDps.best}/3` : "—", title: "Sustained damage, best champion, 0-3" },
    { label: "Scaling", value: picks ? scale(m.scaling.best) : "—" },
    { label: "Burst", value: picks ? `${m.burst.best}/3` : "—", title: "Burst, best champion, 0-3" },
    { label: "Poke", value: picks ? `${m.poke.best}/3` : "—", title: "Poke, best champion, 0-3" },
    { label: "Siege", value: siege.value, title: siege.title },
    { label: "Objective control", value: picks ? scale(m.objectiveControl.best) : "—" },
    { label: "Side lane", value: picks ? scale(m.sidePressure.best) : "—" },
  ];
  // What the last pick changed (alan, 2027-01-02, "team comp progress without new scores"): after a lock, removal or
  // Undo, the cells whose value is different from the one shown before are lit once (lib/stage-light.ts; the value itself is
  // already final and never dims: alan, 2027-01-02, "keep actual state, text and focus immediate, readable"), so the eye
  // lands on the capabilities that pick moved instead of re-reading twelve cells. Never on the first render, never a
  // new number or colour, and nothing moves; a newer change restarts only the cells it changed.
  // The first pick fills every cell from "—", which is not a change worth pointing at, so it never fades.
  const grid = useRef<HTMLDivElement>(null), shown = useRef<{ values: string[]; picks: number }>(undefined);
  const values = cells.map((c) => c.value).join("|");
  useLayoutEffect(() => {
    const now = values.split("|"), was = shown.current?.picks ? shown.current.values : undefined;
    shown.current = { values: now, picks };
    if (!was || !picks || !grid.current) return;
    clearLights(grid.current); // a newer change supersedes the cells the last one lit
    now.forEach((v, i) => { if (v !== was[i]) light(grid.current!.children[i], "gold"); });
  }, [values, picks]);
  return (
    <div className="cc-grid" ref={grid}>
      {cells.map((c) => (
        <div key={c.label} className={`cc-cell ${flags[c.label] ? "bad" : ""}`} title={flags[c.label] ?? c.title}>
          <span className="cc-k">{c.label}</span><span className="cc-v">{c.value}</span>
        </div>
      ))}
    </div>
  );
}

// ---------- pro meta scope ----------

/** Which games the pro meta counts come from on the patch: unique games, how many have pick order, which events. */
function ScopeLine({ priority, patch, events }: { priority: PriorityData; patch: string; events: Record<string, { short: string }> }) {
  const { scope } = startingPicks(priority, [], "TOP", patch);
  const names = scope.events.map((e) => events[e]?.short ?? e).join(", ");
  return (
    <span className="tnum" title={scope.tableGames ? "Tournament table only: picks and bans, no pick order or game records" : `${scope.orderGames} of ${scope.recorded} recorded games have both teams' pick order`}>
      {scope.games} games{names ? ` · ${names}` : ""}{scope.tableGames ? " · no pick order" : ""}
    </span>
  );
}

/**
 * A phone's swipe tray (pattern 7): the locked pick's own actions over its row. Change opens the slot's existing
 * picker (or an enemy's role menu); Remove is the slot's existing removal and needs this tap. Escape or × closes it.
 */
function SlotTray({ id, name, side, role, onChange, onRemove, onClose }: {
  id: string; name: string; side: "ally" | "enemy"; role: Role; onChange: () => void; onRemove: () => void; onClose: () => void;
}) {
  return (
    <div className="slot-tray" role="group" aria-label={`${name}, ${side === "enemy" ? "enemy " : ""}${ROLE_LABEL[role]}: actions`}
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
      <span className="tray-who"><ChampIcon id={id} name={name} size="sm" /><span className="truncate">{name}</span></span>
      <button type="button" className="btn sm tray-act" onClick={onChange}>{side === "enemy" ? "Role" : "Change"}</button>
      <button type="button" className="btn sm tray-act tray-remove" onClick={onRemove}>Remove</button>
      <button type="button" className="icon-btn tray-x" aria-label="Close actions" onClick={onClose}>
        <CloseMark />
      </button>
    </div>
  );
}

"use client";
// Champion drawer (redesigned 2026-10-12, alan: "a compact, interactive champion scouting panel"): one champion in one
// role, opened from every page that shows champions, without leaving it. Right-side panel on desktop (400–460px, an
// expand control for deeper research), full-width bottom sheet on phones.
//
//   header   portrait, name, role, pool tier, role switches; sticky while the body scrolls
//   tabs     Overview | Synergies | Pro | Builds | Patch (components/drawer/*), last tab remembered for the next open
//   nested   a saved, pro-derived or proposed partner opens the pairing inside the drawer (PairingView), with Back
//   footer   context-aware links (lib/drawer.ts drawerActions): never "Open in Draft Room" inside the Draft Room
//
// History: opening pushes one same-URL entry, so Back closes the drawer; opening a pairing pushes a second, so Back
// returns to the champion. Links inside the drawer drop those entries first, then navigate (a[data-to]). Elements marked
// data-drawer-trigger switch the drawer in place instead of closing it. The three layers keep separate blocks in every tab.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useDirectionalSwap } from "./useDirectionalSwap";
import { ChampIcon } from "@/components/ui";
import { BuildsTab } from "@/components/drawer/BuildsTab";
import { OverviewTab } from "@/components/drawer/OverviewTab";
import { PairingView } from "@/components/drawer/PairingView";
import { PatchTab } from "@/components/drawer/PatchTab";
import { ProTab } from "@/components/drawer/ProTab";
import { SynergiesTab } from "@/components/drawer/SynergiesTab";
import { TIER_LABEL, type DrawerEnv, type Partner } from "@/components/drawer/parts";
import { rovingIndex, rovingKeys } from "@/components/roving";
import { proLinks, savedLinks, type Slots } from "@/lib/comp-links";
import type { DrawerData } from "@/lib/data";
import { drawerHash, isDrawerHash } from "@/lib/drawer-url";
import { buildDrawerIndex, DRAWER_TABS, drawerActions, OTHER, rolesOf, savedPartners, type DrawerContext, type DrawerIndex, type DrawerTab } from "@/lib/drawer";
import { exitPanel, returnPanel } from "@/lib/panel-motion";
import { changesFor } from "@/lib/patch-changes";
import { TIERS, type Tier } from "@/lib/pool-stats";
import { gameIdOf } from "@/lib/pro-drafts-game";
import { championHistory } from "@/lib/pro-priority";
import { shownPartners } from "@/lib/proposed";
import { ROLES, type Role } from "@/lib/schema";
import { Chevron, CloseMark } from "@/components/icons";

export type { DrawerContext, DrawerIndex } from "@/lib/drawer";
export interface DrawerTarget { id: string; role?: Role } // no role: the role the champion was played in most
export interface CompContext {
  name: string;
  slots: Slots;
  jobs?: Partial<Record<Role, string>>;
  swaps?: Partial<Record<Role, string[]>>;
  proDraftId?: string; // the comp's own source game: kept out of the pro link counts, named once instead
}

const WIDE_KEY = "drawer:wide";
// The tab the drawer was on when it closed: reopening (any champion) comes back to it (alan: "closing and reopening
// the drawer preserves appropriate context"). Per page load; nothing is stored.
let lastTab: DrawerTab = "overview";
/** The tab the next drawer opens on: a link that names one (components/useDrawerFromUrl.ts) sets it before opening. */
export const primeDrawerTab = (t: DrawerTab) => { lastTab = t; };

/** Prepared once per page: the pro games list is the expensive part. */
export function useDrawerIndex(data: DrawerData): DrawerIndex {
  return useMemo(() => buildDrawerIndex(data), [data]);
}

/** Saved and pro links from one slot to its comp-mates, for highlights outside the drawer. */
export function compLinks(target: { id: string; role: Role }, comp: CompContext, data: DrawerData, index: DrawerIndex) {
  const name = (id: string) => index.names[id] ?? id;
  const saved = savedLinks(target.role, comp.slots, data, name);
  const pro = proLinks(target.role, comp.slots, index.games, data, comp.proDraftId);
  return { saved, pro, savedRoles: new Set(saved.map((l) => l.role)), proRoles: new Map(pro.map((l) => [l.role, l])) };
}

export function poolTier(id: string, role: Role, data: DrawerData): { tier: Tier; reason?: string } | undefined {
  const p = data.pool.find((x) => x.role === role);
  if (!p) return undefined;
  for (const [t] of TIERS) if (p[t].includes(id)) return { tier: t, reason: t === "core" ? p.coreReasons[id] : undefined };
  return undefined;
}

export function ChampionDrawer({ target, comp, data, index, context = OTHER, onClose, onSelect, opened }: {
  // A drawer opened inside a comp (Comp Library) reads that comp's lineup, which a champion link cannot name: it stays
  // out of the address, and the page keeps its own #comp hash.
  target: DrawerTarget; comp?: CompContext; data: DrawerData; index: DrawerIndex; context?: DrawerContext;
  onClose: () => void; onSelect?: (t: DrawerTarget) => void;
  /** The page's open request (its drawer state). A new one while the exit plays, the same champion included, keeps the
   * drawer open: the latest input wins (alan's motion brief, 2026-12-11). Defaults to `target`. */
  opened?: unknown;
}) {
  const { id } = target;
  const { names, champs } = index;
  const roles = rolesOf(id, index);
  const role = target.role ?? roles[0] ?? champs[id]?.roles[0] ?? "MID";
  const name = useCallback((x: string) => names[x] ?? x, [names]);
  const champ = champs[id];
  const ref = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;

  // ---- tabs, nested pairing view, the trail back to the champion a partner was opened from, width ----
  const [tab, setTabState] = useState<DrawerTab>(lastTab);
  const setTab = useCallback((t: DrawerTab) => { lastTab = t; setTabState(t); bodyRef.current?.scrollTo({ top: 0 }); }, []);
  const [detail, setDetail] = useState<Partner>();
  const detailRef = useRef(detail);
  detailRef.current = detail;
  const detailOpener = useRef<HTMLElement | null>(null);
  const [trail, setTrail] = useState<{ id: string; role: Role }[]>([]);
  const [wide, setWide] = useState(false);
  useEffect(() => { try { setWide(localStorage.getItem(WIDE_KEY) === "1"); } catch { /* storage blocked: default width */ } }, []);
  const toggleWide = () => setWide((w) => { try { localStorage.setItem(WIDE_KEY, w ? "0" : "1"); } catch { /* see above */ } return !w; });
  // Pro tab: the patch whose statistics are shown; the Overview chart sets it too. Reset when the champion changes.
  const [patch, setPatch] = useState<string>();

  // ---- closing ----
  // Closing plays a short exit (lib/panel-motion.ts) and then hands back to the page: focus returns to whatever opened the
  // drawer when it was still inside it, and onClose unmounts it. Every way out (×, Escape, click outside, Back) goes here.
  const [closing, setClosing] = useState(false);
  const opener = useRef<Element | null>(null);
  if (opener.current === null) opener.current = typeof document === "undefined" ? null : document.activeElement;
  const done = useRef(onClose);
  done.current = onClose;
  const finish = useCallback(() => {
    const el = opener.current, active = document.activeElement;
    if (el instanceof HTMLElement && el.isConnected && (!active || active === document.body || ref.current?.contains(active))) el.focus({ preventScroll: true });
    done.current();
  }, []);
  const dismiss = useCallback(() => setClosing(true), []);
  const closeRef = useRef(dismiss);
  // A champion opened while the exit plays (the same one again, another row, the next slot) keeps the drawer open on it
  // (alan's motion brief, 2026-12-11: latest input wins, nothing queued). The exit turns around from where it is on
  // screen instead of restarting the entrance from nothing; lib/reverse-exit.ts reads the frame before React drops the
  // exit class. Every way out still runs the exit again from wherever it is.
  const scrimRef = useRef<HTMLDivElement>(null);
  const request = opened ?? target;
  const lastRequest = useRef(request);
  useLayoutEffect(() => {
    const changed = lastRequest.current !== request;
    lastRequest.current = request;
    if (closing && changed) setClosing(false);
  }, [request, closing]);
  const exiting = useRef(false);
  // Back started the exit and took the drawer's history entry with it: a re-open puts the entry back, so Back closes it.
  const popped = useRef(false);
  useLayoutEffect(() => {
    if (closing) {
      exiting.current = true;
      const anim = exitPanel(ref.current, scrimRef.current, matchMedia("(max-width: 620px)").matches);
      if (anim) anim.onfinish = () => { if (exiting.current) finish(); };
      else finish();
    } else if (exiting.current) {
      exiting.current = false;
      if (popped.current && inUrl.current) {
        popped.current = false;
        window.history.pushState({ ...window.history.state, championDrawer: true }, "", `${window.location.pathname}${window.location.search}${drawerHash(at.current)}`);
      } else if (popped.current) { popped.current = false; window.history.pushState({ ...window.history.state, championDrawer: true }, ""); }
      returnPanel(ref.current, scrimRef.current);
    }
  }, [closing, finish]);
  // Phones: the drawer is a bottom sheet over the page; the page behind it doesn't scroll while it is open.
  useEffect(() => {
    if (!window.matchMedia("(max-width: 620px)").matches) return;
    const root = document.documentElement, was = root.style.overflow;
    root.style.overflow = "hidden";
    return () => { root.style.overflow = was; };
  }, []);
  // The exit ends when its animation finishes; the timer covers a browser that skips it (a background tab).
  useEffect(() => {
    if (!closing) return;
    const t = setTimeout(finish, 320);
    return () => clearTimeout(t);
  }, [closing, finish]);

  // ---- history ----
  const at = useRef({ id, role, tab });
  at.current = { id, role, tab };
  const inUrl = useRef(!comp);
  // Escape, click outside, and the browser back button close the drawer (or step out of a pairing) instead of leaving
  // the page. Opening pushes one history entry (same URL); a pairing pushes a second; switching champions in place does not.
  const depth = () => 1 + (detailRef.current ? 1 : 0);
  useEffect(() => {
    let leaving: string | undefined;
    popped.current = false;
    // The drawer's entry names the champion, role and tab in the hash (lib/drawer-url.ts). When the page was opened
    // from such a link, the entry underneath is first cleaned, so Back closes the drawer onto the plain page.
    const here = `${window.location.pathname}${window.location.search}`;
    if (isDrawerHash(window.location.hash)) window.history.replaceState(window.history.state, "", here);
    if (inUrl.current) window.history.pushState({ ...window.history.state, championDrawer: true }, "", `${here}${drawerHash(at.current)}`);
    else window.history.pushState({ ...window.history.state, championDrawer: true }, "");
    // A link inside the drawer first drops the drawer's entries, then navigates, so Back from the next page returns to
    // this page rather than to a stale drawer entry.
    const onPop = (e: PopStateEvent) => {
      if (leaving) { popped.current = true; routerRef.current.push(leaving); return; }
      if (e.state?.championDrawer) {
        // Still inside the drawer's entries: back out of a pairing (the champion stays, focus returns to the row that
        // opened it). The entry may already have been left by an in-place champion switch; then there is nothing to do.
        if (!e.state.drawerDetail && detailRef.current) {
          setDetail(undefined);
          const el = detailOpener.current;
          requestAnimationFrame(() => { if (el?.isConnected) el.focus({ preventScroll: true }); else ref.current?.focus({ preventScroll: true }); });
        }
        return;
      }
      popped.current = true;
      closeRef.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      if (detailRef.current) window.history.back(); else closeRef.current();
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (!t || ref.current?.contains(t) || t.closest("[data-drawer-trigger], .popover")) return;
      closeRef.current();
    };
    const onLeave = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest<HTMLAnchorElement>("a[data-to]");
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || !window.history.state?.championDrawer) return;
      e.preventDefault();
      e.stopPropagation();
      leaving = a.dataset.to;
      window.history.go(-depth());
    };
    window.addEventListener("popstate", onPop);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    ref.current?.addEventListener("click", onLeave, true);
    const el = ref.current;
    return () => {
      window.removeEventListener("popstate", onPop);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
      el?.removeEventListener("click", onLeave, true);
      // Drop the entries we pushed, unless back already did or a link inside the drawer is navigating away.
      if (!popped.current && !leaving && window.history.state?.championDrawer) window.history.go(-depth());
      // The page rewrote the entry meanwhile (its own filter or lock): there is nothing to step back to, so only the hash goes.
      else if (!popped.current && !leaving && isDrawerHash(window.location.hash)) window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}`);
    };
  }, []);

  // A new tab, role or champion in place rewrites the drawer entry's hash (never a new history step).
  useEffect(() => {
    if (!inUrl.current || !window.history.state?.championDrawer) return;
    const url = `${window.location.pathname}${window.location.search}${drawerHash({ id, role, tab })}`;
    if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== url) window.history.replaceState(window.history.state, "", url);
  }, [id, role, tab]);

  // A pairing opens as a nested view with its own history entry, so Back (browser or button) returns to the champion.
  const inspect = useCallback((p: Partner, from?: HTMLElement | null) => {
    detailOpener.current = from ?? (document.activeElement as HTMLElement | null);
    if (!detailRef.current) window.history.pushState({ ...window.history.state, championDrawer: true, drawerDetail: true }, "");
    setDetail(p);
    bodyRef.current?.scrollTo({ top: 0 });
  }, []);
  const back = useCallback(() => { if (detailRef.current) window.history.back(); }, []);

  // Switching champion in place (a partner's "View Bard", a role switch, prev / next in a comp) leaves any pairing view
  // and its history entry behind; the champion it came from is kept as a trail so one tap returns to it.
  const select = useCallback((t: DrawerTarget, remember = false) => {
    if (!onSelect) return;
    if (remember) setTrail((tr) => [...tr.filter((x) => x.id !== t.id), { id, role }].slice(-4));
    else setTrail([]);
    onSelect(t);
  }, [onSelect, id, role]);
  useEffect(() => {
    if (detailRef.current) window.history.back();
    setDetail(undefined);
    setPatch(undefined);
  }, [id, role]);

  // Focus moves into the drawer on open and on every in-place switch, so screen readers announce the new champion.
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, [id, role]);

  // ---- data for the header, the tab counts and the footer ----
  const tier = poolTier(id, role, data);
  const games = useMemo(() => index.games.filter((g) => g.picks[role] === id), [index, id, role]);
  const saved = useMemo(() => savedPartners(id, role, data), [id, role, data]);
  const proposed = useMemo(() => shownPartners(data.proposed, id, role, data.botPairings).filter((l) => !comp || l.tier === "preferred" || Object.values(comp.slots).includes(l.id)), [data, id, role, comp]);
  const history = useMemo(() => championHistory(data.priority, id), [data.priority, id]);
  const changes = useMemo(() => changesFor(data.patches, { kind: "champion", ref: id }), [data.patches, id]);
  const builds = data.builds.find((b) => b.champion === id && b.role === role);
  const gameDraft = context.game ? data.proDrafts.find((d) => gameIdOf(d) === context.game && d.picks[role] === id) : undefined;
  const actions = drawerActions(context, { id, role, inPool: !!tier, builds, gameHasBuilds: !!context.game && data.buildGames.includes(context.game), gameDraft: gameDraft?.id });
  const counts: Record<DrawerTab, number | undefined> = {
    overview: undefined,
    synergies: saved.reduce((n, g) => n + g.ids.length, 0) + proposed.length,
    pro: games.length || (history.some((p) => p.row) ? undefined : 0),
    builds: builds?.games ?? 0,
    patch: changes.length,
  };
  const env: DrawerEnv = { id, role, name, data, index, comp, context, games, saved, proposed, history, changes, builds, patch, setPatch, setTab, inspect, select, canSelect: !!onSelect };
  const panelRef = useRef<HTMLDivElement>(null);
  const slide = useDirectionalSwap(panelRef, [id, role]);
  const step = (d: 1 | -1) => comp && (slide(d), select({ id: comp.slots[ROLES[(ROLES.indexOf(role) + d + 5) % 5]], role: ROLES[(ROLES.indexOf(role) + d + 5) % 5] }));
  const prev = trail.at(-1);

  return (
    <>
    <div ref={scrimRef} className={`drawer-scrim ${closing ? "closing" : ""}`.trim()} aria-hidden="true" />
    <aside ref={ref} className={`drawer ${wide ? "wide" : ""} ${closing ? "closing" : ""}`.trim()}
      role="dialog" aria-modal="false" aria-labelledby={titleId} tabIndex={-1} data-champ={id} data-role={role} data-tab={detail ? "pairing" : tab}>
      <header className="drawer-head">
        {prev && onSelect && (
          <button type="button" className="dw-trail" onClick={() => { setTrail((tr) => tr.slice(0, -1)); onSelect(prev); }} title={`Back to ${name(prev.id)}`}>
            <span aria-hidden="true">←</span> {name(prev.id)}
          </button>
        )}
        <ChampIcon id={id} name={name(id)} role={role} size="lg" />
        <div className="drawer-title">
          <h2 id={titleId}>{name(id)}</h2>
          <span className="xs muted drawer-roles">
            <span className={`role-tag role-${role}`}>{role}</span>
            <span className="dw-tier" title={tier?.reason ?? (tier ? `${TIER_LABEL[tier.tier]} in my ${role.toLowerCase()} pool` : `Not in my ${role.toLowerCase()} pool`)}>
              · {tier ? <span className={`tier ${tier.tier}`}>{TIER_LABEL[tier.tier]}</span> : <span className="faint">Not in pool</span>}
            </span>
            {comp && <> · {comp.name}</>}
            {!comp && onSelect && roles.filter((r) => r !== role).map((r) => (
              <button key={r} type="button" className="role-switch" onClick={() => select({ id, role: r })} title={`${name(id)} ${r.toLowerCase()}`}>{r}</button>
            ))}
          </span>
        </div>
        <div className="drawer-nav">
          {comp && onSelect && <>
            <button className="icon-btn" aria-label="Previous champion" title="Previous" onClick={() => step(-1)}><Chevron dir="left" /></button>
            <button className="icon-btn" aria-label="Next champion" title="Next" onClick={() => step(1)}><Chevron dir="right" /></button>
          </>}
          <button className="icon-btn dw-expand" aria-pressed={wide} aria-label={wide ? "Narrow the drawer" : "Widen the drawer"} title={wide ? "Narrow" : "Widen for research"} onClick={toggleWide}>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
              {wide ? <path d="M4.5 1.5v3h-3M7.5 10.5v-3h3M1.5 4.5l3-3M10.5 7.5l-3 3" /> : <path d="M7 1.5h3.5V5M5 10.5H1.5V7M10.5 1.5 7 5M1.5 10.5 5 7" />}
            </svg>
          </button>
          <button className="icon-btn" aria-label="Close" title="Close (Esc)" onClick={dismiss}><CloseMark /></button>
        </div>
      </header>

      {!detail && (
        <div className="drawer-tabs" role="tablist" aria-label="Champion details" onKeyDown={(e) => rovingKeys(e)}>
          {DRAWER_TABS.map(([t, label]) => (
            <button key={t} type="button" role="tab" id={`${titleId}-tab-${t}`} aria-selected={t === tab} aria-controls={`${titleId}-panel-${t}`} tabIndex={rovingIndex(t === tab)}
              className={`drawer-tab ${t === tab ? "active" : ""}`.trim()} onClick={() => setTab(t)}>
              {label}{counts[t] != null && <span className="count">{counts[t]}</span>}
            </button>
          ))}
        </div>
      )}

      <div ref={bodyRef} className="drawer-body">
        {detail ? (
          <PairingView env={env} partner={detail} onBack={back} />
        ) : (
          <div role="tabpanel" id={`${titleId}-panel-${tab}`} aria-labelledby={`${titleId}-tab-${tab}`} className="drawer-panel" ref={panelRef}>
            {tab === "overview" && <OverviewTab env={env} champ={champ} tier={tier} />}
            {tab === "synergies" && <SynergiesTab env={env} />}
            {tab === "pro" && <ProTab env={env} />}
            {tab === "builds" && <BuildsTab env={env} />}
            {tab === "patch" && <PatchTab env={env} />}
          </div>
        )}
      </div>

      {!detail && actions.length > 0 && (
        <footer className="drawer-foot">
          {actions.map((a) => <Link key={a.label} className={`btn sm ${a.primary ? "primary" : ""}`.trim()} href={a.href} data-to={a.href}>{a.label}</Link>)}
        </footer>
      )}
    </aside>
    </>
  );
}

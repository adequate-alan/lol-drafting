// Role handoff (alan, 2026-12-11): when Lock In commits the role being picked and the Draft Room moves on to another
// open role by itself, the incoming role's recommendation panel arrives from the side of the draft order it sits on
// (12px, --dur-slide on --ease-out, transform and opacity only) while the role tabs' gold underline slides across
// (components/SlideSelection.tsx `slideFromActive`). Everything else is immediate: the lock, the role state, the next
// controls, focus and validation change in the same commit, and nothing waits on the motion.
//
// Not a handoff, so no motion: a lock in any other role, a manual role choice, Undo clear / Restore, a lock that leaves
// the room on the same role, and the last pick (nothing to move to). A second lock or a manual choice mid-handoff
// retargets from the frame on screen, never restarting from the first frame. Reduced motion: instant.
import { ROLES, type Role } from "@/lib/schema";
import { frameOf, tokenMs } from "@/lib/panel-motion";

export const HANDOFF_ID = "role-handoff";
export const HANDOFF_SHIFT = 12;
export const HANDOFF_FROM_OPACITY = 0.35;
/** A handoff asked for longer ago than this is stale (the room never moved on): it never animates later. */
export const HANDOFF_WINDOW_MS = 1000;

export type HandoffAsk = { from: Role; at: number };

/** +1 when the incoming role comes later in the draft order (TOP, JUNGLE, MID, BOT, SUPPORT), -1 when earlier. */
export function handoffDir(from: Role, to: Role): 1 | -1 {
  return ROLES.indexOf(to) > ROLES.indexOf(from) ? 1 : -1;
}

/** Whether this render is the automatic move after a lock: asked recently, and the room now picks a different open role. */
export function isHandoff(ask: HandoffAsk | undefined, active: Role | undefined, now: number): ask is HandoffAsk {
  return !!ask && !!active && active !== ask.from && now - ask.at <= HANDOFF_WINDOW_MS;
}

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = () =>
  (typeof document !== "undefined" && getComputedStyle(document.documentElement).getPropertyValue("--ease-out").trim()) || "cubic-bezier(.16, 1, .3, 1)";
const running = (el: HTMLElement) => el.getAnimations().filter((a) => a.id === HANDOFF_ID && a.playState === "running");

/** The incoming panel arrives from its side of the draft order. A handoff still running continues from its current frame. */
export function handoffPanel(el: HTMLElement | null | undefined, dir: 1 | -1) {
  if (!el || typeof el.animate !== "function") return undefined;
  const live = running(el);
  if (reduced()) { live.forEach((a) => a.cancel()); return undefined; }
  const start = { opacity: String(HANDOFF_FROM_OPACITY), transform: `translateX(${dir * HANDOFF_SHIFT}px)` };
  const from = live.length ? frameOf(el) : start;
  live.forEach((a) => a.cancel());
  const a = el.animate([from, { opacity: "1", transform: "none" }], { duration: tokenMs("--dur-slide", 180), easing: ease() });
  a.id = HANDOFF_ID;
  return a;
}

/** Any other role change (manual choice, Undo, Restore) while a handoff runs: settle to rest from the frame on screen. */
export function settlePanel(el: HTMLElement | null | undefined) {
  if (!el || typeof el.animate !== "function") return undefined;
  const live = running(el);
  if (!live.length) return undefined;
  const from = frameOf(el);
  live.forEach((a) => a.cancel());
  if (reduced()) return undefined;
  const a = el.animate([from, { opacity: "1", transform: "none" }], { duration: tokenMs("--dur-pop", 140), easing: ease() });
  a.id = HANDOFF_ID;
  return a;
}

// Recommendation reorder glide (alan, 2027-01-02, "Refine motion": "recommendation reorder transitions with stable keys
// and no rerender flicker"). When the Draft Room re-ranks the list of the role being picked (an enemy champion arrives,
// a pick in another role changes the team's needs), every row used to swap in place and the eye lost the candidate it
// was weighing. The order, scores, labels, focus and aria state still change in the same commit; only rows that were
// already on screen glide a short way from where they were drawn to their new place, so a champion that rose or fell
// is seen rising or falling. Same contract as the sort-only table glide (components/useRowFlip.ts):
//   - transform only, --dur-slide on --ease-out, at most MAX_ROWS rows on screen, at most MAX_SHIFT px;
//   - only an opponent-driven re-rank: the enemy's draft changed and nothing else did (same role, view, filter, "Show
//     all", my picks, bans and patch), and surviving rows changed order or were out-ranked by a new row. A role handoff,
//     a tab, a filter, a ban or unban, a patch switch and the first pick's switch from starting picks to ranked rows
//     never glide, and a new row never gets an entrance: it is simply there;
//   - latest input wins: a second re-rank starts each row from where it is drawn, and any change that is not a
//     reorder stops every glide at once;
//   - never blocks: rows stay clickable, nothing waits on it, no timers; none under reduced motion.
// Positions come from offsetTop (layout, never affected by transforms) plus the running glide's own offset.
import { tokenEase, tokenMs, reducedMotion } from "./panel-motion";

export const GLIDE_ID = "list-glide", MAX_ROWS = 30, MAX_SHIFT = 96;
export type Snapshot = { scope: string; order: string; tops: Map<string, number> };

const shift = new WeakMap<Element, number>(); // a running glide's starting offset
const glides = (el: Element) => el.getAnimations().filter((a) => a.id === GLIDE_ID);
const rowsOf = (box: HTMLElement) => Array.from(box.querySelectorAll<HTMLElement>("[data-glide-key]"));
/** The offset a row is drawn at now, from its running glide (0 when still). */
function offsetOf(el: Element) {
  const a = glides(el)[0], dy = shift.get(el);
  if (!a || dy === undefined || a.playState !== "running") return 0;
  const p = a.effect?.getComputedTiming().progress;
  return typeof p === "number" ? dy * (1 - p) : 0;
}
export const stopGlide = (box: HTMLElement | null | undefined) => { if (box) rowsOf(box).forEach((el) => glides(el).forEach((a) => a.cancel())); };

/**
 * Whether a change of the list is a re-rank that moved rows already shown. Pure (unit tested): `before` and `after` are
 * the row keys in order. True when surviving rows changed their relative order, or when a row new to the list ranks
 * above a surviving one (the survivors were pushed down). Rows that only leave (a ban, a taken champion) or that only
 * join below every survivor are not a re-rank: nothing already on screen was out-ranked.
 */
export function reordered(before: string[], after: string[]): boolean {
  const was = new Set(before), kept = after.filter((k) => was.has(k));
  if (!kept.length) return false;
  const now = new Set(kept), old = before.filter((k) => now.has(k));
  if (old.some((k, i) => k !== kept[i])) return true;
  const last = after.lastIndexOf(kept[kept.length - 1]);
  return after.slice(0, last).some((k) => !was.has(k));
}

/** Where every keyed row is drawn, measured from the first row, read before React changes the list. */
export function snapshot(box: HTMLElement | null | undefined, scope: string, order: string): Snapshot | null {
  if (!box || reducedMotion()) return null;
  const rows = rowsOf(box), start = rows[0]?.offsetTop ?? 0;
  return { scope, order, tops: new Map(rows.map((el) => [el.dataset.glideKey!, el.offsetTop - start + offsetOf(el)])) };
}

/**
 * After the commit: glide the rows a true re-rank moved; anything else stops what was moving. Returns how many glide.
 * Positions are measured from the first row on both sides, so a line that appears or grows above the list (the "vs"
 * context, a counters note, the compare panel) moves the list without being mistaken for a change of rank.
 */
export function glide(box: HTMLElement | null | undefined, was: Snapshot | null, scope: string, order: string): number {
  if (!box) return 0;
  const rows = rowsOf(box);
  if (!was || was.scope !== scope || was.order === order || reducedMotion() || !reordered(was.order.split("|"), order.split("|"))) { stopGlide(box); return 0; }
  const ms = tokenMs("--dur-slide", 180), easing = tokenEase("--ease-out");
  const view = box.getBoundingClientRect();
  const top = Math.max(view.top, 0), bottom = Math.min(view.bottom, window.innerHeight);
  const start = rows[0]?.offsetTop ?? 0;
  stopGlide(box);
  let n = 0;
  for (const el of rows) {
    if (n >= MAX_ROWS) break;
    const from = was.tops.get(el.dataset.glideKey!);
    if (from === undefined) continue; // new to the list: it is simply there
    const r = el.getBoundingClientRect();
    if (r.bottom < top || r.top > bottom) continue; // off screen after the re-rank: nothing to see
    const dy = Math.max(-MAX_SHIFT, Math.min(MAX_SHIFT, from - (el.offsetTop - start)));
    if (Math.abs(dy) < 1) continue;
    n++;
    shift.set(el, dy);
    el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: ms, easing, id: GLIDE_ID });
  }
  return n;
}

/**
 * The one change that glides (unit tested): the enemy's draft (`cause`) changed while everything else the list depends
 * on (`scope`: role, view, filter, "Show all", my picks, bans, patch) stayed the same.
 */
export const opponentDriven = (was: { scope: string; cause: string }, now: { scope: string; cause: string }) => was.scope === now.scope && was.cause !== now.cause;

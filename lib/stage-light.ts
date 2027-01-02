// Stage light (alan, 2027-01-02, the cinematic Draft Room concept): one vocabulary for "this just changed because of
// a pick". Light falls on the thing that changed and fades; the words, numbers, order and focus under it are already
// final and never dim, blur, scramble or move for it. Gold is my side, oxblood is the enemy's.
//   - the row that now leads the recommendations, or entered the top three, after an enemy pick re-ranked the role;
//   - a Comp Check weak point the enemy's pick can now exploit (the plan read's own "Against this enemy" tag);
//   - a Comp Check value the last pick changed.
// Nothing here computes a score, a label or an order: it only compares what the page already shows before and after.
// An inert, aria-hidden overlay fades over --dur-confirm (held for the first 30%, like the lock ring). Opacity only,
// so it stays under reduced motion, where it is the whole signal. A newer light on the same element replaces the old.
import { tokenMs } from "./panel-motion";

export const LIGHT_ID = "stage-light", TOP = 3;
export type Tone = "gold" | "enemy";

/**
 * What an enemy pick materially changed in a ranked list (pure, unit tested). `before` and `after` are the row keys in
 * order. `first` is the new leader when the leader changed; `risen` are rows now in the top three that were below it
 * or not listed. An empty `before`, or a change that leaves the top three as it was, is not material.
 */
export function materialChange(before: string[], after: string[], top = TOP): { first?: string; risen: string[] } {
  if (!before.length || !after.length) return { risen: [] };
  const was = new Map(before.map((k, i) => [k, i]));
  const first = after[0] !== before[0] ? after[0] : undefined;
  const risen = after.slice(0, top).filter((k) => k !== first && (was.get(k) ?? Infinity) >= top);
  return { first, risen };
}

/** The ids in `now` that were not in `was`: findings an enemy pick newly exposed. Pure. */
export const newlyIn = (was: readonly string[], now: readonly string[]) => now.filter((id) => !was.includes(id));

/** Whether the enemy's draft gained a champion (pure): the light and its status line speak of "the enemy pick", so a
 *  removal, an Undo, a role change or a swap of the same champions never counts. `was` and `now` are champion ids. */
export const enemyAdded = (was: readonly string[], now: readonly string[]) => now.some((id) => !was.includes(id));

/** Ends every wash inside `box` at once: a newer input supersedes what the last one pointed at (latest input wins). */
export function clearLights(box: Element | null | undefined) {
  box?.querySelectorAll(".stage-light").forEach((n) => { n.getAnimations().forEach((a) => a.cancel()); n.remove(); });
}

/** Lets light fall on `el` once and fade. The element keeps its content, size and focus; the overlay is removed after. */
export function light(el: Element | null | undefined, tone: Tone = "gold") {
  if (!el || typeof (el as HTMLElement).animate !== "function" || typeof document === "undefined") return undefined;
  el.querySelectorAll(":scope > .stage-light").forEach((n) => n.remove());
  const glow = document.createElement("span");
  glow.className = "stage-light";
  glow.dataset.tone = tone;
  glow.setAttribute("aria-hidden", "true");
  el.classList.add("lit-host");
  el.appendChild(glow);
  const a = glow.animate([{ opacity: 1 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: tokenMs("--dur-confirm", 600), easing: "linear", id: LIGHT_ID });
  const done = () => glow.remove(); // a cancelled wash (clearLights) is already gone
  a.finished.then(done, () => {});
  return a;
}
